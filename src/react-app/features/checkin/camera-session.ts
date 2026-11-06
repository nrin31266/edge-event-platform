import QrScanner from "qr-scanner";
import { cameraErrorMessage } from "./scan";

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
