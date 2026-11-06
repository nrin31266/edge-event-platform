import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { openCameraSession } from "./camera-session";

export function CameraScanner({
  onScan,
}: {
  onScan: (payload: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState("Đang mở camera…");
  const [error, setError] = useState("");

  const submitScan = useEffectEvent(onScan);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window.isSecureContext || !navigator.mediaDevices) return;

    return openCameraSession(video, {
      onScan: (payload) => submitScan(payload),
      onReady: () => setStatus("Đưa mã QR vào giữa khung hình."),
      onError: setError,
    });
  }, []);

  const message =
    !window.isSecureContext || !navigator.mediaDevices
      ? "Camera cần trình duyệt hỗ trợ và địa chỉ HTTPS hoặc localhost. Bạn có thể nhập mã thủ công."
      : error;

  if (message)
    return (
      <Alert variant="destructive">
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    );

  return (
    <div className="flex flex-col gap-2">
      <video
        ref={videoRef}
        muted
        playsInline
        aria-label="Khung quét QR"
        className="aspect-video w-full rounded-xl bg-muted object-contain"
      />
      <p role="status" className="text-sm text-muted-foreground">
        {status}
      </p>
    </div>
  );
}
