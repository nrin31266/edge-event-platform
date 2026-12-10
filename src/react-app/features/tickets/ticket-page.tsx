import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";
import {
  RiArrowLeftLine,
  RiRefreshLine,
  RiTicketLine,
  RiInformationLine,
  RiUserLine,
  RiCalendarLine,
  RiTimeLine,
  RiMapPinLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEventDate, formatEventTime } from "@/features/events/format";
import type { TicketClaimData } from "../../../shared/types/api";
import { fetchTicket, cancelTicket, TicketApiError } from "./api";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { getTicketStatus } from "./ticket-status";
import { TicketQrView } from "./ticket-qr-view";
import type { TicketRoute } from "./navigation";

type TicketState =
  | { status: "loading" }
  | { status: "error"; error: TicketApiError }
  | { status: "ready"; ticket: TicketClaimData };
export function TicketPage({ ticketCode, token }: TicketRoute) {
  const [state, setState] = useState<TicketState>(() =>
    token
      ? { status: "loading" }
      : { status: "error", error: new TicketApiError("MISSING_TOKEN") },
  );
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState("");
  const cancelLock = useRef(false);
  const lifetime = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new ticket invalidates earlier cancellation responses.
  useEffect(() => {
    lifetime.current++;
    setConfirming(false);
    setCancelling(false);
    setNotice("");
    cancelLock.current = false;
    return () => {
      lifetime.current++;
    };
  }, [ticketCode, token]);
  async function cancel() {
    if (
      cancelLock.current ||
      state.status !== "ready" ||
      state.ticket.status !== "confirmed"
    )
      return;
    const current = lifetime.current;
    cancelLock.current = true;
    setCancelling(true);
    setNotice("");
    try {
      await cancelTicket(state.ticket);
      if (current === lifetime.current)
        setNotice(
          "Yêu cầu hủy đã được xử lý. Trạng thái hiển thị theo máy chủ.",
        );
    } catch {
      if (current === lifetime.current)
        setNotice(
          "Chưa xác định kết quả hủy. Đang kiểm tra lại trạng thái vé; không tự gửi lại yêu cầu.",
        );
    } finally {
      if (current === lifetime.current) {
        setState({ status: "loading" });
        setConfirming(false);
        setCancelling(false);
        cancelLock.current = false;
        setAttempt((v) => v + 1);
      }
    }
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt explicitly refreshes the ticket from the API.
  useEffect(() => {
    const controller = new AbortController();
    if (token) setState({ status: "loading" });
    fetchTicket(ticketCode, token, controller.signal).then(
      (ticket) => {
        if (!controller.signal.aborted) setState({ status: "ready", ticket });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setState({
            status: "error",
            error:
              error instanceof TicketApiError
                ? error
                : new TicketApiError("API_ERROR"),
          });
      },
    );
    return () => controller.abort();
  }, [ticketCode, token, attempt]);
  const ticket = state.status === "ready" ? state.ticket : null;
  const status = ticket ? getTicketStatus(ticket) : null;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-7 pb-14">
      <nav aria-label="Điều hướng vé">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link to="/events" referrerPolicy="no-referrer" />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          Danh sách sự kiện
        </Button>
      </nav>
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Vé tham dự của bạn
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          Thông tin tham dự và mã QR dành riêng cho người giữ link vé.
        </p>
      </header>
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
      {state.status === "loading" ? (
        <Card role="status" aria-label="Đang tải vé">
          <CardHeader>
            <Skeleton className="h-7 w-3/4 motion-reduce:animate-none" />
            <span className="sr-only">Đang tải vé…</span>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <Skeleton className="h-48 w-full motion-reduce:animate-none" />
            <Skeleton className="aspect-square w-full motion-reduce:animate-none" />
          </CardContent>
        </Card>
      ) : state.status === "error" ? (
        <div className="flex flex-col items-start gap-4">
          <Alert variant="destructive">
            <RiInformationLine aria-hidden="true" />
            <AlertTitle>
              {state.error.retryable ? "Chưa thể tải vé" : "Không thể mở vé"}
            </AlertTitle>
            <AlertDescription>{state.error.message}</AlertDescription>
          </Alert>
          {state.error.retryable ? (
            <Button
              variant="outline"
              onClick={() => setAttempt((previous) => previous + 1)}
            >
              <RiRefreshLine aria-hidden="true" data-icon="inline-start" />
              Thử lại
            </Button>
          ) : null}
        </div>
      ) : ticket && status ? (
        <Card className="overflow-hidden border-primary/20 pt-0">
          <div className="flex items-center justify-between gap-3 bg-event-ink px-6 py-4 text-event-on-ink">
            <span className="text-sm font-bold">Vé tham dự Edge Event</span>
            <RiTicketLine aria-hidden="true" className="size-5" />
          </div>
          <CardHeader className="gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge
                variant={
                  status.canUseQr
                    ? "default"
                    : ticket.status === "cancelled"
                      ? "destructive"
                      : "secondary"
                }
              >
                {status.label}
              </Badge>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAttempt((previous) => previous + 1)}
              >
                <RiRefreshLine aria-hidden="true" data-icon="inline-start" />
                Làm mới trạng thái
              </Button>
            </div>
            <CardTitle className="min-w-0">
              <h2 className="text-2xl font-semibold leading-snug break-words sm:text-3xl">
                {ticket.event.title}
              </h2>
            </CardTitle>
            <CardDescription>{status.description}</CardDescription>
          </CardHeader>
          <CardContent className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-10">
            <div className="flex min-w-0 flex-col gap-6">
              <dl className="flex flex-col gap-5">
                <div>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <RiUserLine aria-hidden="true" className="size-4" />
                    Người tham dự
                  </dt>
                  <dd className="mt-1 font-medium break-words">
                    {ticket.attendeeName}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <RiTicketLine aria-hidden="true" className="size-4" />
                    Mã vé
                  </dt>
                  <dd className="mt-1 text-xl font-semibold break-all">
                    {ticket.ticketCode}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <RiCalendarLine aria-hidden="true" className="size-4" />
                    Bắt đầu
                  </dt>
                  <dd className="mt-1">
                    <time
                      dateTime={new Date(ticket.event.startTime).toISOString()}
                    >
                      {formatEventTime(ticket.event.startTime)} ·{" "}
                      {formatEventDate(ticket.event.startTime)}
                    </time>
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <RiTimeLine aria-hidden="true" className="size-4" />
                    Kết thúc
                  </dt>
                  <dd className="mt-1">
                    <time
                      dateTime={new Date(ticket.event.endTime).toISOString()}
                    >
                      {formatEventTime(ticket.event.endTime)} ·{" "}
                      {formatEventDate(ticket.event.endTime)}
                    </time>
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                    <RiMapPinLine aria-hidden="true" className="size-4" />
                    Địa điểm
                  </dt>
                  <dd className="mt-1 break-words">{ticket.event.location}</dd>
                </div>
                {ticket.status === "checked_in" &&
                ticket.checkedInAt !== null ? (
                  <div>
                    <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                      <RiCheckboxCircleLine
                        aria-hidden="true"
                        className="size-4"
                      />
                      Đã check-in lúc
                    </dt>
                    <dd className="mt-1">
                      {formatEventTime(ticket.checkedInAt)} ·{" "}
                      {formatEventDate(ticket.checkedInAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>
              <Separator />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Giờ Việt Nam (UTC+7). Trạng thái hiển thị theo lần tải gần nhất;
                nhân viên sẽ xác nhận tại điểm check-in.
              </p>
            </div>
            <div className="flex min-w-0 flex-col gap-5 border-t border-dashed pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-7">
              {cancelling ? (
                <p
                  role="status"
                  className="rounded-2xl border bg-muted/40 p-6 text-sm"
                >
                  Đang hủy vé. Mã QR tạm ẩn cho đến khi kiểm tra lại trạng thái.
                </p>
              ) : status.canUseQr ? (
                <TicketQrView
                  token={ticket.qrToken}
                  ticketCode={ticket.ticketCode}
                />
              ) : (
                <Alert role="note">
                  <RiTicketLine aria-hidden="true" />
                  <AlertTitle>{status.label}</AlertTitle>
                  <AlertDescription>
                    {status.description} Mã QR và tải ảnh không khả dụng cho
                    trạng thái này.
                  </AlertDescription>
                </Alert>
              )}
              {ticket.status === "confirmed" ? (
                <Button
                  variant="outline"
                  disabled={cancelling}
                  onClick={() => setConfirming(true)}
                >
                  <RiCloseCircleLine
                    aria-hidden="true"
                    data-icon="inline-start"
                  />
                  Hủy đăng ký
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}
      <p className="max-w-prose text-xs leading-relaxed text-muted-foreground">
        Link vé và ảnh QR là thông tin bí mật; đừng chia sẻ công khai. URL vé có
        thể được lưu trong lịch sử trình duyệt, hãy giữ link ở nơi riêng tư.
      </p>
      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!cancelling) setConfirming(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy vé tham dự?</AlertDialogTitle>
            <AlertDialogDescription>
              Vé {ticket?.ticketCode} sẽ mất hiệu lực và chỗ sẽ được trả lại.
              Bạn cần đăng ký lại nếu muốn tham dự. Vé đã check-in không thể
              hủy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Giữ vé</AlertDialogCancel>
            <AlertDialogAction
              disabled={cancelling}
              onClick={() => void cancel()}
            >
              {cancelling ? "Đang hủy…" : "Xác nhận hủy vé"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
