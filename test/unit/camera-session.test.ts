import { beforeEach, describe, expect, it, vi } from "vitest";
import { openCameraSession } from "../../src/react-app/features/checkin/camera-session";

const library = vi.hoisted(() => {
  const start = vi.fn<() => Promise<void>>();
  const destroy = vi.fn();
  const pause = vi.fn();
  const scanners: {
    decode: (result: { data: string }) => void;
    options: {
      onDecodeError: (error: string) => void;
      calculateScanRegion: (video: {
        videoWidth: number;
        videoHeight: number;
      }) => {
        x: number;
        y: number;
        width: number;
        height: number;
      };
    };
  }[] = [];
  return { start, destroy, pause, scanners };
});

vi.mock("qr-scanner", () => ({
  default: class {
    start = library.start;
    destroy = library.destroy;
    pause = library.pause;

    constructor(
      _video: unknown,
      decode: (typeof library.scanners)[number]["decode"],
      options: (typeof library.scanners)[number]["options"],
    ) {
      library.scanners.push({ decode, options });
    }
  },
}));

function open(videoState: { srcObject: unknown } = { srcObject: null }) {
  const callbacks = { onScan: vi.fn(), onReady: vi.fn(), onError: vi.fn() };
  const video = videoState as Parameters<typeof openCameraSession>[0];
  return { ...callbacks, close: openCameraSession(video, callbacks) };
}

beforeEach(() => {
  library.start.mockReset().mockResolvedValue(undefined);
  library.destroy.mockClear();
  library.pause.mockClear();
  library.scanners.length = 0;
});

describe("camera session", () => {
  it("uses the centered square decode region represented by the preview frame", async () => {
    const session = open();
    await Promise.resolve();
    const options = library.scanners[0].options;
    const landscape = options.calculateScanRegion({
      videoWidth: 1920,
      videoHeight: 1080,
    });
    const portrait = options.calculateScanRegion({
      videoWidth: 1080,
      videoHeight: 1920,
    });
    expect(landscape).toMatchObject({
      x: 600,
      y: 180,
      width: 720,
      height: 720,
    });
    expect(portrait).toMatchObject({ x: 180, y: 600, width: 720, height: 720 });
    session.close();
  });
  it("keeps scanning after decode errors and submits at most once per opening", async () => {
    const session = open();
    await Promise.resolve();
    const scanner = library.scanners[0];
    scanner.options.onDecodeError("No QR code found");
    scanner.options.onDecodeError("Scanner error: frame timed out");
    expect(library.destroy).not.toHaveBeenCalled();
    expect(session.onError).not.toHaveBeenCalled();

    scanner.decode({ data: "first frame" });
    scanner.decode({ data: "duplicate frame" });
    expect(session.onScan).toHaveBeenCalledExactlyOnceWith("first frame");
    session.close();
    expect(library.destroy).toHaveBeenCalledTimes(1);
    expect(library.pause).toHaveBeenCalledWith(true);

    const reopened = open();
    await Promise.resolve();
    scanner.decode({ data: "old frame" });
    library.scanners[1].decode({ data: "new frame" });
    expect(session.onScan).toHaveBeenCalledTimes(1);
    expect(reopened.onScan).toHaveBeenCalledExactlyOnceWith("new frame");
    reopened.close();
  });

  it("ignores readiness and frames when closed while the camera is starting", async () => {
    const startup = Promise.withResolvers<void>();
    library.start.mockReturnValueOnce(startup.promise);
    const session = open();
    await Promise.resolve();
    expect(library.start).toHaveBeenCalledTimes(1);
    session.close();
    startup.resolve();
    await startup.promise;
    library.scanners[0].decode({ data: "late frame" });
    expect(library.destroy).toHaveBeenCalledTimes(1);
    expect(session.onReady).not.toHaveBeenCalled();
    expect(session.onScan).not.toHaveBeenCalled();
  });

  it("reports a startup failure and releases the scanner", async () => {
    library.start.mockRejectedValueOnce("Camera not found.");
    const session = open();
    await vi.waitFor(() => expect(session.onError).toHaveBeenCalledOnce());
    expect(library.destroy).toHaveBeenCalledTimes(1);
    library.scanners[0].decode({ data: "late frame" });
    expect(session.onScan).not.toHaveBeenCalled();
  });

  it("explains denied camera permission and releases the failed session", async () => {
    library.start.mockRejectedValueOnce(
      new DOMException("", "NotAllowedError"),
    );
    const session = open();
    await vi.waitFor(() => expect(session.onError).toHaveBeenCalledOnce());
    expect(session.onError).toHaveBeenCalledWith(
      expect.stringMatching(/quyền/),
    );
    expect(library.destroy).toHaveBeenCalledOnce();
  });

  it("releases an attached stream when playback fails during startup", async () => {
    const stop = vi.fn();
    const video = { srcObject: { getTracks: () => [{ stop }] } };
    library.start.mockRejectedValueOnce(new Error("Playback failed"));
    const session = open(video);
    await vi.waitFor(() => expect(session.onError).toHaveBeenCalledOnce());
    expect(stop).toHaveBeenCalledOnce();
    expect(video.srcObject).toBeNull();
  });

  it("does not open the camera after a mount is immediately cleaned up", async () => {
    const session = open();
    session.close();
    await Promise.resolve();
    expect(library.start).not.toHaveBeenCalled();
  });
});
