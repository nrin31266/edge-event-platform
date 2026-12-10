import { useState } from "react";
import { RiCalendarEventLine } from "@remixicon/react";
import { cn } from "@/lib/utils";
import { formatEventDate } from "./format";

export function EventCover({
  imageUrl,
  title,
  startTime,
  className,
  compact = false,
}: {
  imageUrl?: string | null;
  title: string;
  startTime: number;
  className?: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const date = formatEventDate(startTime);
  return (
    <div
      className={cn(
        "relative aspect-video overflow-hidden bg-event-ink text-event-on-ink",
        className,
      )}
    >
      {imageUrl && failed !== imageUrl ? (
        <img
          src={imageUrl}
          alt={`Ảnh bìa ${title}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover object-center"
          onError={() => setFailed(imageUrl)}
        />
      ) : (
        <div
          aria-hidden="true"
          className={
            compact
              ? "flex h-full items-center justify-center p-3"
              : "flex h-full items-end justify-between gap-4 p-7"
          }
        >
          <div
            className={
              compact
                ? "flex flex-col items-center gap-1"
                : "flex flex-col gap-1"
            }
          >
            <span
              className={
                compact
                  ? "text-3xl font-semibold leading-none tabular-nums sm:text-4xl"
                  : "text-6xl font-bold leading-none tracking-tight tabular-nums"
              }
            >
              {date.slice(0, 2)}
            </span>
            <span className={compact ? "text-xs" : "text-sm"}>
              {date.slice(3)}
            </span>
          </div>
          {!compact ? (
            <RiCalendarEventLine className="size-16 shrink-0 text-event-accent opacity-70" />
          ) : null}
        </div>
      )}
    </div>
  );
}
