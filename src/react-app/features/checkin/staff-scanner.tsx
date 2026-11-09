import {
  RiCameraLine,
  RiCameraOffLine,
  RiQrScan2Line,
  RiKeyboardLine,
  RiArrowDownSLine,
} from "@remixicon/react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { postJson, RequestError } from "./api";
import { CheckinFeedback, type ScanFeedback } from "./checkin-feedback";
import { parseScan } from "./scan";
import { z } from "zod";
import "./scanner.css";

const CameraScanner = lazy(() =>
  import("./camera-scanner").then((module) => ({
    default: module.CameraScanner,
  })),
);

const checkinResultSchema = z.object({
  ticketCode: z.string().min(1),
  attendeeName: z.string(),
  checkedInAt: z.number().int(),
});

export function StaffScanner({
  eventId,
  onExpired,
  onForbidden,
  onSuccess,
  canScan,
}: {
  eventId: string;
  onExpired: () => void;
  onForbidden?: () => void;
  onSuccess?: () => void;
  canScan: () => boolean;
}) {
  const [payload, setPayload] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [manualOpen, setManualOpen] = useState(false);
  const [result, setResult] = useState<ScanFeedback | null>(null);
  const inFlight = useRef(false);
  const lifecycle = useRef({ active: false });
  const pending = result?.kind === "pending";

  // biome-ignore lint/correctness/useExhaustiveDependencies: each event owns a separate scan lifecycle.
  useEffect(() => {
    const lifetime = { active: true };
    lifecycle.current = lifetime;
    inFlight.current = false;
    setCameraOpen(false);
    setPayload("");
    setResult(null);
    const hide = () => {
      if (document.visibilityState === "hidden") setCameraOpen(false);
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      lifetime.active = false;
      document.removeEventListener("visibilitychange", hide);
    };
  }, [eventId]);

  const submit = useCallback(
    async (raw: string) => {
      // Capture this mount's lifetime, including across Strict Mode effect restarts.
      const lifetime = lifecycle.current;
      if (!lifetime.active || inFlight.current || !canScan()) return;
      setCameraOpen(false);
      setPayload("");
      const scan = parseScan(eventId, raw);
      if (!scan) {
        setResult({
          kind: "error",
          message:
            "Mã QR chưa hợp lệ. Hãy quét QR trên vé hoặc nhập đầy đủ mã.",
        });
        return;
      }

      inFlight.current = true;
      setResult({ kind: "pending" });
      try {
        const response = checkinResultSchema.parse(
          await postJson<unknown>("/api/check-in", scan),
        );
        if (!lifetime.active) return;
        setResult({ kind: "success", ...response });
        onSuccess?.();
      } catch (error) {
        if (!lifetime.active) return;
        if (error instanceof RequestError && error.status === 401) {
          onExpired();
          return;
        }
        if (error instanceof RequestError && error.status === 403) {
          setCameraOpen(false);
          onForbidden?.();
        }
        const unknown =
          !(error instanceof RequestError) ||
          error.status >= 500 ||
          error.status === 408;
        setResult({
          kind: unknown ? "unknown" : "error",
          status: error instanceof RequestError ? error.status : undefined,
          message: unknown
            ? "Máy chủ có thể đã ghi nhận vé nhưng phản hồi bị gián đoạn. Không tự gửi lại; kiểm tra trạng thái vé hoặc xác nhận với Admin trước khi quét lại."
            : error instanceof RequestError
              ? error.message
              : "Không thể kết nối máy chủ. Hãy thử lại.",
        });
      } finally {
        if (lifetime.active) inFlight.current = false;
      }
    },
    [eventId, onExpired, onForbidden, onSuccess, canScan],
  );

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(payload);
  }

  return (
    <div
      className="staff-scanner flex min-w-0 flex-col gap-3 pb-[env(safe-area-inset-bottom)]"
      data-preview={cameraOpen || !result || pending}
    >
      {cameraOpen ? (
        <Suspense
          fallback={
            <div className="scanner-visual scanner-preview">
              <div className="scanner-placeholder" role="status">
                <Spinner />
                <p>Đang tải bộ quét…</p>
              </div>
            </div>
          }
        >
          <CameraScanner
            key={cameraAttempt}
            onScan={submit}
            onRetry={() => setCameraAttempt((previous) => previous + 1)}
            onManual={() => {
              setCameraOpen(false);
              setManualOpen(true);
            }}
          />
        </Suspense>
      ) : !result || pending ? (
        <div
          className="scanner-visual scanner-preview"
          data-state={pending ? "validating" : "idle"}
        >
          <div className="scanner-placeholder">
            {pending ? (
              <Spinner className="size-8" />
            ) : (
              <RiQrScan2Line aria-hidden="true" className="size-12" />
            )}
            <p className="font-medium">
              {pending ? "Đã nhận mã QR" : "Sẵn sàng quét vé"}
            </p>
            <p className="text-sm">
              {pending
                ? "Đang kiểm tra với hệ thống"
                : "Mở camera và đưa QR trên vé vào khung."}
            </p>
          </div>
        </div>
      ) : null}
      <CheckinFeedback result={result} />
      <Button
        size="lg"
        className="w-full"
        type="button"
        variant={cameraOpen ? "outline" : "default"}
        disabled={!eventId.trim() || pending || !canScan()}
        onClick={() => {
          if (!canScan()) return;
          setResult(null);
          setCameraOpen(!cameraOpen);
          setManualOpen(false);
        }}
      >
        {cameraOpen ? (
          <RiCameraOffLine aria-hidden="true" data-icon="inline-start" />
        ) : (
          <RiCameraLine aria-hidden="true" data-icon="inline-start" />
        )}
        {cameraOpen
          ? "Tắt camera"
          : pending
            ? "Đang xác thực…"
            : result?.kind === "success"
              ? "Quét vé tiếp theo"
              : result
                ? "Quét lại"
                : "Mở camera"}
      </Button>
      <Collapsible
        open={manualOpen}
        onOpenChange={(open) => {
          setManualOpen(open);
          if (open) setCameraOpen(false);
        }}
      >
        <CollapsibleTrigger
          render={
            <Button variant="ghost" className="w-full" disabled={pending} />
          }
        >
          <RiKeyboardLine aria-hidden="true" data-icon="inline-start" />
          Nhập mã thủ công
          <RiArrowDownSLine aria-hidden="true" data-icon="inline-end" />
        </CollapsibleTrigger>
        <CollapsibleContent keepMounted>
          <form onSubmit={submitManual} className="pt-3">
            <FieldGroup className="gap-3">
              <Field>
                <FieldLabel htmlFor="manual-token">
                  Nhập mã QR thủ công
                </FieldLabel>
                <Input
                  id="manual-token"
                  name="qrToken"
                  spellCheck={false}
                  type="password"
                  autoComplete="off"
                  value={payload}
                  onChange={(event) => setPayload(event.target.value)}
                  disabled={pending || cameraOpen}
                />
              </Field>
              <Button
                variant="outline"
                type="submit"
                disabled={
                  pending ||
                  cameraOpen ||
                  !eventId.trim() ||
                  !payload.trim() ||
                  !canScan()
                }
              >
                <RiQrScan2Line aria-hidden="true" data-icon="inline-start" />
                Xác thực mã nhập
              </Button>
            </FieldGroup>
          </form>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
