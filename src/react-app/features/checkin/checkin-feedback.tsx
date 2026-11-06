import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export type ScanFeedback =
  | { kind: "pending" }
  | { kind: "success"; ticketCode: string; attendeeName: string }
  | { kind: "error"; message: string };

export function CheckinFeedback({ result }: { result: ScanFeedback | null }) {
  if (!result) return null;
  if (result.kind === "pending") return <p role="status">Đang xác thực vé…</p>;
  if (result.kind === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>Chưa check-in</AlertTitle>
        <AlertDescription>{result.message}</AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert role="status">
      <AlertTitle>Check-in thành công</AlertTitle>
      <AlertDescription>
        {result.ticketCode} · {result.attendeeName}
      </AlertDescription>
    </Alert>
  );
}
