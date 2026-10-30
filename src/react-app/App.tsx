import { PresetPreview } from "@/components/preset-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

export default function App() {
  return (
    <main className="min-h-svh bg-muted/50 text-foreground">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <PresetPreview />
        <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Badge variant="secondary">Cloudflare Edge</Badge>

            <div>
              <h1 className="text-3xl font-semibold tracking-tight">
                Event Operations
              </h1>
              <p className="mt-1 text-muted-foreground">
                Registration, QR check-in and attendance analytics.
              </p>
            </div>
          </div>

          <Button>Create event</Button>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Total registrations</CardDescription>
              <CardTitle className="text-3xl">248</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                32 registrations today
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Checked in</CardDescription>
              <CardTitle className="text-3xl">168</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Progress aria-label="Attendance" value={68} />
              <p className="text-sm text-muted-foreground">
                68% attendance rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Event status</CardDescription>
              <CardTitle>VKU Tech Conference</CardTitle>
            </CardHeader>
            <CardContent>
              <Badge>Registration open</Badge>
            </CardContent>
          </Card>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <Card>
            <CardHeader>
              <CardTitle>Current event</CardTitle>
              <CardDescription>
                Monitor registration and check-in activity.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="rounded-lg border p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-medium">Edge Serverless Workshop</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      30 October 2026 · VKU
                    </p>
                  </div>

                  <Badge variant="outline">Live</Badge>
                </div>

                <div className="mt-6 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Attendance</span>
                    <span className="text-muted-foreground">168 / 248</span>
                  </div>
                  <Progress aria-label="Attendance" value={68} />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button>Open QR scanner</Button>
                <Button variant="outline">View attendees</Button>
                <Button variant="secondary">Analytics</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick registration</CardTitle>
              <CardDescription>
                Preview of the attendee registration form.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <Input aria-label="Full name" placeholder="Full name" />
              <Input aria-label="Email address" type="email" placeholder="Email address" />

              <Button className="w-full">
                Register attendee
              </Button>

              <p className="text-xs leading-relaxed text-muted-foreground">
                A unique QR ticket will be generated after registration.
              </p>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
