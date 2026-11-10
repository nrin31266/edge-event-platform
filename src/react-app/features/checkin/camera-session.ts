import QrScanner from "qr-scanner";
import { cameraErrorMessage } from "./scan";

export const SCAN_REGION_RATIO = 2 / 3;

type CameraCallbacks = {
  onScan: (payload: string) => void;
  onReady: () => void;
  onError: (message: string) => void;
};

export function openCameraSession(
  video: HTMLVideoElement,
  { onScan, onReady, onError }: CameraCallbacks,
) {
  let scanner: QrScanner | undefined;
  let closed = false;
  let delivered = false;

  function close() {
    if (closed) return;
    closed = true;
    // Release tracks immediately before a user opens another camera session.
    void scanner?.pause(true);
    scanner?.destroy();
  }

  async function start() {
    // React can clean up a mount before the browser has opened the camera.
    await Promise.resolve();
    if (closed) return;

    try {
      scanner = new QrScanner(
        video,
        ({ data }) => {
          if (closed || delivered) return;
          delivered = true;
          onScan(data);
        },
        {
          preferredCamera: "environment",
          returnDetailedScanResult: true,
          maxScansPerSecond: 8,
          calculateScanRegion: (element) => {
            // object-fit: cover in a square preview shows the sensor's central square.
            const size = Math.floor(
              Math.min(element.videoWidth, element.videoHeight) *
                SCAN_REGION_RATIO,
            );
            return {
              x: Math.round((element.videoWidth - size) / 2),
              y: Math.round((element.videoHeight - size) / 2),
              width: size,
              height: size,
              downScaledWidth: 400,
              downScaledHeight: 400,
            };
          },
          // Frame errors are recoverable. Let the library try the next frame.
          onDecodeError: () => {},
        },
      );
      await scanner.start();
      if (!closed) onReady();
    } catch (cause) {
      if (closed) return;
      close();
      // A failed video.play() can leave a stream attached after start() rejects.
      const stream = video.srcObject;
      if (stream && "getTracks" in stream) {
        for (const track of stream.getTracks()) track.stop();
        video.srcObject = null;
      }
      onError(cameraErrorMessage(cause));
    }
  }

  void start();
  return close;
}
