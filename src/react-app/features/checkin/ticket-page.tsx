import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { TicketClaimData } from "../../../shared/types/api";
import { request } from "./api";

const labels = {
  confirmed: "Đã xác nhận",
  checked_in: "Đã check-in",
  cancelled: "Đã hủy",
};

export default function TicketPage({
  ticketCode,
  token,
}: {
  ticketCode: string;
  token: string;
}) {
  const [ticket, setTicket] = useState<TicketClaimData>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ token });
    request<TicketClaimData>(
      `/api/tickets/${encodeURIComponent(ticketCode)}?${query}`,
      {
        signal: controller.signal,
      },
    )
      .then(setTicket)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [ticketCode, token]);

  return (
    <main
      lang="vi"
      className="mx-auto flex min-h-svh max-w-lg items-center p-4 sm:p-8"
    >
      <Card className="w-full">
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Edge Event Platform
          </p>
          <CardTitle>
            <h1 className="text-2xl">Vé sự kiện</h1>
          </CardTitle>
          <CardDescription>{ticket?.event.title}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!token || failed ? (
            <Alert variant="destructive">
              <AlertDescription>
                Không thể mở vé. Hãy kiểm tra lại liên kết nhận vé.
              </AlertDescription>
            </Alert>
          ) : !ticket ? (
            <p role="status">Đang tải vé…</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-sm">{ticket.ticketCode}</p>
                <Badge variant="secondary">{labels[ticket.status]}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {ticket.event.location}
              </p>
              {ticket.status === "confirmed" &&
                ticket.event.status === "published" && (
                  <>
                    <QRCodeSVG
                      value={ticket.qrToken}
                      title="Mã QR của vé"
                      size={224}
                      marginSize={4}
                      className="mx-auto h-auto max-w-full rounded-lg"
                    />
                    <p className="text-center text-sm text-muted-foreground">
                      Đưa mã này cho nhân viên tại cổng sự kiện.
                    </p>
                  </>
                )}
              {ticket.status === "confirmed" &&
                ticket.event.status !== "published" && (
                  <p className="text-sm">Sự kiện hiện không mở check-in.</p>
                )}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
