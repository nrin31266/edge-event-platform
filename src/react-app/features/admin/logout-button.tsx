import { useContext, useRef, useState } from "react";
import { RiLogoutBoxRLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { signOutAdmin } from "./auth-actions";
import { AdminSessionReset } from "./mutation-access";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function LogoutButton({ menuItem = false }: { menuItem?: boolean }) {
  const resetSessionOwner = useContext(AdminSessionReset);
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function logout() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(null);
    const message = await signOutAdmin();
    if (!message) {
      resetSessionOwner();
      window.location.replace("/login");
      return;
    }
    setError(message);
    setPending(false);
    lock.current = false;
  }
  return (
    <div className="flex max-w-sm flex-col items-start gap-2">
      {menuItem ? (
        <DropdownMenuItem
          closeOnClick={false}
          onClick={logout}
          disabled={pending}
          className="w-full"
        >
          <RiLogoutBoxRLine aria-hidden="true" />
          {pending ? "Đang đăng xuất…" : "Đăng xuất"}
        </DropdownMenuItem>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={logout}
          disabled={pending}
        >
          {pending ? (
            <Spinner aria-hidden="true" data-icon="inline-start" />
          ) : (
            <RiLogoutBoxRLine aria-hidden="true" data-icon="inline-start" />
          )}
          {pending ? "Đang đăng xuất…" : "Đăng xuất"}
        </Button>
      )}
      {pending ? (
        <span role="status" className="sr-only">
          Đang đăng xuất
        </span>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
