import { Skeleton } from "@/components/ui/skeleton";

export function WorkspaceLoading({ login = false }: { login?: boolean }) {
  return (
    <div
      role="status"
      aria-label="Đang tải"
      className="flex min-h-svh bg-background"
    >
      <span className="sr-only">Đang tải…</span>
      {!login ? (
        <aside
          aria-hidden="true"
          className="hidden w-64 shrink-0 flex-col gap-8 border-r bg-sidebar p-5 md:flex"
        >
          <Skeleton className="h-9 w-36" />
          <div className="grid gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-9 w-full" />
            ))}
          </div>
          <Skeleton className="mt-auto h-12 w-full" />
        </aside>
      ) : null}
      <div aria-hidden="true" className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center border-b px-6">
          <Skeleton className="h-6 w-32" />
        </div>
        <div
          className={
            login
              ? "mx-auto my-auto grid w-full max-w-md gap-6 px-5 py-10"
              : "grid gap-7 p-6 sm:p-8"
          }
        >
          <Skeleton className="h-8 w-40" />
          {login ? (
            <div className="grid gap-6 rounded-xl border p-6">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-32 w-full" />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
