import { RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";

export function RefreshButton({
  onClick,
  busy = false,
}: {
  onClick: () => void;
  busy?: boolean;
}) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy}
    >
      <RiRefreshLine
        aria-hidden="true"
        className={busy ? "animate-spin motion-reduce:animate-none" : ""}
      />
      Làm mới
    </Button>
  );
}
