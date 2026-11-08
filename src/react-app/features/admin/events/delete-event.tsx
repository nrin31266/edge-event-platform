import { RiDeleteBinLine } from "@remixicon/react";
import { useContext, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { AdminMutationAccess } from "../mutation-access";
import { adminEventsApi, type AdminEvent } from "./api";

export function DeleteEvent({
  event,
  onDeleted,
}: {
  event: AdminEvent;
  onDeleted: (event: AdminEvent) => void;
}) {
  const canMutate = useContext(AdminMutationAccess);
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function remove() {
    if (!canMutate() || locked.current || confirmation !== event.title) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      onDeleted(await adminEventsApi.remove(event.id));
    } catch {
      setError("Chưa thể xoá sự kiện. Vui lòng thử lại.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="ghost"
        className="self-start text-destructive"
        disabled={!canMutate()}
        onClick={() => {
          setConfirmation("");
          setError("");
          setOpen(true);
        }}
      >
        <RiDeleteBinLine aria-hidden="true" data-icon="inline-start" />
        Xoá sự kiện
      </Button>
      <AlertDialog
        open={open && canMutate()}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá sự kiện?</AlertDialogTitle>
            <AlertDialogDescription>
              Sự kiện sẽ ngừng hiển thị công khai, nhận đăng ký và check-in.
              Đăng ký và lịch sử vẫn được giữ lại. Sự kiện sẽ rời danh sách.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-3">
            <Label htmlFor="delete-event-name">
              Nhập chính xác tên sự kiện
            </Label>
            <p
              id="delete-event-title"
              className="text-sm font-medium break-words select-text"
            >
              {event.title}
            </p>
            <Input
              id="delete-event-name"
              aria-describedby="delete-event-title"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              disabled={busy}
              autoComplete="off"
            />
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Giữ sự kiện</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={busy || !canMutate() || confirmation !== event.title}
              onClick={() => void remove()}
            >
              {busy ? "Đang xoá…" : "Xác nhận xoá"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
