import { lazy, Suspense, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

const TicketPage = lazy(() => import("./features/checkin/ticket-page"));
const StaffPage = lazy(() => import("./features/checkin/staff-page"));

export default function App() {
  const path = window.location.pathname;
  const ticket = /^\/ticket\/([a-zA-Z0-9-]+)\/?$/.exec(path);
  if (ticket || path === "/staff/check-in" || path === "/staff/check-in/") {
    return (
      <Suspense
        fallback={
          <p role="status" className="p-6">
            Đang tải…
          </p>
        }
      >
        {ticket ? (
          <TicketPage
            ticketCode={ticket[1]}
            token={
              new URLSearchParams(window.location.search).get("token") ?? ""
            }
          />
        ) : (
          <StaffPage />
        )}
      </Suspense>
    );
  }
  return <Foundation />;
}

function Foundation() {
  const [connection, setConnection] = useState("");

  async function checkWorker() {
    setConnection("Checking Worker…");
    try {
      const response = await fetch("/api/");
      if (!response.ok) throw new Error("Worker request failed");
      const data: unknown = await response.json();
      if (
        typeof data !== "object" ||
        data === null ||
        !("name" in data) ||
        data.name !== "Cloudflare"
      ) {
        throw new Error("Unexpected Worker response");
      }
      setConnection("Worker connected");
    } catch {
      setConnection("Worker connection failed");
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/50 p-6 text-foreground">
      <Card className="w-full max-w-lg">
        <CardHeader className="gap-3">
          <Badge>Foundation ready</Badge>
          <h1 className="text-3xl font-semibold tracking-tight">
            Edge Event Platform
          </h1>
          <CardDescription>Event registration and QR check-in.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-3">
          <Button render={<a href="/staff/check-in" />}>Staff check-in</Button>
          <Button variant="outline" onClick={checkWorker}>
            Check Worker
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {connection}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
