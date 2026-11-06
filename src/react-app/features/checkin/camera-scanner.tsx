import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cameraErrorMessage, oncePerScan } from "./scan";

export function CameraScanner({
  onScan,
}: {
  onScan: (payload: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState("Đang mở camera…");
  const [error, setError] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !window.isSecureContext || !navigator.mediaDevices) return;
    let disposed = false;
    let scanner: QrScanner | undefined;
    let stream: MediaStream | undefined;
    const detect = oncePerScan(onScan);

    function stop() {
      scanner?.destroy();
      scanner = undefined;
      for (const track of stream?.getTracks() ?? []) track.stop();
      if (video && video.srcObject === stream) video.srcObject = null;
    }

    async function start(element: HTMLVideoElement) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
        if (disposed) {
          stop();
          return;
        }
        element.srcObject = stream;
        scanner = new QrScanner(element, ({ data }) => detect(data), {
          returnDetailedScanResult: true,
          maxScansPerSecond: 8,
          onDecodeError: (cause) => {
            if (disposed || cause === QrScanner.NO_QR_CODE_FOUND) return;
            stop();
            setError(
              "Không thể đọc camera. Hãy tắt camera và nhập mã thủ công.",
            );
          },
        });
        await scanner.start();
        if (!disposed) setStatus("Đưa mã QR vào giữa khung hình.");
      } catch (cause) {
        stop();
        if (!disposed) setError(cameraErrorMessage(cause));
      }
    }

    void start(video);
    return () => {
      disposed = true;
      stop();
    };
  }, [onScan]);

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
