import { Hono, type Context } from "hono";
import { eq } from "drizzle-orm";
import { getDb, events } from "../db";
import {
  registerEventSchema,
  cancelRegistrationSchema,
} from "../../shared/schemas/registration";
import {
  generateRawToken,
  generateTicketCode,
  sha256Hex,
} from "../utils/crypto";
import { sendTicketConfirmationEmail } from "../services/email";
import type { RegistrationData } from "../../shared/types/api";

type RegistrationEnv = {
  Bindings: Env & {
    RESEND_API_KEY?: string;
    APP_URL?: string;
    RESEND_FROM_EMAIL?: string;
  };
};

export const registrationRoutes = new Hono<RegistrationEnv>();

async function registrationUnavailableResponse(
  db: ReturnType<typeof getDb>,
  eventId: string,
  c: Context<RegistrationEnv>,
) {
  const eventRow = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);

  if (eventRow.length === 0) {
    return c.json({ success: false, error: "Sự kiện không tồn tại" }, 404);
  }

  const event = eventRow[0];
  if (event.status !== "published") {
    return c.json(
      { success: false, error: "Sự kiện chưa mở đăng ký hoặc đã kết thúc" },
      400,
    );
  }

  return c.json({ success: false, error: "Sự kiện đã hết chỗ đăng ký" }, 409);
}

// [PUBLIC] POST /api/events/:id/register
registrationRoutes.post("/:id/register", async (c) => {
  const eventId = c.req.param("id");
  const db = getDb(c.env.DB);
  const body = await c.req.json().catch(() => null);
  const parseResult = registerEventSchema.safeParse(body);

  if (!parseResult.success) {
    return c.json(
      {
        success: false,
        error: "Thông tin đăng ký không hợp lệ",
        details: parseResult.error.format(),
      },
      400,
    );
  }

  const data = parseResult.data;
  const now = Date.now();
  const rawToken = generateRawToken();
  const qrTokenHash = await sha256Hex(rawToken);
  const ticketCode = generateTicketCode();
  const registrationId = `reg_${crypto.randomUUID().slice(0, 8)}`;

  try {
    const [insertResult, capacityResult] = await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO registrations (
            id, event_id, attendee_name, attendee_email, attendee_phone,
            ticket_code, qr_token_hash, status, created_at, updated_at
          )
          SELECT ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?
          WHERE EXISTS (
            SELECT 1 FROM events
            WHERE id = ?
              AND status = 'published'
              AND current_registrations < max_capacity
          )`,
      ).bind(
        registrationId,
        eventId,
        data.attendeeName,
        data.attendeeEmail,
        data.attendeePhone ?? null,
        ticketCode,
        qrTokenHash,
        now,
        now,
        eventId,
      ),
      c.env.DB.prepare(
        `UPDATE events
          SET current_registrations = current_registrations + 1, updated_at = ?
          WHERE id = ?
            AND status = 'published'
            AND current_registrations < max_capacity
            AND EXISTS (
              SELECT 1 FROM registrations WHERE id = ?
            )`,
      ).bind(now, eventId, registrationId),
    ]);

    if (insertResult.meta.changes !== 1 || capacityResult.meta.changes !== 1) {
      return registrationUnavailableResponse(db, eventId, c);
    }
  } catch (error: unknown) {
    const errorMessage = [
      error instanceof Error ? error.message : String(error),
      error && typeof error === "object" && "cause" in error
        ? String((error as { cause: unknown }).cause)
        : "",
    ]
      .join(" ")
      .toUpperCase();

    if (
      errorMessage.includes("UNIQUE") ||
      errorMessage.includes("CONSTRAINT") ||
      errorMessage.includes("IDX_REGISTRATIONS_ACTIVE_EMAIL")
    ) {
      return c.json(
        {
          success: false,
          error:
            "Email này đã có vé xác nhận tham gia sự kiện. Mỗi email chỉ được giữ 1 vé hợp lệ.",
        },
        409,
      );
    }

    console.error(JSON.stringify({ event: "registration_transaction_failed" }));
    return c.json(
      { success: false, error: "Không thể khởi tạo vé lúc này" },
      500,
    );
  }

  const eventInfo = await db
    .select({ title: events.title, startTime: events.startTime })
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);
  const eventTitle = eventInfo[0]?.title ?? "Sự kiện";
  const startTime = eventInfo[0]?.startTime ?? now;
  const origin = c.env.APP_URL || new URL(c.req.url).origin;
  const claimUrl = `${origin}/ticket/${ticketCode}?token=${rawToken}`;

  await sendTicketConfirmationEmail(
    {
      to: data.attendeeEmail,
      attendeeName: data.attendeeName,
      eventTitle,
      ticketCode,
      claimUrl,
      startTime,
    },
    c.env.RESEND_API_KEY,
    c.env.RESEND_FROM_EMAIL,
  );

  return c.json(
    {
      success: true,
      message: "Đăng ký sự kiện thành công",
      data: {
        registrationId,
        ticketCode,
        rawToken,
        claimUrl,
        attendeeName: data.attendeeName,
        attendeeEmail: data.attendeeEmail,
        eventTitle,
        startTime,
      } satisfies RegistrationData,
    },
    201,
  );
});

// [PUBLIC] POST /api/events/:id/cancel-registration
registrationRoutes.post("/:id/cancel-registration", async (c) => {
  const eventId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parseResult = cancelRegistrationSchema.safeParse(body);

  if (!parseResult.success) {
    return c.json(
      {
        success: false,
        error: "Thông tin hủy đăng ký không hợp lệ",
        details: parseResult.error.format(),
      },
      400,
    );
  }

  const { attendeeEmail, ticketCode } = parseResult.data;
  const now = Date.now();

  try {
    // Invariant: D1 batch chạy tuần tự. Statement 2 dùng `changes() = 1` để chỉ cancel
    // vé khi Statement 1 giảm capacity thành công. Không đảo thứ tự hay chèn DML vào giữa.
    const [releaseResult, cancelResult] = await c.env.DB.batch([
      c.env.DB.prepare(
        `UPDATE events
          SET current_registrations = current_registrations - 1, updated_at = ?
          WHERE id = ?
            AND current_registrations > 0
            AND EXISTS (
              SELECT 1 FROM registrations
              WHERE event_id = ?
                AND attendee_email = ?
                AND ticket_code = ?
                AND status = 'confirmed'
            )`,
      ).bind(now, eventId, eventId, attendeeEmail, ticketCode),
      c.env.DB.prepare(
        `UPDATE registrations
          SET status = 'cancelled', updated_at = ?
          WHERE event_id = ?
            AND attendee_email = ?
            AND ticket_code = ?
            AND status = 'confirmed'
            AND changes() = 1`,
      ).bind(now, eventId, attendeeEmail, ticketCode),
    ]);

    if (releaseResult.meta.changes === 1 && cancelResult.meta.changes === 1) {
      return c.json({
        success: true,
        message: "Hủy vé thành công. Chỗ trống đã được hoàn trả cho sự kiện.",
      });
    }
  } catch {
    console.error(
      JSON.stringify({ event: "registration_cancellation_failed" }),
    );
    return c.json({ success: false, error: "Không thể hủy vé lúc này" }, 500);
  }

  return c.json(
    {
      success: false,
      error:
        "Không thể hủy vé: vé không tồn tại, email/mã vé không khớp, hoặc vé đã được sử dụng/hủy từ trước.",
    },
    400,
  );
});
