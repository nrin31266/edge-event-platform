import { RiAddLine, RiArrowRightUpLine } from "@remixicon/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function PresetPreview() {
  return (
    <section aria-labelledby="preset-heading" className="mb-14 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="outline">b1aIuQ2XC</Badge>
          <h2 id="preset-heading" className="text-3xl font-semibold tracking-tight">
            Preset playground
          </h2>
          <p className="text-muted-foreground">
            Luma · Stone · Blue · Raleway · Remix Icon
          </p>
        </div>
        <p className="text-sm text-muted-foreground">UI samples · No data is sent</p>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardContent>
            <Tabs defaultValue="typography" className="gap-6">
              <TabsList aria-label="Component samples" className="w-full">
                <TabsTrigger value="typography">Typography</TabsTrigger>
                <TabsTrigger value="controls">Controls</TabsTrigger>
              </TabsList>
              <TabsContent value="typography" className="space-y-5">
                <h3 className="text-2xl font-medium tracking-tight">Make room for good ideas.</h3>
                <p className="leading-relaxed text-muted-foreground">
                  Raleway brings a light, expressive rhythm to headings and everyday text.
                  Soft surfaces and generous corners keep the interface calm.
                </p>
                <Button variant="outline" className="w-full">Share Feedback</Button>
              </TabsContent>
              <TabsContent value="controls" className="space-y-6">
                <div className="flex flex-wrap gap-2">
                  <Button>Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge>Badge</Badge>
                  <Badge variant="secondary">Secondary</Badge>
                  <Badge variant="outline">Outline</Badge>
                </div>
                <label className="flex items-center justify-between gap-4">
                  Email notifications
                  <Switch defaultChecked aria-label="Email notifications" />
                </label>
                <label className="flex items-center justify-between gap-4">
                  Weekly digest
                  <Switch aria-label="Weekly digest" />
                </label>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Invite Team</CardTitle>
            <CardDescription>Add members to your workspace</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { name: "Alex", email: "alex@example.com", role: "Editor" },
              { name: "Sam", email: "sam@example.com", role: "Viewer" },
            ].map((member) => (
              <div key={member.name} className="flex gap-2">
                <Input aria-label={`${member.name} email`} type="email" defaultValue={member.email} />
                <Select defaultValue={member.role}>
                  <SelectTrigger aria-label={`${member.name} role`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Editor">Editor</SelectItem>
                    <SelectItem value="Viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ))}
            <div className="space-y-3 border-t pt-4">
              <label htmlFor="invite-link">Or share invite link</label>
              <Input id="invite-link" readOnly value="https://app.co/invite/x8f2k" />
            </div>
            <Button className="w-full">Send Invites</Button>
          </CardContent>
        </Card>

        <Card className="pt-0">
          <div
            aria-hidden="true"
            className="h-48 bg-[radial-gradient(ellipse_at_25%_20%,#122155_10%,transparent_65%),radial-gradient(ellipse_at_85%_85%,#7c90d1,transparent_65%),linear-gradient(135deg,#2246ad,#5368bd)]"
          />
          <CardHeader>
            <CardTitle className="text-lg">A clearer view of your events</CardTitle>
            <CardDescription className="leading-relaxed">
              Bring registrations, attendance and event activity together in one place.
              Spend more time with your community.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-3">
            <Button>Create Query <RiAddLine aria-hidden="true" data-icon="inline-end" /></Button>
            <Badge variant="secondary">Preview <RiArrowRightUpLine aria-hidden="true" /></Badge>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
