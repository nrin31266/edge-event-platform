import { useLayoutEffect, useEffect, useRef, type ReactNode } from "react";
import { useLocation, useSubmit } from "react-router";

export function AutoFilterForm({
  action,
  className,
  children,
}: {
  action: string;
  className?: string;
  children: ReactNode;
}) {
  const submit = useSubmit();
  const location = useLocation();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const composing = useRef(false);
  const previousLocation = useRef(location.pathname + location.search);
  const submitted = useRef<string | null>(null);
  const clear = () => window.clearTimeout(timer.current);
  function apply(element: HTMLFormElement, typing: boolean) {
    clear();
    const params = new URLSearchParams();
    new FormData(element).forEach((value, key) => {
      params.set(key, String(value));
    });
    submitted.current = params.toString();
    void submit(element, {
      action,
      method: "get",
      replace: typing,
      preventScrollReset: true,
    });
  }
  // Internal search updates preserve the caret and any text typed meanwhile.
  // Back/Forward and reset links restore controls from their URL defaults.
  useLayoutEffect(() => {
    const key = location.pathname + location.search;
    if (previousLocation.current === key) return;
    previousLocation.current = key;
    if (submitted.current === new URLSearchParams(location.search).toString()) {
      submitted.current = null;
      return;
    }
    window.clearTimeout(timer.current);
    const params = new URLSearchParams(location.search);
    for (const control of form.current?.elements ?? []) {
      if (
        control instanceof HTMLInputElement &&
        control.name &&
        control.type !== "hidden"
      )
        control.value = params.get(control.name) ?? "";
      if (control instanceof HTMLSelectElement && control.name)
        control.value =
          params.get(control.name) ?? control.options[0]?.value ?? "";
    }
  }, [location.pathname, location.search]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <form
      ref={form}
      action={action}
      method="get"
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        apply(event.currentTarget, false);
      }}
      onCompositionStart={() => {
        composing.current = true;
        clear();
      }}
      onCompositionEnd={(event) => {
        composing.current = false;
        const element = event.currentTarget;
        clear();
        timer.current = window.setTimeout(() => apply(element, true), 300);
      }}
      onChange={(event) => {
        clear();
        if (composing.current) return;
        const element = event.currentTarget;
        if (
          event.target instanceof HTMLInputElement &&
          ["text", "search"].includes(event.target.type)
        )
          timer.current = window.setTimeout(() => apply(element, true), 300);
        else apply(element, false);
      }}
    >
      {children}
    </form>
  );
}
