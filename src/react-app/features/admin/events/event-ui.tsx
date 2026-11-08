import { Badge } from "@/components/ui/badge";
import { statusLabels, type EventStatus } from "./api";

export function EventBadge({
  status,
  deleted = false,
}: {
  status: EventStatus;
  deleted?: boolean;
}) {
  return (
    <Badge
      variant={
        deleted
          ? "outline"
          : status === "published"
            ? "default"
            : status === "cancelled"
              ? "destructive"
              : status === "draft"
                ? "secondary"
                : "outline"
      }
    >
      {deleted ? "Đã xoá" : statusLabels[status]}
    </Badge>
  );
}
