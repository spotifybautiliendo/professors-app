import Link from "next/link"
import { redirect } from "next/navigation"
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  DollarSign,
  UserPlus,
  Users,
} from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type MonthRevenue = {
  label: string
  amount: number
}

type StudentLite = {
  id: string
  full_name: string
  status: "active" | "inactive"
}

type SubscriptionLite = {
  id: string
  status: "pending" | "active" | "cancelled" | "paused" | "expired"
  student_id: string | null
  next_billing_date: string | null
}

type PaymentChartLite = {
  amount: number | null
  paid_at: string | null
}

type PaymentRecentLite = {
  id: string
  amount: number | null
  currency: string | null
  status: string
  paid_at: string | null
  created_at: string
  student_id: string | null
}

type DashboardSearchParams = {
  demo?: string | string[]
}

function getMockDashboardData(now: Date) {
  const toISODate = (daysFromNow: number) =>
    new Date(now.getTime() + daysFromNow * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10)
  const toISODateTime = (daysFromNow: number) =>
    new Date(now.getTime() + daysFromNow * 24 * 60 * 60 * 1000).toISOString()

  const students: StudentLite[] = [
    { id: "s1", full_name: "Ana Perez", status: "active" },
    { id: "s2", full_name: "Juan Gomez", status: "active" },
    { id: "s3", full_name: "Camila Lopez", status: "active" },
    { id: "s4", full_name: "Tomas Ruiz", status: "active" },
    { id: "s5", full_name: "Valentina Diaz", status: "active" },
    { id: "s6", full_name: "Lucio Sosa", status: "active" },
    { id: "s7", full_name: "Julieta Romero", status: "inactive" },
    { id: "s8", full_name: "Mateo Vega", status: "inactive" },
  ]

  const subscriptions: SubscriptionLite[] = [
    { id: "sub1", status: "active", student_id: "s1", next_billing_date: toISODate(2) },
    { id: "sub2", status: "active", student_id: "s2", next_billing_date: toISODate(5) },
    { id: "sub3", status: "active", student_id: "s3", next_billing_date: toISODate(10) },
    { id: "sub4", status: "pending", student_id: "s4", next_billing_date: toISODate(3) },
    { id: "sub5", status: "paused", student_id: "s5", next_billing_date: null },
    { id: "sub6", status: "cancelled", student_id: "s7", next_billing_date: null },
    { id: "sub7", status: "expired", student_id: "s8", next_billing_date: null },
  ]

  const chartPayments: PaymentChartLite[] = [
    { amount: 42000, paid_at: toISODateTime(-165) },
    { amount: 162000, paid_at: toISODateTime(-135) },
    { amount: 154500, paid_at: toISODateTime(-105) },
    { amount: 171000, paid_at: toISODateTime(-75) },
    { amount: 188000, paid_at: toISODateTime(-45) },
    { amount: 196000, paid_at: toISODateTime(-15) },
  ]

  const recentPayments: PaymentRecentLite[] = [
    {
      id: "p1",
      amount: 32000,
      currency: "ARS",
      status: "approved",
      paid_at: toISODateTime(-1),
      created_at: toISODateTime(-1),
      student_id: "s1",
    },
    {
      id: "p2",
      amount: 28000,
      currency: "ARS",
      status: "approved",
      paid_at: toISODateTime(-2),
      created_at: toISODateTime(-2),
      student_id: "s2",
    },
    {
      id: "p3",
      amount: 30000,
      currency: "ARS",
      status: "approved",
      paid_at: toISODateTime(-4),
      created_at: toISODateTime(-4),
      student_id: "s3",
    },
    {
      id: "p4",
      amount: 30000,
      currency: "ARS",
      status: "pending",
      paid_at: null,
      created_at: toISODateTime(-6),
      student_id: "s4",
    },
    {
      id: "p5",
      amount: 28000,
      currency: "ARS",
      status: "approved",
      paid_at: toISODateTime(-8),
      created_at: toISODateTime(-8),
      student_id: "s5",
    },
    {
      id: "p6",
      amount: 24000,
      currency: "ARS",
      status: "rejected",
      paid_at: null,
      created_at: toISODateTime(-10),
      student_id: "s6",
    },
  ]

  return {
    students,
    subscriptions,
    chartPayments,
    recentPayments,
    mpStatus: "connected" as const,
  }
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateIsoOrDate: string | null) {
  if (!dateIsoOrDate) return "-"
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(dateIsoOrDate))
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<DashboardSearchParams> | DashboardSearchParams
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const resolvedSearchParams = ((await searchParams) ?? {}) as DashboardSearchParams
  const demoParam = resolvedSearchParams.demo
  const demoMode = Array.isArray(demoParam)
    ? demoParam.includes("1")
    : demoParam === "1"

  const now = new Date()
  const startNextMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
  )
  const startSixMonthsWindow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
  )

  let students: StudentLite[] = []
  let subscriptions: SubscriptionLite[] = []
  let chartPayments: PaymentChartLite[] = []
  let recentPayments: PaymentRecentLite[] = []
  let mpStatus: "connected" | "disconnected" | "needs_reauth" = "disconnected"

  if (demoMode) {
    const mock = getMockDashboardData(now)
    students = mock.students
    subscriptions = mock.subscriptions
    chartPayments = mock.chartPayments
    recentPayments = mock.recentPayments
    mpStatus = mock.mpStatus
  } else {
    const [studentsRes, subscriptionsRes, mpAccountRes, chartPaymentsRes, recentPaymentsRes] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, full_name, status")
          .eq("professor_id", user.id),
        supabase
          .from("subscriptions")
          .select("id, status, student_id, next_billing_date")
          .eq("professor_id", user.id),
        supabase
          .from("mp_accounts")
          .select("status")
          .eq("professor_id", user.id)
          .maybeSingle(),
        supabase
          .from("payments")
          .select("amount, paid_at")
          .eq("professor_id", user.id)
          .gte("paid_at", startSixMonthsWindow.toISOString())
          .lt("paid_at", startNextMonth.toISOString())
          .order("paid_at", { ascending: true }),
        supabase
          .from("payments")
          .select("id, amount, currency, status, paid_at, created_at, student_id")
          .eq("professor_id", user.id)
          .order("created_at", { ascending: false })
          .limit(8),
      ])

    students = (studentsRes.data ?? []) as StudentLite[]
    subscriptions = (subscriptionsRes.data ?? []) as SubscriptionLite[]
    chartPayments = (chartPaymentsRes.data ?? []) as PaymentChartLite[]
    recentPayments = (recentPaymentsRes.data ?? []) as PaymentRecentLite[]
    mpStatus =
      (mpAccountRes.data?.status as "connected" | "disconnected" | "needs_reauth" | undefined) ??
      "disconnected"
  }

  const studentsById = new Map(students.map((s) => [s.id, s.full_name]))
  const activeStudents = students.filter((s) => s.status === "active").length
  const inactiveStudents = students.filter((s) => s.status === "inactive").length
  const activeSubscriptions = subscriptions.filter(
    (s) => s.status === "active"
  ).length
  const pendingSubscriptions = subscriptions.filter(
    (s) => s.status === "pending" || s.status === "paused"
  ).length

  const monthFormatter = new Intl.DateTimeFormat("es-AR", { month: "short" })
  const monthSeries: MonthRevenue[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    monthSeries.push({
      label: monthFormatter.format(d).replace(".", ""),
      amount: 0,
    })
  }

  for (const payment of chartPayments) {
    if (!payment.paid_at || !payment.amount) continue
    const paid = new Date(payment.paid_at)
    const monthIndex =
      (paid.getUTCFullYear() - startSixMonthsWindow.getUTCFullYear()) * 12 +
      (paid.getUTCMonth() - startSixMonthsWindow.getUTCMonth())
    if (monthIndex >= 0 && monthIndex < monthSeries.length) {
      monthSeries[monthIndex].amount += Number(payment.amount)
    }
  }

  const currentMonthRevenue = monthSeries[monthSeries.length - 1]?.amount ?? 0
  const maxRevenue = Math.max(1, ...monthSeries.map((m) => m.amount))
  const chartMax = Math.max(20_000, Math.ceil((maxRevenue * 1.02) / 20_000) * 20_000)
  const yAxisTicks = Array.from({ length: 5 }, (_, index) =>
    Math.round(chartMax - (chartMax / 4) * index)
  )
  const totalSixMonthsRevenue = monthSeries.reduce((acc, month) => acc + month.amount, 0)
  const bestMonth = monthSeries.reduce(
    (best, month) => (month.amount > best.amount ? month : best),
    monthSeries[0] ?? { label: "-", amount: 0 }
  )

  const subscriptionStatusCounts = {
    active: 0,
    pending: 0,
    paused: 0,
    cancelled: 0,
    expired: 0,
  }
  for (const sub of subscriptions) {
    if (sub.status in subscriptionStatusCounts) {
      subscriptionStatusCounts[sub.status as keyof typeof subscriptionStatusCounts] += 1
    }
  }

  const activeSubscriptionStudents = new Set(
    subscriptions
      .filter((s) => s.status === "active" && s.student_id)
      .map((s) => s.student_id as string)
  )
  const studentsWithoutActiveSubscription = students.filter(
    (s) => s.status === "active" && !activeSubscriptionStudents.has(s.id)
  ).length

  const today = new Date().toISOString().slice(0, 10)
  const plus7d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)
  const upcomingBillings = subscriptions.filter(
    (s) =>
      !!s.next_billing_date &&
      s.next_billing_date >= today &&
      s.next_billing_date <= plus7d &&
      (s.status === "active" || s.status === "pending")
  ).length

  const alerts = [
    mpStatus !== "connected"
      ? "Mercado Pago no esta conectado o requiere reconexion."
      : null,
    upcomingBillings > 0
      ? `Hay ${upcomingBillings} suscripciones con vencimiento en los proximos 7 dias.`
      : null,
    studentsWithoutActiveSubscription > 0
      ? `Hay ${studentsWithoutActiveSubscription} alumnos activos sin suscripcion activa.`
      : null,
  ].filter(Boolean) as string[]

  const statusBars = [
    { label: "Activas", key: "active" },
    { label: "Pendientes", key: "pending" },
    { label: "Pausadas", key: "paused" },
    { label: "Canceladas", key: "cancelled" },
    { label: "Expiradas", key: "expired" },
  ] as const
  const totalSubscriptions = subscriptions.length || 1

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Vista general de alumnos, cobros y suscripciones.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" variant="ghost">
            <Link href={demoMode ? "/dashboard" : "/dashboard?demo=1"}>
              {demoMode ? "Ver datos reales" : "Ver demo frontend"}
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            className="bg-orange-50 text-orange-700 hover:bg-orange-100"
          >
            <Link href="/suscripciones">Crear suscripcion</Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="bg-orange-500 text-white hover:bg-orange-600"
          >
            <Link href="/alumnos">
              <UserPlus />
              Nuevo Alumno
            </Link>
          </Button>
        </div>
      </div>

      {demoMode && (
        <div className="rounded-md border bg-orange-50 px-3 py-2 text-sm">
          Modo demo frontend activo (`/dashboard?demo=1`). No usa datos de base de datos.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-gradient-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-orange-600" />
            Alumnos activos
          </div>
          <p className="mt-2 text-2xl font-semibold">{activeStudents}</p>
          <p className="text-muted-foreground text-xs">
            {inactiveStudents} inactivos
          </p>
        </div>
        <div className="rounded-xl border bg-gradient-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <CreditCard className="h-4 w-4 text-orange-600" />
            Suscripciones activas
          </div>
          <p className="mt-2 text-2xl font-semibold">{activeSubscriptions}</p>
          <p className="text-muted-foreground text-xs">
            {pendingSubscriptions} pendientes/pausadas
          </p>
        </div>
        <div className="rounded-xl border bg-gradient-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-orange-600" />
            Ingresos del mes
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {formatCurrency(currentMonthRevenue)}
          </p>
          <p className="text-muted-foreground text-xs">Pagos confirmados</p>
        </div>
        <div className="rounded-xl border bg-gradient-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <CalendarClock className="h-4 w-4 text-orange-600" />
            Vencen en 7 dias
          </div>
          <p className="mt-2 text-2xl font-semibold">{upcomingBillings}</p>
          <p className="text-muted-foreground text-xs">Suscripciones activas/pending</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border p-4 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Ingresos ultimos 6 meses</h2>
              <p className="text-muted-foreground text-sm">
                Suma mensual de pagos cobrados.
              </p>
            </div>
            <div className="flex gap-2 text-xs">
              <div className="rounded-md border bg-orange-50 px-2 py-1">
                <span className="text-muted-foreground">Total 6M: </span>
                <span className="font-semibold text-orange-700">
                  {formatCurrency(totalSixMonthsRevenue)}
                </span>
              </div>
              <div className="rounded-md border bg-orange-50 px-2 py-1">
                <span className="text-muted-foreground">Pico: </span>
                <span className="font-semibold text-orange-700 uppercase">
                  {bestMonth.label} {formatCurrency(bestMonth.amount)}
                </span>
              </div>
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl rounded-xl border bg-gradient-to-b from-orange-50/50 to-background p-4">
            <div className="flex gap-3">
              <div className="text-muted-foreground relative h-60 w-16 shrink-0 text-[11px]">
                <div className="absolute inset-0 grid grid-rows-5">
                  {yAxisTicks.map((tick, index) => (
                    <div
                      key={tick}
                      className={`flex items-start justify-end ${
                        index === yAxisTicks.length - 1 ? "items-end" : ""
                      }`}
                    >
                      {formatCurrency(tick)}
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative flex-1">
                <div className="pointer-events-none absolute inset-0 grid grid-rows-5">
                  {yAxisTicks.map((tick) => (
                    <div key={`line-${tick}`} className="border-b border-dashed border-orange-200/70" />
                  ))}
                </div>
                <div className="relative grid h-60 grid-cols-6 items-end gap-2 border-l border-orange-200/80 pt-2 pl-2 sm:gap-4">
                  {monthSeries.map((month) => (
                    <div
                      key={month.label}
                      className="relative z-10 flex h-full flex-col items-center justify-end gap-2"
                    >
                      <div className="bg-muted/50 flex h-44 w-full items-end justify-center rounded-md border border-orange-100/70 px-1 pb-1">
                        <div
                          className={`w-full rounded-t-md bg-gradient-to-t from-orange-600 to-orange-400 ${
                            month.amount === bestMonth.amount && month.amount > 0
                              ? "ring-2 ring-orange-300/80"
                              : ""
                          }`}
                          style={{ height: `${Math.max((month.amount / chartMax) * 100, 4)}%` }}
                        >
                          <div
                            className={`-translate-y-full rounded-sm px-1 pb-1 text-center text-[11px] ${
                              month.amount === bestMonth.amount && month.amount > 0
                                ? "bg-orange-100 font-semibold text-orange-700"
                                : "text-muted-foreground"
                            }`}
                          >
                            {formatCurrency(month.amount)}
                          </div>
                        </div>
                      </div>
                      <div className="text-muted-foreground text-[11px] uppercase tracking-wide">
                        {month.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Estado suscripciones</h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Distribucion actual por estado.
          </p>
          <div className="space-y-3">
            {statusBars.map((item, index) => {
              const value = subscriptionStatusCounts[item.key]
              const percent = (value / totalSubscriptions) * 100
              const opacity = 0.35 + index * 0.13
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span>{item.label}</span>
                    <span className="text-muted-foreground">{value}</span>
                  </div>
                  <div className="bg-muted h-2 rounded-full">
                    <div
                      className="h-2 rounded-full bg-orange-500"
                      style={{ width: `${percent}%`, opacity }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border p-4 xl:col-span-2">
          <h2 className="text-base font-semibold">Actividad reciente de cobros</h2>
          <p className="text-muted-foreground mb-3 text-sm">
            Ultimos eventos registrados en pagos.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Alumno</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Monto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentPayments.length > 0 ? (
                recentPayments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell>{formatDate(payment.paid_at ?? payment.created_at)}</TableCell>
                    <TableCell>
                      {payment.student_id
                        ? studentsById.get(payment.student_id) ?? "Alumno"
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={payment.status === "approved" ? "outline" : "secondary"}
                        className={
                          payment.status === "approved"
                            ? "border-orange-300 bg-orange-50 text-orange-700"
                            : undefined
                        }
                      >
                        {payment.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(Number(payment.amount ?? 0))}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground text-center">
                    Todavia no hay pagos registrados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Alertas</h2>
          <p className="text-muted-foreground mb-3 text-sm">
            Situaciones a revisar en el dia.
          </p>
          <div className="space-y-2">
            {alerts.length > 0 ? (
              alerts.map((alert) => (
                <div key={alert} className="bg-muted/50 flex items-start gap-2 rounded-md p-3 text-sm">
                  <AlertTriangle className="text-amber-500 mt-0.5 h-4 w-4 shrink-0" />
                  <span>{alert}</span>
                </div>
              ))
            ) : (
              <div className="bg-muted/50 rounded-md p-3 text-sm">
                Todo en orden por ahora.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
