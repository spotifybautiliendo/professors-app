import Link from "next/link"
import { redirect } from "next/navigation"
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  DollarSign,
  HeartPulse,
  Shield,
  UserPlus,
  Users,
  Zap,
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
  status: "active" | "inactive" | "paused"
}

type StudentProfileLiteDashboard = {
  student_id: string
  level: "A1" | "A2" | "A3" | "B" | "C" | null
  has_risk: boolean
  injury_active: boolean
  ergometry_date: string | null
  fp_completed: boolean
  parq_completed: boolean
  cc_completed: boolean
  dni: string | null
  birth_date: string | null
  emergency_contact_phone: string | null
}

type TrainingGroupLiteDashboard = {
  id: string
  name: string
  active: boolean
}

type StudentGroupMembershipLiteDashboard = {
  student_id: string
  group_id: string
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

type ErgometryStatus = "ok" | "soon" | "expired" | "missing"

type LevelKey = "A1" | "A2" | "A3" | "B" | "C"

const LEVELS: LevelKey[] = ["A1", "A2", "A3", "B", "C"]

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false

  const maybeError = error as { code?: string; message?: string }
  const code = maybeError.code ?? ""
  const message = maybeError.message?.toLowerCase() ?? ""

  return (
    code === "42P01" ||
    code === "PGRST205" ||
    message.includes("does not exist") ||
    message.includes("schema cache")
  )
}

function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

