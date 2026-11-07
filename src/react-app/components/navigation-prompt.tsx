import { useBlocker } from "react-router";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function NavigationPrompt({
  when,
  receipt = false,
}: {
  when: boolean;
  receipt?: boolean;
}) {
  const blocker = useBlocker(when);
  return (
    <AlertDialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open && blocker.state === "blocked") blocker.reset();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {receipt ? "Bạn đã lưu link vé chưa?" : "Rời trang khi chưa lưu?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {receipt
              ? "Hãy lưu link để mở lại vé. Link này sẽ không còn hiển thị khi bạn rời trang."
              : "Các thay đổi chưa lưu sẽ bị mất."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Ở lại</AlertDialogCancel>
          <Button onClick={() => blocker.proceed?.()}>Rời trang</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
