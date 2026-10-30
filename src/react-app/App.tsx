import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export default function App() {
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
          <CardDescription>
            Event registration, QR check-in, and attendance analytics. Product
            features are planned for later phases.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={checkWorker}>Check Worker</Button>
          <p role="status" className="text-sm text-muted-foreground">
            {connection}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
