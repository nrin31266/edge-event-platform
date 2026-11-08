import { Hono } from "hono";
import { eventRoutes } from "./routes/events";
import { registrationRoutes } from "./routes/registrations";
import { ticketRoutes } from "./routes/tickets";
import { checkinRoutes } from "./routes/checkin";
import { adminRoutes } from "./routes/admin";
import { staffRoutes } from "./routes/staff";
import { createAuth } from "./auth";
import { swaggerUI } from "@hono/swagger-ui";
import { openApiSpec } from "./openapi";
import { bootstrapRoutes } from "./routes/bootstrap";
import type { AppEnv } from "./types";
import { HTTPException } from "hono/http-exception";
import { apiError } from "./utils/http";

const app = new Hono<AppEnv>();

app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse();
  console.error(JSON.stringify({ event: "api_unhandled_error" }));
  return apiError(
    c,
    500,
    "INTERNAL_ERROR",
    "Không thể hoàn tất yêu cầu lúc này",
  );
});
app.notFound((c) =>
  c.req.path === "/api" || c.req.path.startsWith("/api/")
    ? apiError(c, 404, "NOT_FOUND", "API không tồn tại")
    : c.text("404 Not Found", 404),
);

// Baseline health check (giữ nguyên cho giao diện template)
app.get("/api/", (c) => c.json({ name: "Cloudflare" }));

// Endpoint kiểm tra kết nối D1
app.get("/api/health/db", async (c) => {
  try {
    const result = await c.env.DB.prepare("SELECT 1 AS is_alive").first();
    return c.json({ status: "healthy", d1: result });
  } catch {
    console.error(JSON.stringify({ event: "d1_health_check_failed" }));
    return apiError(c, 500, "INTERNAL_ERROR", "Database health check failed");
  }
});
app.get("/api/openapi.json", (c) => {
  const authUrl =
    c.env.BETTER_AUTH_URL || c.env.APP_URL || "http://localhost:5173";
  const prefix = new URL(authUrl).protocol === "https:" ? "__Secure-" : "";
  return c.json({
    ...openApiSpec,
    components: {
      ...openApiSpec.components,
      securitySchemes: {
        ...openApiSpec.components.securitySchemes,
        sessionCookie: {
          ...openApiSpec.components.securitySchemes.sessionCookie,
          name: `${prefix}better-auth.session_token`,
        },
      },
    },
  });
});
const swaggerHandler = swaggerUI({
  url: "/api/openapi.json",
  docExpansion: "list",
  filter: true,
});
app.get("/api/docs", swaggerHandler);
app.get("/api/docs/*", swaggerHandler);
app.get("/docs", swaggerHandler);

// Better Auth Handler cho toàn bộ /api/auth/* (sign-in, sign-out, session, v.v.)
app.post("/api/auth/sign-up/email", (c) =>
  c.json(
    {
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
      message: "Public sign-up is disabled",
    },
    403,
  ),
);

app.all("/api/auth/*", async (c) => {
  const auth = createAuth(c.env);
  return auth.handler(c.req.raw);
});

// Mount các router nghiệp vụ
app.route("/api/admin", adminRoutes);
app.route("/api/staff", staffRoutes);
app.route("/api/events", eventRoutes);
app.route("/api/events", registrationRoutes);
app.route("/api/tickets", ticketRoutes);
app.route("/api/check-in", checkinRoutes);
app.route("/api/internal", bootstrapRoutes);

export default app;
