import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { RiRefreshLine, RiKeyboardLine } from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { openCameraSession, SCAN_REGION_RATIO } from "./camera-session";
import "./scanner.css";

export function CameraScanner({
  onScan,
  onRetry,
  onManual,
}: {
  onScan: (payload: string) => void;
  onRetry?: () => void;
  onManual?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const submitScan = useEffectEvent(onScan);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window.isSecureContext || !navigator.mediaDevices) return;
    return openCameraSession(video, {
      onScan: (payload) => submitScan(payload),
      onReady: () => setReady(true),
      onError: setError,
    });
  }, []);

  const message =
    !window.isSecureContext || !navigator.mediaDevices
      ? "Camera cần trình duyệt hỗ trợ và địa chỉ HTTPS hoặc localhost."
      : error;

  if (message)
    return (
      <div className="scanner-visual flex flex-col gap-3">
        <Alert variant="destructive">
          <AlertTitle>Chưa thể mở camera</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-2">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              <RiRefreshLine aria-hidden="true" data-icon="inline-start" />
              Thử lại camera
            </Button>
          )}
          {onManual && (
            <Button variant="ghost" onClick={onManual}>
              <RiKeyboardLine aria-hidden="true" data-icon="inline-start" />
              Nhập mã thủ công
            </Button>
          )}
        </div>
      </div>
    );

  return (
    <div className="scanner-visual flex flex-col gap-2">
      <div
        className="scanner-preview"
        data-state={ready ? "scanning" : "requesting"}
        style={
          { "--scan-region": `${SCAN_REGION_RATIO * 100}%` } as CSSProperties
        }
      >
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Camera quét vé"
          className="absolute inset-0 size-full object-cover"
        />
        {ready ? (
          <div className="scanner-frame" aria-hidden="true">
            <span className="scanner-corner scanner-corner-tl" />
            <span className="scanner-corner scanner-corner-tr" />
            <span className="scanner-corner scanner-corner-bl" />
            <span className="scanner-corner scanner-corner-br" />
            <div className="scanner-line" />
          </div>
        ) : (
          <div className="scanner-placeholder" role="status">
            <Spinner className="size-7" />
            <p>Đang mở camera…</p>
            <p className="text-xs">Cho phép camera khi trình duyệt yêu cầu.</p>
          </div>
        )}
      </div>
      {ready && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          Đưa mã QR vào khung để quét
        </p>
      )}
    </div>
  );
}
