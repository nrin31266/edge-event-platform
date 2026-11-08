import { Link } from "react-router";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { RiUserAddLine, RiUserUnfollowLine } from "@remixicon/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/refresh-button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { createAdminRequest, AdminApiError } from "../api";
import { adminStaffApi } from "../staff/api";
import { AdminMutationAccess } from "../mutation-access";
import { useAdminRequest } from "../use-admin-request";
import { AdminLoading, AdminRequestError } from "../admin-ui";

const rosterSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    assignedAt: z.number(),
  }),
);
type Assigned = z.infer<typeof rosterSchema>[number];
const request = createAdminRequest((...args) => globalThis.fetch(...args));
export function EventAssignments({
  id,
  readOnly = false,
}: {
  id: string;
  readOnly?: boolean;
}) {
  const canMutate = useContext(AdminMutationAccess);
  const path = `/api/admin/events/${encodeURIComponent(id)}/staff`;
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [assigned, accounts] = await Promise.all([
        request(path, rosterSchema, { signal }),
        adminStaffApi.list(signal),
      ]);
      return { assigned, accounts };
    },
    [path],
  );
  const { state, retry, isRefreshing } = useAdminRequest(load);
  const [selected, setSelected] = useState("");
  const [removing, setRemoving] = useState<Assigned | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState<AdminApiError | null>(null);
  const [notice, setNotice] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function mutate(remove?: Assigned) {
    if (
      readOnly ||
      !canMutate() ||
      isRefreshing ||
      locked.current ||
      (!remove && !selected)
    )
      return;
    locked.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      if (remove)
        await request(`${path}/${encodeURIComponent(remove.id)}`, z.null(), {
          method: "DELETE",
        });
      else
        await request(
          path,
          z.object({ eventId: z.string(), staffId: z.string() }),
          { method: "POST", body: JSON.stringify({ staffId: selected }) },
        );
      if (!mounted.current) return;
      setSelected("");
      setRemoving(null);
      setNotice(
        remove
          ? `Đã gỡ phân công ${remove.name}. Các Staff khác giữ nguyên.`
          : "Đã thêm phân công Staff.",
      );
      retry();
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof AdminApiError ? cause : new AdminApiError(0));
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  if (error && [401, 403].includes(error.status))
    return <AdminRequestError error={error} />;
  if (state.status === "loading") return <AdminLoading />;
  if (state.status === "error")
    return <AdminRequestError error={state.error} retry={retry} />;
  const available = state.data.accounts.filter(
    (account) => !state.data.assigned.some((staff) => staff.id === account.id),
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Nhân sự sự kiện · {state.data.assigned.length} Staff
        </CardTitle>
        <CardDescription>
          Thêm nhiều nhân viên để cùng soát vé. Mỗi người có thể được giao nhiều
          sự kiện.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {notice ? (
          <p role="status" className="text-sm">
            {notice}
          </p>
        ) : null}
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Chưa thể cập nhật phân công</AlertTitle>
            <AlertDescription>
              {error.message} Hãy tải lại danh sách để kiểm tra trước khi thử
              lại.
            </AlertDescription>
          </Alert>
        ) : null}
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void mutate();
          }}
        >
          <Field className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
            <FieldLabel htmlFor="assigned-staff">Chọn Staff</FieldLabel>
            <NativeSelect
              id="assigned-staff"
              className="w-full"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              disabled={readOnly || busy || isRefreshing || !canMutate()}
            >
              <NativeSelectOption value="">
                Chọn nhân viên để phân công
              </NativeSelectOption>
              {available.map((account) => (
                <NativeSelectOption key={account.id} value={account.id}>
                  {account.name} · {account.email}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <Button
            type="submit"
            disabled={
              readOnly || busy || isRefreshing || !selected || !canMutate()
            }
          >
            <RiUserAddLine aria-hidden="true" data-icon="inline-start" />
            Thêm phân công
          </Button>
          <RefreshButton onClick={retry} busy={busy || isRefreshing} />
        </form>
        {!state.data.assigned.length ? (
          <Alert>
            <AlertTitle>Chưa có Staff được giao</AlertTitle>
            <AlertDescription>
              Chọn tài khoản ở trên. Nếu chưa có tài khoản,{" "}
              <Link className="underline" to="/admin/staff">
                tạo Staff
              </Link>{" "}
              trước khi phân công.
            </AlertDescription>
          </Alert>
        ) : (
          <ul className="flex flex-col divide-y">
            {state.data.assigned.map((staff) => (
              <li
                key={staff.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar>
                    <AvatarFallback>
                      {staff.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="break-words font-medium">{staff.name}</p>
                    <p className="break-all text-sm text-muted-foreground">
                      {staff.email}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  disabled={readOnly || busy || isRefreshing || !canMutate()}
                  aria-label={`Gỡ phân công ${staff.name}`}
                  onClick={() => setRemoving(staff)}
                >
                  <RiUserUnfollowLine
                    aria-hidden="true"
                    data-icon="inline-start"
                  />
                  Gỡ phân công
                </Button>
              </li>
            ))}
          </ul>
        )}
        <AlertDialog
          open={!!removing && canMutate()}
          onOpenChange={(open) => {
            if (!open && !busy) setRemoving(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Gỡ phân công {removing?.name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                Người này sẽ ngừng có quyền soát vé tại sự kiện. Các phân công
                khác và lịch sử check-in được giữ nguyên.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>
                Giữ phân công
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={readOnly || busy || isRefreshing || !canMutate()}
                onClick={() => {
                  if (removing) void mutate(removing);
                }}
              >
                Xác nhận gỡ
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
