import { Link } from "react-router";
import { NavigationPrompt } from "@/components/navigation-prompt";
import { useEffect, useRef, useState } from "react";
import {
  RiCheckLine,
  RiFileDownloadLine,
  RiFileCopyLine,
  RiShieldKeyholeLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { formatEventDate, formatEventTime } from "@/features/events/format";
import { localTicketLink } from "@/features/tickets/navigation";
import type { RegistrationReceipt } from "./api";

export function RegistrationSuccess({
  receipt,
  backUrl,
}: {
  receipt: RegistrationReceipt;
  backUrl: string;
}) {
  const ticketLink = localTicketLink(receipt.claimUrl, window.location.origin);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const [revealed, setRevealed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState("");
  // The receipt is deliberately ephemeral. Warn before discarding an unsaved link.
  useEffect(() => {
    if (saved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [saved]);

  async function copyLink() {
    setCopying(true);
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(ticketLink);
      setSaved(true);
      setNotice("Đã sao chép link vé. Hãy dán vào nơi riêng tư để lưu lại.");
    } catch {
      setRevealed(true);
      setNotice(
        "Không thể sao chép tự động. Chọn link bên dưới và sao chép thủ công, hoặc lưu file.",
      );
    } finally {
      setCopying(false);
    }
  }

  function saveLink() {
    let objectUrl: string | undefined;
    try {
      const content = `Edge Event Platform\n${receipt.eventTitle}\nNgười tham dự: ${receipt.attendeeName}\nMã vé: ${receipt.ticketCode}\n\nLink vé bí mật (không chia sẻ công khai):\n${ticketLink}\n`;
      objectUrl = URL.createObjectURL(
        new Blob([content], { type: "text/plain;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "edge-event-ticket.txt";
      link.click();
      setSaved(true);
      setNotice(
        "Đã bắt đầu tải file chứa link vé. Hãy kiểm tra thư mục tải xuống và giữ file riêng tư.",
      );
    } catch {
      setNotice("Không thể tải file. Bạn có thể sao chép link vé để lưu lại.");
    } finally {
      if (objectUrl) {
        const url = objectUrl;
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }
  }

  return (
    <section
      aria-labelledby="registration-success-heading"
      className="mx-auto flex w-full max-w-2xl flex-col gap-7 pb-14"
    >
      <NavigationPrompt when={!saved} receipt />
      <div className="flex flex-col items-start gap-4">
        <Badge>
          <RiCheckLine aria-hidden="true" />
          Đã đăng ký
        </Badge>
        <h1
          id="registration-success-heading"
          tabIndex={-1}
          ref={headingRef}
          className="text-3xl font-semibold leading-tight tracking-tight outline-none sm:text-4xl"
        >
          Bạn đã có chỗ tham dự.
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          Lưu link vé ngay bên dưới để giữ thông tin truy cập vé của bạn.
        </p>
      </div>
      <Card className="overflow-hidden border-primary/20 pt-0">
        <div className="flex items-center justify-between gap-4 bg-primary px-6 py-4 text-primary-foreground">
          <span className="text-xs font-semibold tracking-widest">
            EDGE EVENT / ĐÃ GIỮ CHỖ
          </span>
          <RiCheckLine aria-hidden="true" className="size-5" />
        </div>
        <CardHeader>
          <CardTitle>
            <h2 className="break-words">{receipt.eventTitle}</h2>
          </CardTitle>
          <CardDescription>
            {formatEventTime(receipt.startTime)} ·{" "}
            {formatEventDate(receipt.startTime)} (UTC+7)
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <dl className="grid gap-5 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">Người tham dự</dt>
              <dd className="mt-1 font-medium break-words">
                {receipt.attendeeName}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-sm text-muted-foreground">Mã vé</dt>
              <dd className="mt-1 font-semibold break-all">
                {receipt.ticketCode}
              </dd>
            </div>
          </dl>
          <Separator />
          <Alert role="note">
            <RiShieldKeyholeLine aria-hidden="true" />
            <AlertTitle>Giữ link vé ở nơi riêng tư</AlertTitle>
            <AlertDescription>
              Ai có link đều có thể truy cập vé. Trang này không lưu link tự
              động; tải lại hoặc rời trang sẽ mất thông tin đang hiển thị. Đừng
              chia sẻ link hoặc file vé công khai.
            </AlertDescription>
          </Alert>
          <Button
            size="lg"
            nativeButton={false}
            render={
              <Link
                to={ticketLink}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
              />
            }
          >
            Mở vé QR (tab mới)
          </Button>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="button" onClick={copyLink} disabled={copying}>
              <RiFileCopyLine aria-hidden="true" data-icon="inline-start" />
              {copying ? "Đang sao chép…" : "Sao chép link vé"}
            </Button>
            <Button type="button" variant="outline" onClick={saveLink}>
              <RiFileDownloadLine aria-hidden="true" data-icon="inline-start" />
              Lưu link vào file
            </Button>
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
          {revealed ? (
            <Field>
              <FieldLabel htmlFor="secret-claim-link">
                Link vé bí mật
              </FieldLabel>
              <Input
                id="secret-claim-link"
                readOnly
                value={ticketLink}
                autoComplete="off"
                spellCheck={false}
                onFocus={(event) => event.currentTarget.select()}
                aria-describedby="secret-claim-help"
              />
              <FieldDescription id="secret-claim-help">
                Chọn toàn bộ link và sao chép vào nơi riêng tư.
              </FieldDescription>
            </Field>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              onClick={() => setRevealed(true)}
            >
              Hiện link để sao chép thủ công
            </Button>
          )}
          <p className="text-sm leading-relaxed text-muted-foreground">
            Mở vé để xuất trình QR tại điểm check-in. Hãy lưu link để mở lại vé
            khi cần.
          </p>
        </CardContent>
        <CardFooter>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={backUrl} />}
          >
            Quay lại sự kiện
          </Button>
        </CardFooter>
      </Card>
    </section>
  );
}
