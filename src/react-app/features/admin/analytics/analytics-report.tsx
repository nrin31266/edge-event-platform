import {
  RiGroupLine,
  RiCheckboxCircleLine,
  RiPieChartLine,
  RiBuildingLine,
  RiBarChart2Line,
  RiErrorWarningLine,
} from "@remixicon/react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Analytics } from "./schema";
import {
  formatAnalyticsSlot,
  formatCount,
  formatPercent,
  scanResultLabel,
} from "./format";

const chartConfig = { count: { label: "Lượt", color: "var(--chart-1)" } };
const scanConfig = { count: { label: "Lượt quét", color: "var(--chart-2)" } };

export function AnalyticsReport({ data }: { data: Analytics }) {
  const { summary, timeSeries, scanResults } = data;
  const metrics = [
    {
      label: "Tổng đăng ký",
      value: formatCount(summary.totalRegistrations),
      note: "Số đăng ký đang hiệu lực",
      icon: RiGroupLine,
    },
    {
      label: "Tổng check-in",
      value: formatCount(summary.totalCheckedIn),
      note: "Người đã check-in",
      icon: RiCheckboxCircleLine,
    },
    {
      label: "Tỷ lệ tham dự",
      value: formatPercent(summary.attendanceRate),
      note: "Check-in / đăng ký đang hiệu lực",
      icon: RiPieChartLine,
    },
    {
      label: "Sức chứa",
      value: formatCount(summary.totalCapacity),
      note: "Số chỗ của sự kiện",
      icon: RiBuildingLine,
    },
    {
      label: "Tỷ lệ lấp đầy",
      value: formatPercent(summary.occupancyRate),
      note: "Đăng ký đang hiệu lực / sức chứa",
      icon: RiBarChart2Line,
    },
    {
      label: "Quét không thành công",
      value: formatCount(summary.totalFailedScans),
      note: "Số lượt quét, không phải số người",
      icon: RiErrorWarningLine,
    },
  ];
  const velocity = timeSeries.map((slot) => ({
    ...slot,
    label: formatAnalyticsSlot(slot.timeSlot),
  }));
  const scans = scanResults.map((scan) => ({
    ...scan,
    label: scanResultLabel(scan.result),
  }));
  return (
    <div className="flex min-w-0 flex-col gap-7">
      <section
        aria-label="Chỉ số tham dự"
        className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-3 xl:gap-4"
      >
        {metrics.map(({ label, value, note, icon: Icon }) => (
          <Card key={label} className="min-w-0 gap-4">
            <CardHeader className="flex min-h-10 flex-row items-start justify-between gap-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {label}
              </CardTitle>
              <Icon
                aria-hidden="true"
                className="size-5 shrink-0 text-primary"
              />
            </CardHeader>
            <CardContent>
              <p className="break-words text-3xl font-semibold tracking-tight tabular-nums">
                {value}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {note}
              </p>
            </CardContent>
          </Card>
        ))}
      </section>
      {summary.totalRegistrations === 0 && summary.totalCheckedIn === 0 ? (
        <p
          role="status"
          className="rounded-xl border border-dashed bg-muted/30 px-5 py-4 text-sm leading-relaxed text-muted-foreground"
        >
          Chưa có đăng ký hoặc check-in. Các chỉ số sẽ thay đổi khi phát sinh dữ
          liệu; bạn có thể làm mới để kiểm tra.
        </p>
      ) : null}
      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Nhịp check-in</CardTitle>
            <CardDescription>
              Lượt quét thành công theo khung 15 phút · Giờ Việt Nam (UTC+7).
              Chỉ hiển thị các khung có dữ liệu.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {timeSeries.some((slot) => slot.count > 0) ? (
              <ChartContainer
                config={chartConfig}
                className="h-64 w-full aspect-auto"
                aria-label="Biểu đồ lượt check-in theo thời gian"
              >
                <BarChart
                  accessibilityLayer
                  data={velocity}
                  margin={{ left: 0, right: 8, bottom: 12 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={32}
                    tickFormatter={(value: string) =>
                      value.replace(/\/\d{4}/, "")
                    }
                  />
                  <YAxis
                    width={38}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCount}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    fill="var(--color-count)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="flex min-h-48 items-center justify-center text-center text-sm text-muted-foreground">
                Chưa có lượt check-in theo thời gian.
              </p>
            )}
            {timeSeries.length > 0 ? (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer rounded-md py-2 font-medium focus-visible:outline-2 focus-visible:outline-primary">
                  Xem dữ liệu check-in dạng bảng
                </summary>
                <Table>
                  <TableCaption>
                    Lượt quét thành công · Khung 15 phút · UTC+7
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Thời gian</TableHead>
                      <TableHead className="text-right">Lượt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {velocity.map((slot) => (
                      <TableRow key={slot.timeSlot}>
                        <TableCell>{slot.label}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCount(slot.count)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </details>
            ) : null}
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Kết quả quét vé</CardTitle>
            <CardDescription>
              Tất cả lượt quét được ghi nhận cho sự kiện. Một vé có thể được
              quét nhiều lần.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {scans.some((scan) => scan.count > 0) ? (
              <ChartContainer
                config={scanConfig}
                className="h-64 w-full aspect-auto"
                aria-label="Biểu đồ phân bổ kết quả quét vé"
              >
                <BarChart
                  accessibilityLayer
                  data={scans}
                  layout="vertical"
                  margin={{ left: 0, right: 16 }}
                >
                  <CartesianGrid horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tickFormatter={formatCount}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={112}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: string) =>
                      value.length > 19 ? `${value.slice(0, 18)}…` : value
                    }
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    fill="var(--color-count)"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={32}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <p className="flex min-h-48 items-center justify-center text-center text-sm text-muted-foreground">
                Chưa có lượt quét vé.
              </p>
            )}
            {scans.length > 0 ? (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer rounded-md py-2 font-medium focus-visible:outline-2 focus-visible:outline-primary">
                  Xem kết quả quét dạng bảng
                </summary>
                <Table>
                  <TableCaption>Số lượt quét theo kết quả</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kết quả</TableHead>
                      <TableHead className="text-right">Lượt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {scans.map((scan) => (
                      <TableRow key={scan.result}>
                        <TableCell className="max-w-48 whitespace-normal break-words">
                          {scan.label}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCount(scan.count)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </details>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
