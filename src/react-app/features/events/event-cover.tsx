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
        "relative aspect-video overflow-hidden bg-primary text-primary-foreground",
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
          className="absolute inset-0 size-full object-cover"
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
            {!compact ? (
              <span className="text-xs font-semibold tracking-widest">
                EDGE / EVENT
              </span>
            ) : null}
            <span
              className={
                compact
                  ? "text-3xl font-semibold leading-none tabular-nums sm:text-4xl"
                  : "text-6xl font-semibold leading-none tracking-tighter tabular-nums"
              }
            >
              {date.slice(0, 2)}
            </span>
            <span className={compact ? "text-xs" : "text-sm"}>
              {date.slice(3)}
            </span>
          </div>
          {!compact ? (
            <RiCalendarEventLine className="size-20 shrink-0 opacity-30" />
          ) : null}
        </div>
      )}
    </div>
  );
}
