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
import { postJson, RequestError } from "./api";
import { CheckinFeedback, type ScanFeedback } from "./checkin-feedback";
import { parseScan } from "./scan";

const CameraScanner = lazy(() =>
  import("./camera-scanner").then((module) => ({
    default: module.CameraScanner,
  })),
);

type CheckinResult = { ticketCode: string; attendeeName: string };

export function StaffScanner({ onExpired }: { onExpired: () => void }) {
  const [eventId, setEventId] = useState("");
  const [payload, setPayload] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [result, setResult] = useState<ScanFeedback | null>(null);
  const inFlight = useRef(false);
  const lifecycle = useRef({ active: false });
  const pending = result?.kind === "pending";

  useEffect(() => {
    const lifetime = { active: true };
    lifecycle.current = lifetime;
    inFlight.current = false;
    return () => {
      lifetime.active = false;
    };
  }, []);

  const submit = useCallback(
    async (raw: string) => {
      // Capture this mount's lifetime, including across Strict Mode effect restarts.
      const lifetime = lifecycle.current;
      if (!lifetime.active || inFlight.current) return;
      setCameraOpen(false);
      setPayload("");
      const scan = parseScan(eventId, raw);
      if (!scan) {
        setResult({
          kind: "error",
          message: "Hãy nhập mã sự kiện và quét hoặc nhập mã QR hợp lệ của vé.",
        });
        return;
      }

      inFlight.current = true;
      setResult({ kind: "pending" });
      try {
        const response = await postJson<CheckinResult>("/api/check-in", scan);
        if (!lifetime.active) return;
        setResult({ kind: "success", ...response });
      } catch (error) {
        if (!lifetime.active) return;
        if (error instanceof RequestError && error.status === 401) {
          onExpired();
          return;
        }
        setResult({
          kind: "error",
          message:
            error instanceof RequestError
              ? error.message
              : "Không thể kết nối máy chủ. Hãy thử lại.",
        });
      } finally {
        if (lifetime.active) inFlight.current = false;
      }
    },
    [eventId, onExpired],
  );

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(payload);
  }

  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="event-id">Mã sự kiện</FieldLabel>
        <Input
          id="event-id"
          placeholder="evt_…"
          value={eventId}
          onChange={(event) => {
            setEventId(event.target.value);
            setResult(null);
          }}
          disabled={cameraOpen || pending}
        />
      </Field>
      <Button
        type="button"
        variant={cameraOpen ? "outline" : "default"}
        disabled={!eventId.trim() || pending}
        onClick={() => {
          setResult(null);
          setCameraOpen(!cameraOpen);
        }}
      >
        {cameraOpen ? "Tắt camera" : result ? "Quét lại" : "Mở camera"}
      </Button>
      {cameraOpen && (
        <Suspense fallback={<p role="status">Đang tải bộ quét…</p>}>
          <CameraScanner onScan={submit} />
        </Suspense>
      )}
      <CheckinFeedback result={result} />
      <form onSubmit={submitManual}>
        <FieldGroup className="gap-3">
          <Field>
            <FieldLabel htmlFor="manual-token">Nhập mã QR thủ công</FieldLabel>
            <Input
              id="manual-token"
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
              pending || cameraOpen || !eventId.trim() || !payload.trim()
            }
          >
            Xác thực mã nhập
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
