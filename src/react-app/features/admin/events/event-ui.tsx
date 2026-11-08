import { Badge } from "@/components/ui/badge";
import { statusLabels, type EventStatus } from "./api";

export function EventBadge({ status }: { status: EventStatus }) {
  return (
    <Badge
      variant={
        status === "published"
          ? "default"
          : status === "cancelled"
            ? "destructive"
            : status === "draft"
              ? "secondary"
              : "outline"
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}
