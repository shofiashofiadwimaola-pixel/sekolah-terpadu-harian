import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarCheck, School, UserSquare2, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { PageHeader, Panel, RouteError, RouteNotFound } from "@/components/shared";
import { classOverviewQuery, dashboardQuery } from "@/lib/school";
import { attendancePercent, formatTanggal, STATUSES } from "@/lib/school-utils";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Dashboard", "Ringkasan jumlah peserta didik, guru, kelas, dan kehadiran."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(dashboardQuery),
      context.queryClient.ensureQueryData(classOverviewQuery),
    ]);
  },
  component: Dashboard,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const classChart = { jumlah: { label: "Peserta didik", color: "var(--chart-1)" } } satisfies ChartConfig;
const attendanceChart = {
  hadir: { label: "Hadir", color: "var(--chart-1)" },
  izin: { label: "Izin", color: "var(--chart-2)" },
  sakit: { label: "Sakit", color: "var(--chart-3)" },
  alpa: { label: "Tidak Hadir", color: "var(--chart-4)" },
} satisfies ChartConfig;

const statusDot: Record<string, string> = {
  hadir: "bg-chart-1",
  izin: "bg-chart-2",
  sakit: "bg-chart-3",
  alpa: "bg-chart-4",
};

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery);
  const { data: classes } = useSuspenseQuery(classOverviewQuery);
  const latest = data.days.at(-1);
  const percent = latest ? attendancePercent(latest) : 0;
  const totalGender = data.male + data.female;

  const stats = [
    { label: "Peserta Didik", value: data.students, icon: Users },
    { label: "Guru", value: data.teachers, icon: UserSquare2 },
    { label: "Kelas", value: data.classes, icon: School },
    { label: "Kehadiran Terakhir", value: latest ? `${percent}%` : "–", icon: CalendarCheck },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" description="Ringkasan data sekolah saat ini." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Panel key={s.label} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
                  {s.label}
                </p>
                <p
                  className="mt-2 text-2xl font-bold tabular-nums sm:text-3xl"
                  data-testid={`stat-${s.label}`}
                >
                  {s.value}
                </p>
              </div>
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:size-10">
                <s.icon className="size-5" />
              </div>
            </div>
          </Panel>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <h2 className="font-semibold">Kehadiran 7 Hari Terakhir</h2>
          <p className="text-sm text-muted-foreground">Jumlah peserta didik per status setiap hari.</p>
          {data.days.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              Belum ada catatan kehadiran.
            </p>
          ) : (
            <ChartContainer config={attendanceChart} className="mt-4 h-64 w-full">
              <BarChart
                data={data.days.map((d) => ({
                  ...d,
                  hari: formatTanggal(d.date, { day: "numeric", month: "short" }),
                }))}
              >
                <CartesianGrid vertical={false} />
                <XAxis dataKey="hari" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="hadir" stackId="a" fill="var(--color-hadir)" />
                <Bar dataKey="izin" stackId="a" fill="var(--color-izin)" />
                <Bar dataKey="sakit" stackId="a" fill="var(--color-sakit)" />
                <Bar dataKey="alpa" stackId="a" fill="var(--color-alpa)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="font-semibold">Ringkasan Kehadiran</h2>
          <p className="text-sm text-muted-foreground">
            {latest ? formatTanggal(latest.date) : "Belum ada catatan"}
          </p>
          <ul className="mt-4 space-y-3">
            {STATUSES.map((s) => (
              <li key={s.value} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${statusDot[s.value] ?? ""}`} />
                  {s.label}
                </span>
                <span className="font-semibold tabular-nums">{latest ? latest[s.value] : 0}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 border-t pt-4">
            <h3 className="text-sm font-semibold">Jenis Kelamin</h3>
            {[
              { label: "Laki-laki", value: data.male },
              { label: "Perempuan", value: data.female },
            ].map((g) => (
              <div key={g.label} className="mt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{g.label}</span>
                  <span className="font-medium tabular-nums">{g.value}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${totalGender ? (g.value / totalGender) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel className="mt-4 p-5">
        <h2 className="font-semibold">Peserta Didik per Kelas</h2>
        <p className="text-sm text-muted-foreground">Jumlah peserta didik di setiap kelas.</p>
        {classes.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Belum ada kelas.</p>
        ) : (
          <ChartContainer config={classChart} className="mt-4 h-64 w-full">
            <BarChart data={classes.map((c) => ({ kelas: c.name, jumlah: c.student_count }))}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="kelas" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="jumlah" fill="var(--color-jumlah)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </Panel>
    </div>
  );
}
