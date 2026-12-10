import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EventDetails } from "../../events/event-details";
import { parseVietnamInput, type EventFormValues } from "./form-model";

export function EventPreview({
  values,
  open,
  onOpenChange,
  onConfirm,
  canConfirm,
}: {
  values: EventFormValues;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  canConfirm: boolean;
}) {
  const publishing = values.status === "published";
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        initialFocus={title}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-5xl"
      >
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1}>
            Xem trước sự kiện
          </DialogTitle>
          <DialogDescription>
            {publishing
              ? "Sự kiện sẽ xuất hiện công khai và mở đăng ký khi bạn xác nhận."
              : "Bản nháp chưa xuất hiện công khai. Đây là giao diện người tham dự sẽ thấy khi công bố."}
          </DialogDescription>
        </DialogHeader>
        <EventDetails
          event={{
            title: values.title.trim(),
            description: values.description,
            imageUrl: values.imageUrl?.trim(),
            location: values.location.trim(),
            startTime: parseVietnamInput(values.startTime),
            endTime: parseVietnamInput(values.endTime),
            maxCapacity: Number(values.maxCapacity),
            remainingSpots: Number(values.maxCapacity),
            isFull: false,
          }}
        />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Tiếp tục chỉnh sửa
          </Button>
          <Button type="button" disabled={!canConfirm} onClick={onConfirm}>
            {publishing ? "Xác nhận công bố" : "Xác nhận tạo bản nháp"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
