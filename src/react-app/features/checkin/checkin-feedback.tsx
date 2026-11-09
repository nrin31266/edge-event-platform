import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RiCheckboxCircleLine, RiErrorWarningLine } from "@remixicon/react";
import { formatEventDate, formatEventTime } from "../events/format";

export type ScanFeedback =
  | { kind: "pending" }
  | {
      kind: "success";
      ticketCode: string;
      attendeeName: string;
      checkedInAt?: number;
    }
  | { kind: "error" | "unknown"; message: string; status?: number };

export function CheckinFeedback({ result }: { result: ScanFeedback | null }) {
  if (!result) return null;
  if (result.kind === "pending") return <p role="status">Đang xác thực vé…</p>;
  if (result.kind !== "success") {
    return (
      <Alert
        className="checkin-feedback"
        data-result={result.status === 409 ? "duplicate" : undefined}
        variant={result.status === 409 ? "default" : "destructive"}
      >
        <RiErrorWarningLine aria-hidden="true" />
        <AlertTitle>
          {result.kind === "unknown"
            ? "Chưa xác định kết quả"
            : result.status === 409
              ? "Vé đã check-in"
              : "Không thể check-in"}
        </AlertTitle>
        <AlertDescription>{result.message}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert role="status" className="checkin-feedback" data-result="success">
      <RiCheckboxCircleLine aria-hidden="true" />
      <AlertTitle>Check-in thành công</AlertTitle>
      <AlertDescription>
        {result.ticketCode} · {result.attendeeName}
        {result.checkedInAt ? (
          <p className="mt-2 text-xs">
            Ghi nhận lúc {formatEventTime(result.checkedInAt)} ·{" "}
            {formatEventDate(result.checkedInAt)} (VN)
          </p>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
