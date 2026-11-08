import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableCaption,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import type { DashboardData } from "./dashboard-api";
import { statusLabels } from "./events/api";
import { formatEventDate } from "../events/format";

const color = { light: "var(--chart-3)", dark: "var(--chart-2)" };
const shortDate = (value: number) => formatEventDate(value).slice(0, 5);
const compactCount = (value: number) =>
  new Intl.NumberFormat("vi-VN", { notation: "compact" }).format(value);

export function DashboardCharts({ data }: { data: DashboardData }) {
  const { dailyActivity, statusCounts } = data;
  const maximum = Math.max(
    1,
    ...dailyActivity.flatMap((row) => [row.registrations, row.checkins]),
  );
  const statuses = (
    ["draft", "published", "completed", "cancelled"] as const
  ).map((status) => ({
    label: statusLabels[status],
    count: statusCounts[status],
  }));
  const active = dailyActivity.some((row) => row.registrations || row.checkins);
  return (
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            <h2>Hoạt động 14 ngày</h2>
          </CardTitle>
          <CardDescription>
            {shortDate(dailyActivity[0].day)} –{" "}
            {shortDate(dailyActivity[13].day)} · Giờ Việt Nam (UTC+7)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid min-w-0 gap-6 sm:grid-cols-2">
            {(
              [
                { key: "registrations", title: "Đăng ký mới" },
                { key: "checkins", title: "Check-in thành công" },
              ] as const
            ).map(({ key, title }) => (
              <section key={key} className="min-w-0" aria-label={title}>
                <h3 className="mb-3 text-sm font-medium">{title}</h3>
                <ChartContainer
                  config={{ [key]: { label: title, theme: color } }}
                  className="h-44 w-full aspect-auto"
                  aria-label={`Biểu đồ ${title.toLowerCase()}`}
                >
                  <AreaChart
                    data={dailyActivity}
                    margin={{ top: 12, right: 12, left: -16, bottom: 0 }}
                    accessibilityLayer
                  >
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="day"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                      ticks={[
                        dailyActivity[0].day,
                        dailyActivity[6].day,
                        dailyActivity[13].day,
                      ]}
                      tickFormatter={shortDate}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={[0, maximum]}
                      tickFormatter={compactCount}
                      tickLine={false}
                      axisLine={false}
                      width={42}
                    />
                    <ChartTooltip
                      cursor={{ stroke: "var(--border)" }}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) =>
                            formatEventDate(Number(payload[0]?.payload.day))
                          }
                        />
                      }
                    />
                    <Area
                      dataKey={key}
                      type="linear"
                      stroke={`var(--color-${key})`}
                      fill={`var(--color-${key})`}
                      fillOpacity={0.1}
                      strokeWidth={2}
                      isAnimationActive={false}
                      activeDot={{
                        r: 4,
                        stroke: "var(--card)",
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ChartContainer>
              </section>
            ))}
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {active
              ? "Đăng ký mới bao gồm cả vé đã hủy; check-in tính theo ngày soát vé thành công."
              : "Chưa có đăng ký hoặc check-in trong 14 ngày này."}
          </p>
          <details className="border-t pt-3 text-xs">
            <summary className="cursor-pointer py-1 font-medium focus-visible:outline-2 focus-visible:outline-primary">
              Xem dữ liệu theo ngày
            </summary>
            <Table className="mt-3">
              <TableCaption className="sr-only">
                Đăng ký và check-in theo ngày
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày (VN)</TableHead>
                  <TableHead className="text-right">Đăng ký mới</TableHead>
                  <TableHead className="text-right">Check-in</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dailyActivity.map((row) => (
                  <TableRow key={row.day}>
                    <TableCell>{formatEventDate(row.day)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.registrations.toLocaleString("vi-VN")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.checkins.toLocaleString("vi-VN")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            <h2>Trạng thái sự kiện</h2>
          </CardTitle>
          <CardDescription>
            Toàn bộ {data.summary.totalEvents.toLocaleString("vi-VN")} sự kiện
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <ChartContainer
            config={{ count: { label: "Sự kiện", theme: color } }}
            className="h-52 w-full aspect-auto"
            aria-label="Biểu đồ trạng thái sự kiện"
          >
            <BarChart
              data={statuses}
              layout="vertical"
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              accessibilityLayer
              barSize={16}
            >
              <CartesianGrid horizontal={false} stroke="var(--border)" />
              <XAxis
                type="number"
                domain={[0, Math.max(1, ...statuses.map((row) => row.count))]}
                allowDecimals={false}
                tickFormatter={compactCount}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                dataKey="label"
                type="category"
                width={108}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)" }}
                content={<ChartTooltipContent />}
              />
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
          {data.summary.totalEvents === 0 ? (
            <p className="text-xs text-muted-foreground">Chưa có sự kiện.</p>
          ) : null}
          <details className="border-t pt-3 text-xs">
            <summary className="cursor-pointer py-1 font-medium focus-visible:outline-2 focus-visible:outline-primary">
              Xem số liệu trạng thái
            </summary>
            <Table className="mt-3">
              <TableCaption className="sr-only">
                Số sự kiện theo trạng thái
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Số sự kiện</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((row) => (
                  <TableRow key={row.label}>
                    <TableCell>{row.label}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.count.toLocaleString("vi-VN")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}
