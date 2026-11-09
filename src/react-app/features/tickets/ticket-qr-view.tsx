import { useEffect, useState } from "react";
import { RiDownloadLine, RiRefreshLine } from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createTicketQrPng } from "./ticket-qr-png";

type QrState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; png: string };
export function TicketQrView({
  token,
  ticketCode,
}: {
  token: string;
  ticketCode: string;
}) {
  const [state, setState] = useState<QrState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retries local canvas generation after a device error.
  useEffect(() => {
    let active = true;
    setState({ status: "loading" });
    Promise.resolve()
      .then(() => createTicketQrPng(token))
      .then(
        (png) => {
          if (active) setState({ status: "ready", png });
        },
        () => {
          if (active) setState({ status: "error" });
        },
      );
    return () => {
      active = false;
    };
  }, [token, attempt]);
  if (state.status === "loading")
    return (
      <div role="status" className="flex flex-col items-center gap-4">
        <Skeleton className="aspect-square w-full max-w-80 motion-reduce:animate-none" />
        <p className="text-sm text-muted-foreground">Đang tạo mã QR…</p>
      </div>
    );
  if (state.status === "error")
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="destructive">
          <AlertTitle>Không thể tạo ảnh QR</AlertTitle>
          <AlertDescription>
            Thiết bị chưa thể tạo ảnh. Hãy thử lại hoặc mở link vé bằng trình
            duyệt khác.
          </AlertDescription>
        </Alert>
        <Button
          variant="outline"
          onClick={() => setAttempt((previous) => previous + 1)}
        >
          <RiRefreshLine aria-hidden="true" data-icon="inline-start" />
          Thử tạo lại QR
        </Button>
      </div>
    );
  return (
    <div className="mx-auto flex w-full max-w-80 flex-col items-center gap-4">
      <img
        src={state.png}
        alt={`Mã QR check-in cho vé ${ticketCode}`}
        width={768}
        height={768}
        referrerPolicy="no-referrer"
        className="aspect-square h-auto w-full max-w-72 bg-white object-contain"
      />
      <Button
        size="lg"
        nativeButton={false}
        className="w-full"
        render={
          <a
            href={state.png}
            download={`ticket-qr-${ticketCode.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`}
            referrerPolicy="no-referrer"
          />
        }
      >
        <RiDownloadLine aria-hidden="true" data-icon="inline-start" />
        Tải QR PNG
      </Button>
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        QR chứa mã truy cập vé bí mật. Giữ ảnh riêng tư và tăng độ sáng màn hình
        khi xuất trình.
      </p>
    </div>
  );
}