function computeErgometryStatus(
  dateValue: string | null,
  now: Date,
  validityMonths = 12,
  soonThresholdDays = 30
): ErgometryStatus {
  const baseDate = parseDateOnly(dateValue)
  if (!baseDate) return "missing"

  const expiresAt = new Date(baseDate)
  expiresAt.setUTCMonth(expiresAt.getUTCMonth() + validityMonths)

  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const soonLimit = new Date(today)
  soonLimit.setUTCDate(soonLimit.getUTCDate() + soonThresholdDays)

  if (expiresAt < today) return "expired"
  if (expiresAt <= soonLimit) return "soon"
  return "ok"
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
    { id: "s6", full_name: "Lucio Sosa", status: "paused" },
    { id: "s7", full_name: "Julieta Romero", status: "inactive" },
    { id: "s8", full_name: "Mateo Vega", status: "inactive" },
  ]

  const studentProfiles: StudentProfileLiteDashboard[] = [
    {
      student_id: "s1",
      level: "A2",
      has_risk: false,
      injury_active: false,
      ergometry_date: toISODate(-120),
      fp_completed: true,
      parq_completed: true,
      cc_completed: true,
      dni: "30111222",
      birth_date: "1990-02-15",
      emergency_contact_phone: "3515000001",
    },
    {
      student_id: "s2",
      level: "B",
      has_risk: true,
      injury_active: false,
      ergometry_date: toISODate(-390),
      fp_completed: true,
      parq_completed: false,
      cc_completed: true,
      dni: "29999111",
      birth_date: "1989-07-20",
      emergency_contact_phone: "3515000002",
    },
    {
      student_id: "s3",
      level: "C",
      has_risk: true,
      injury_active: true,
      ergometry_date: toISODate(-350),
      fp_completed: true,
      parq_completed: true,
      cc_completed: false,
      dni: null,
      birth_date: "1997-08-01",
      emergency_contact_phone: "3515000003",
    },
    {
      student_id: "s4",
      level: null,
      has_risk: false,
      injury_active: false,
      ergometry_date: null,
      fp_completed: false,
      parq_completed: false,
      cc_completed: false,
      dni: null,
      birth_date: null,
      emergency_contact_phone: null,
    },
    {
      student_id: "s5",
      level: "A3",
      has_risk: false,
      injury_active: false,
      ergometry_date: toISODate(-200),
      fp_completed: true,
      parq_completed: true,
      cc_completed: true,
      dni: "33444555",
      birth_date: "1998-11-09",
      emergency_contact_phone: "3515000005",
    },
  ]

  const groups: TrainingGroupLiteDashboard[] = [
    { id: "g1", name: "Kempes tarde", active: true },
    { id: "g2", name: "Kempes manana", active: true },
    { id: "g3", name: "La calera", active: true },
  ]

  const memberships: StudentGroupMembershipLiteDashboard[] = [
    { student_id: "s1", group_id: "g1" },
    { student_id: "s2", group_id: "g1" },
    { student_id: "s3", group_id: "g2" },
    { student_id: "s4", group_id: "g2" },
    { student_id: "s5", group_id: "g3" },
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
    studentProfiles,
    groups,
    memberships,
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

function formatPercent(value: number) {
  return `${Math.round(value)}%`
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
  let studentProfiles: StudentProfileLiteDashboard[] = []
  let groups: TrainingGroupLiteDashboard[] = []
  let memberships: StudentGroupMembershipLiteDashboard[] = []
  let subscriptions: SubscriptionLite[] = []
  let chartPayments: PaymentChartLite[] = []
  let recentPayments: PaymentRecentLite[] = []
  let mpStatus: "connected" | "disconnected" | "needs_reauth" = "disconnected"

  if (demoMode) {
    const mock = getMockDashboardData(now)
    students = mock.students
    studentProfiles = mock.studentProfiles
    groups = mock.groups
    memberships = mock.memberships
    subscriptions = mock.subscriptions
    chartPayments = mock.chartPayments
    recentPayments = mock.recentPayments
    mpStatus = mock.mpStatus
  } else {
    const [
      studentsRes,
      profilesRes,
      groupsRes,
      membershipsRes,
      subscriptionsRes,
      mpAccountRes,
      chartPaymentsRes,
      recentPaymentsRes,
    ] =
      await Promise.all([
        supabase
          .from("students")
          .select("id, full_name, status")
          .eq("professor_id", user.id),
        supabase
          .from("student_profiles")
          .select(
            "student_id, level, has_risk, injury_active, ergometry_date, fp_completed, parq_completed, cc_completed, dni, birth_date, emergency_contact_phone"
          )
          .eq("professor_id", user.id),
        supabase
          .from("training_groups")
          .select("id, name, active")
          .eq("professor_id", user.id)
          .eq("active", true)
          .order("name", { ascending: true }),
        supabase
          .from("student_group_memberships")
          .select("student_id, group_id")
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

    if (studentsRes.error) {
      throw new Error(`Error cargando alumnos: ${studentsRes.error.message}`)
    }
    if (subscriptionsRes.error) {
      throw new Error(`Error cargando suscripciones: ${subscriptionsRes.error.message}`)
    }
    if (chartPaymentsRes.error) {
      throw new Error(`Error cargando pagos historicos: ${chartPaymentsRes.error.message}`)
    }
    if (recentPaymentsRes.error) {
      throw new Error(`Error cargando actividad reciente: ${recentPaymentsRes.error.message}`)
    }

    if (profilesRes.error && !isMissingTableError(profilesRes.error)) {
      throw new Error(`Error cargando perfiles de alumnos: ${profilesRes.error.message}`)
    }
    if (groupsRes.error && !isMissingTableError(groupsRes.error)) {
      throw new Error(`Error cargando grupos: ${groupsRes.error.message}`)
    }
    if (membershipsRes.error && !isMissingTableError(membershipsRes.error)) {
      throw new Error(`Error cargando miembros de grupos: ${membershipsRes.error.message}`)
    }

    students = (studentsRes.data ?? []) as StudentLite[]
    studentProfiles = (profilesRes.data ?? []) as StudentProfileLiteDashboard[]
    groups = (groupsRes.data ?? []) as TrainingGroupLiteDashboard[]
    memberships = (membershipsRes.data ?? []) as StudentGroupMembershipLiteDashboard[]
    subscriptions = (subscriptionsRes.data ?? []) as SubscriptionLite[]
    chartPayments = (chartPaymentsRes.data ?? []) as PaymentChartLite[]
    recentPayments = (recentPaymentsRes.data ?? []) as PaymentRecentLite[]
    mpStatus =
      (mpAccountRes.data?.status as "connected" | "disconnected" | "needs_reauth" | undefined) ??
      "disconnected"
  }

  const studentsById = new Map(students.map((student) => [student.id, student.full_name]))
  const profilesByStudentId = new Map(studentProfiles.map((profile) => [profile.student_id, profile]))
  const activeStudentsList = students.filter((student) => student.status === "active")
  const activeStudentIds = new Set(activeStudentsList.map((student) => student.id))

  const activeProfiles = activeStudentsList
    .map((student) => profilesByStudentId.get(student.id) ?? null)
    .filter((profile): profile is StudentProfileLiteDashboard => Boolean(profile))

  const activeStudents = activeStudentsList.length
  const inactiveStudents = students.filter((student) => student.status === "inactive").length
  const pausedStudents = students.filter((student) => student.status === "paused").length
  const activeSubscriptions = subscriptions.filter((subscription) => subscription.status === "active").length
  const pendingSubscriptions = subscriptions.filter(
    (subscription) => subscription.status === "pending" || subscription.status === "paused"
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
  for (const subscription of subscriptions) {
    if (subscription.status in subscriptionStatusCounts) {
      subscriptionStatusCounts[subscription.status as keyof typeof subscriptionStatusCounts] += 1
    }
  }

  const activeSubscriptionStudents = new Set(
    subscriptions
      .filter((subscription) => subscription.status === "active" && subscription.student_id)
      .map((subscription) => subscription.student_id as string)
  )
  const studentsWithoutActiveSubscription = activeStudentsList.filter(
    (student) => !activeSubscriptionStudents.has(student.id)
  ).length

  const today = new Date().toISOString().slice(0, 10)
  const plus7d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10)
  const upcomingBillings = subscriptions.filter(
    (subscription) =>
      !!subscription.next_billing_date &&
      subscription.next_billing_date >= today &&
      subscription.next_billing_date <= plus7d &&
      (subscription.status === "active" || subscription.status === "pending")
  ).length

  const ergometryCounts = {
    ok: 0,
    soon: 0,
    expired: 0,
    missing: 0,
  }

  const evaluationCounts = {
    fp: 0,
    parq: 0,
    cc: 0,
  }

  let riskStudents = 0
  let injuryActiveStudents = 0
  let incompleteProfileStudents = 0

  const levelCounts: Record<LevelKey, number> = {
    A1: 0,
    A2: 0,
    A3: 0,
    B: 0,
    C: 0,
  }
  let withoutLevel = 0

  const riskByLevel = LEVELS.map((level) => ({
    level,
    total: 0,
    risk: 0,
    injury: 0,
  }))

  for (const student of activeStudentsList) {
    const profile = profilesByStudentId.get(student.id)

    if (!profile) {
      ergometryCounts.missing += 1
      incompleteProfileStudents += 1
      withoutLevel += 1
      continue
    }

    const ergoStatus = computeErgometryStatus(profile.ergometry_date, now)
    ergometryCounts[ergoStatus] += 1

    if (profile.has_risk) riskStudents += 1
    if (profile.injury_active) injuryActiveStudents += 1
    if (profile.fp_completed) evaluationCounts.fp += 1
    if (profile.parq_completed) evaluationCounts.parq += 1
    if (profile.cc_completed) evaluationCounts.cc += 1

    const hasIncompleteFields =
      !profile.dni ||
      !profile.birth_date ||
      !profile.emergency_contact_phone ||
      !profile.ergometry_date ||
      !profile.level

    if (hasIncompleteFields) {
      incompleteProfileStudents += 1
    }

    if (profile.level) {
      levelCounts[profile.level] += 1
      const levelEntry = riskByLevel.find((item) => item.level === profile.level)
      if (levelEntry) {
        levelEntry.total += 1
        if (profile.has_risk) levelEntry.risk += 1
        if (profile.injury_active) levelEntry.injury += 1
      }
    } else {
      withoutLevel += 1
    }
  }

  const activeProfileCount = activeProfiles.length
  const evalFpPct = activeProfileCount > 0 ? (evaluationCounts.fp / activeProfileCount) * 100 : 0
  const evalParqPct = activeProfileCount > 0 ? (evaluationCounts.parq / activeProfileCount) * 100 : 0
  const evalCcPct = activeProfileCount > 0 ? (evaluationCounts.cc / activeProfileCount) * 100 : 0

  const groupIds = new Set(groups.map((group) => group.id))
  const groupCountsMap = new Map(groups.map((group) => [group.id, 0]))

  for (const membership of memberships) {
    if (!activeStudentIds.has(membership.student_id)) continue
    if (!groupIds.has(membership.group_id)) continue
    groupCountsMap.set(membership.group_id, (groupCountsMap.get(membership.group_id) ?? 0) + 1)
  }

  const groupsWithCounts = groups
    .map((group) => {
      const count = groupCountsMap.get(group.id) ?? 0
      const pct = activeStudents > 0 ? (count / activeStudents) * 100 : 0
      return { ...group, count, pct }
    })
    .sort((a, b) => b.count - a.count)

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
    riskStudents > 0
      ? `Hay ${riskStudents} alumnos activos con factor de riesgo reportado.`
      : null,
    injuryActiveStudents > 0
      ? `Hay ${injuryActiveStudents} alumnos con lesion activa.`
      : null,
    incompleteProfileStudents > 0
      ? `Hay ${incompleteProfileStudents} fichas de alumno incompletas para revisar.`
      : null,
    ergometryCounts.expired > 0
      ? `Hay ${ergometryCounts.expired} ergometrias vencidas.`
      : null,
    ergometryCounts.soon > 0
      ? `Hay ${ergometryCounts.soon} ergometrias por vencer en 30 dias.`
      : null,
    ergometryCounts.missing > 0
      ? `Hay ${ergometryCounts.missing} alumnos sin fecha de ergometria cargada.`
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
            Vista general de alumnos, grupos, salud y suscripciones.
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
        <div className="rounded-xl border bg-linear-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-orange-600" />
            Alumnos activos
          </div>
          <p className="mt-2 text-2xl font-semibold">{activeStudents}</p>
          <p className="text-muted-foreground text-xs">
            {inactiveStudents} inactivos · {pausedStudents} pausados
          </p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <CreditCard className="h-4 w-4 text-orange-600" />
            Suscripciones activas
          </div>
          <p className="mt-2 text-2xl font-semibold">{activeSubscriptions}</p>
          <p className="text-muted-foreground text-xs">
            {pendingSubscriptions} pendientes/pausadas
          </p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-orange-600" />
            Ingresos del mes
          </div>
          <p className="mt-2 text-2xl font-semibold">
            {formatCurrency(currentMonthRevenue)}
          </p>
          <p className="text-muted-foreground text-xs">Pagos confirmados</p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/80 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <CalendarClock className="h-4 w-4 text-orange-600" />
            Vencen en 7 dias
          </div>
          <p className="mt-2 text-2xl font-semibold">{upcomingBillings}</p>
          <p className="text-muted-foreground text-xs">Suscripciones activas/pending</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-linear-to-br from-orange-50/70 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Con riesgo
          </div>
          <p className="mt-2 text-2xl font-semibold">{riskStudents}</p>
          <p className="text-muted-foreground text-xs">
            {activeStudents > 0 ? formatPercent((riskStudents / activeStudents) * 100) : "0%"} de activos
          </p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/70 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <HeartPulse className="h-4 w-4 text-emerald-600" />
            Ergometria vigente
          </div>
          <p className="mt-2 text-2xl font-semibold">{ergometryCounts.ok}</p>
          <p className="text-muted-foreground text-xs">
            {ergometryCounts.soon} por vencer · {ergometryCounts.expired} vencidas
          </p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/70 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <Zap className="h-4 w-4 text-red-600" />
            Lesiones activas
          </div>
          <p className="mt-2 text-2xl font-semibold">{injuryActiveStudents}</p>
          <p className="text-muted-foreground text-xs">Alumnos con bandera de lesion activa</p>
        </div>
        <div className="rounded-xl border bg-linear-to-br from-orange-50/70 to-background p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-sm">
            <Shield className="h-4 w-4 text-rose-600" />
            Fichas incompletas
          </div>
          <p className="mt-2 text-2xl font-semibold">{incompleteProfileStudents}</p>
          <p className="text-muted-foreground text-xs">
            DNI, nivel, fecha nac, contacto o ergometria faltante
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Alumnos por nivel</h2>
          <p className="text-muted-foreground mb-3 text-sm">Distribucion de exigencia en alumnos activos.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {LEVELS.map((level) => (
              <div key={level} className="rounded-lg border bg-muted/40 px-3 py-2">
                <p className="text-xs text-muted-foreground">Nivel {level}</p>
                <p className="text-lg font-semibold">{levelCounts[level]}</p>
              </div>
            ))}
            <div className="rounded-lg border bg-muted/40 px-3 py-2">
              <p className="text-xs text-muted-foreground">Sin nivel</p>
              <p className="text-lg font-semibold">{withoutLevel}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Alumnos por grupo</h2>
          <p className="text-muted-foreground mb-3 text-sm">Participacion de alumnos activos por grupo.</p>
          <div className="space-y-3">
            {groupsWithCounts.length > 0 ? (
              groupsWithCounts.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="truncate">{group.name}</span>
                    <span className="text-muted-foreground">{group.count}</span>
                  </div>
                  <div className="bg-muted h-2 rounded-full">
                    <div className="h-2 rounded-full bg-orange-500" style={{ width: `${group.pct}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted-foreground text-sm">No hay grupos activos creados.</p>
            )}
          </div>
          <div className="mt-3">
            <Button asChild size="sm" variant="ghost" className="px-0 text-orange-700 hover:text-orange-800">
              <Link href="/grupos">Gestionar grupos</Link>
            </Button>
          </div>
        </div>

        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Estado evaluaciones</h2>
          <p className="text-muted-foreground mb-3 text-sm">Completitud en alumnos activos con perfil.</p>
          <div className="space-y-3">
            {[
              { label: "FP completo", value: evaluationCounts.fp, pct: evalFpPct },
              { label: "PAR-Q completo", value: evaluationCounts.parq, pct: evalParqPct },
              { label: "CC completo", value: evaluationCounts.cc, pct: evalCcPct },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{item.label}</span>
                  <span className="text-muted-foreground">
                    {item.value}/{activeProfileCount}
                  </span>
                </div>
                <div className="bg-muted h-2 rounded-full">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="rounded-md border bg-muted/40 px-2 py-1 text-xs">
                <span className="text-muted-foreground">Ergo vigente</span>
                <p className="font-semibold">{ergometryCounts.ok}</p>
              </div>
              <div className="rounded-md border bg-muted/40 px-2 py-1 text-xs">
                <span className="text-muted-foreground">Ergo por vencer</span>
                <p className="font-semibold">{ergometryCounts.soon}</p>
              </div>
              <div className="rounded-md border bg-muted/40 px-2 py-1 text-xs">
                <span className="text-muted-foreground">Ergo vencida</span>
                <p className="font-semibold">{ergometryCounts.expired}</p>
              </div>
              <div className="rounded-md border bg-muted/40 px-2 py-1 text-xs">
                <span className="text-muted-foreground">Sin dato</span>
                <p className="font-semibold">{ergometryCounts.missing}</p>
              </div>
            </div>
          </div>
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
          <div className="mx-auto w-full max-w-3xl rounded-xl border bg-linear-to-b from-orange-50/50 to-background p-4">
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
                          className={`w-full rounded-t-md bg-linear-to-t from-orange-600 to-orange-400 ${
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

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border p-4">
          <h2 className="text-base font-semibold">Riesgo y lesiones por nivel</h2>
          <p className="text-muted-foreground mb-3 text-sm">
            Porcentaje de alumnos con riesgo y lesion activa dentro de cada nivel.
          </p>
          <div className="space-y-3">
            {riskByLevel.map((item) => {
              const riskPct = item.total > 0 ? (item.risk / item.total) * 100 : 0
              const injuryPct = item.total > 0 ? (item.injury / item.total) * 100 : 0
              return (
                <div key={item.level} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span>Nivel {item.level}</span>
                    <span className="text-muted-foreground">{item.total} alumnos</span>
                  </div>
                  <div className="bg-muted h-2 rounded-full">
                    <div className="h-2 rounded-full bg-amber-500" style={{ width: `${riskPct}%` }} />
                  </div>
                  <div className="bg-muted h-2 rounded-full">
                    <div className="h-2 rounded-full bg-red-500" style={{ width: `${injuryPct}%` }} />
                  </div>
                  <div className="text-muted-foreground flex justify-between text-xs">
                    <span>Riesgo {formatPercent(riskPct)}</span>
                    <span>Lesion {formatPercent(injuryPct)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-xl border p-4">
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
      </div>

      <div className="rounded-xl border p-4">
        <h2 className="text-base font-semibold">Alertas</h2>
        <p className="text-muted-foreground mb-3 text-sm">
          Situaciones a revisar en el dia.
        </p>
        <div className="grid gap-2 md:grid-cols-2">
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
  )
}
