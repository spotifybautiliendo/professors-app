"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { createPreapproval, getPreapproval, validateMercadoPagoAccessToken } from "@/lib/mercadopago/client"
import { parseIsoToDate, mapPreapprovalStatusToSubscriptionStatus } from "@/lib/mercadopago/utils"
import type {
  CreateStudentSubscriptionInput,
  CreatePlanInput,
  MpAccountLite,
  Plan,
  StudentLiteForSubscription,
  StudentSubscription,
  SuscripcionesPageData,
  SaveMpCredentialsInput,
} from "@/lib/types/subscription"

function isMigrationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const maybeError = error as { code?: string; message?: string }
  const code = maybeError.code ?? ""
  const message = maybeError.message?.toLowerCase() ?? ""
  return (
    code === "42703" ||
    code === "23502" ||
    message.includes("column") ||
    message.includes("chk_subscriptions_plan_vs_adhoc")
  )
}

function migrationRequiredMessage() {
  return "Falta aplicar la migracion V3 de suscripciones. Ejecuta database-sql-v3-subscriptions-adhoc.sql."
}

function isEmailValid(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

async function ensureProfessorExists(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  email: string
) {
  const { data: professor } = await supabase
    .from("professors")
    .select("id")
    .eq("id", userId)
    .maybeSingle()

  if (professor) return

  const { error } = await supabase.from("professors").insert({
    id: userId,
    email,
  })

  if (error) {
    throw new Error(`No se pudo crear el perfil de profesor: ${error.message}`)
  }
}

async function getAuthenticatedUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || !user.email) {
    throw new Error("No autenticado")
  }

  return { supabase, user }
}

async function buildBackUrl(path: string): Promise<string> {
  const safePath = path.startsWith("/") ? path : `/${path}`

  const buildUrl = (base: string, pathname: string): string | null => {
    try {
      const url = new URL(pathname, base)
      return url.toString()
    } catch {
      return null
    }
  }

  const getFirstHeaderValue = (value: string | null): string | null => {
    if (!value) return null
    const first = value
      .split(",")
      .map((item) => item.trim())
      .find(Boolean)
    return first ?? null
  }

  const normalizeProto = (value: string | null): "http" | "https" => {
    const first = getFirstHeaderValue(value)?.toLowerCase()
    if (first === "http" || first === "https") return first
    return "https"
  }

  const normalizeHost = (value: string | null): string | null => {
    const first = getFirstHeaderValue(value)
    if (!first) return null
    const withoutProtocol = first.replace(/^https?:\/\//i, "")
    const host = withoutProtocol.split("/")[0]?.trim()
    if (!host || /\s/.test(host)) return null
    return host
  }

  const normalizeSiteUrl = (raw: string | undefined): string | null => {
    if (!raw) return null
    let value = raw.trim().replace(/^['"`]+|['"`]+$/g, "")
    if (!value) return null

    const duplicateKeyIndex = value.indexOf("NEXT_PUBLIC_SITE_URL=")
    if (duplicateKeyIndex > 0) {
      value = value.slice(0, duplicateKeyIndex).trim()
    }

    const secondProtocolIndex = value.slice(8).search(/https?:\/\//i)
    if (secondProtocolIndex >= 0) {
      value = value.slice(0, secondProtocolIndex + 8).trim()
    }

    const built = buildUrl(value, "/")
    return built
  }

  const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL)
  if (siteUrl) {
    const fromEnv = buildUrl(siteUrl, safePath)
    if (fromEnv) return fromEnv
  }

  const h = await headers()
  const host = normalizeHost(h.get("x-forwarded-host") || h.get("host"))
  const proto = normalizeProto(
    h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https")
  )

  if (host && !host.includes("localhost")) {
    const fromHeaders = buildUrl(`${proto}://${host}`, safePath)
    if (fromHeaders) return fromHeaders
  }

  throw new Error(
    "No se pudo construir un back_url valido para Mercado Pago. " +
      "Configura NEXT_PUBLIC_SITE_URL con una URL publica (ej: https://tu-dominio.com)."
  )
}

export async function getSubscriptionsPageData(): Promise<SuscripcionesPageData> {
  const { supabase, user } = await getAuthenticatedUser()

  const [studentsRes, subscriptionsRes, mpAccountRes, plansRes] = await Promise.all([
    supabase
      .from("students")
      .select("id, full_name, email, status")
      .eq("professor_id", user.id)
      .order("full_name", { ascending: true }),
    supabase
      .from("subscriptions")
      .select(
        `
        id,
        professor_id,
        student_id,
        status,
        mp_subscription_id,
        payer_email,
        billing_cycle,
        plan_snapshot_name,
        plan_snapshot_amount,
        plan_snapshot_currency,
        checkout_init_point,
        next_billing_date,
        current_period_end,
        created_at
      `
      )
      .eq("professor_id", user.id)
      .eq("scope", "professor_student")
      .order("created_at", { ascending: false }),
    supabase
      .from("mp_accounts")
      .select("id, status, mp_user_id, public_key, access_token, webhook_secret")
      .eq("professor_id", user.id)
      .maybeSingle(),
    supabase
      .from("plans")
      .select("id, name, amount, currency, billing_cycle, active")
      .eq("professor_id", user.id)
      .eq("scope", "professor_student")
      .order("created_at", { ascending: false }),
  ])

  if (studentsRes.error) {
    throw new Error(`Error al obtener alumnos: ${studentsRes.error.message}`)
  }
  if (subscriptionsRes.error) {
    if (isMigrationError(subscriptionsRes.error)) {
      throw new Error(migrationRequiredMessage())
    }
    throw new Error(`Error al obtener suscripciones: ${subscriptionsRes.error.message}`)
  }
  if (mpAccountRes.error) {
    throw new Error(`Error al obtener cuenta de Mercado Pago: ${mpAccountRes.error.message}`)
  }
  if (plansRes.error) {
    throw new Error(`Error al obtener planes: ${plansRes.error.message}`)
  }

  const students = (studentsRes.data ?? []) as StudentLiteForSubscription[]
  const studentsById = new Map(students.map((student) => [student.id, student.full_name]))

  const subscriptions = ((subscriptionsRes.data ?? []) as Array<
    Omit<StudentSubscription, "student_name">
  >).map((subscription) => ({
    ...subscription,
    plan_snapshot_amount:
      subscription.plan_snapshot_amount === null
        ? null
        : Number(subscription.plan_snapshot_amount),
    student_name: subscription.student_id ? studentsById.get(subscription.student_id) ?? null : null,
  }))

  const mpAccount = mpAccountRes.data
    ? ({
        id: mpAccountRes.data.id,
        status: mpAccountRes.data.status,
        mp_user_id: mpAccountRes.data.mp_user_id,
        public_key: mpAccountRes.data.public_key,
        has_access_token: Boolean(mpAccountRes.data.access_token),
        has_webhook_secret: Boolean(mpAccountRes.data.webhook_secret),
      } satisfies MpAccountLite)
    : null

  const plans = ((plansRes.data ?? []) as Array<Plan & { amount: number | string }>).map(
    (plan) => ({ ...plan, amount: Number(plan.amount) })
  )

  return {
    students,
    subscriptions,
    mpAccount,
    plans,
  }
}

export async function saveMpCredentials(input: SaveMpCredentialsInput) {
  const accessToken = input.accessToken.trim()
  const publicKey = input.publicKey?.trim() || null
  const webhookSecret = input.webhookSecret?.trim() || null

  if (!accessToken) {
    throw new Error("El Access Token de Mercado Pago es obligatorio")
  }

  const { supabase, user } = await getAuthenticatedUser()
  await ensureProfessorExists(supabase, user.id, user.email!)

  const validation = await validateMercadoPagoAccessToken(accessToken)

  const { error } = await supabase.from("mp_accounts").upsert(
    {
      professor_id: user.id,
      mp_user_id: validation.mpUserId,
      access_token: accessToken,
      public_key: publicKey,
      webhook_secret: webhookSecret,
      status: "connected",
      refresh_token: null,
      token_expires_at: null,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "professor_id",
    }
  )

  if (error) {
    throw new Error(`No se pudo guardar la cuenta de Mercado Pago: ${error.message}`)
  }

  revalidatePath("/suscripciones")
  revalidatePath("/dashboard")

  return {
    ok: true,
    message: "Cuenta de Mercado Pago conectada correctamente.",
    mpUserId: validation.mpUserId,
  }
}

export async function createPlan(input: CreatePlanInput) {
  const name = input.name.trim()
  const amount = Number(input.amount)
  const currency = (input.currency || "ARS").trim().toUpperCase()
  const billingCycle = input.billingCycle

  if (!name) {
    throw new Error("El nombre del plan es obligatorio")
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("El monto debe ser mayor a cero")
  }
  if (billingCycle !== "monthly" && billingCycle !== "annual") {
    throw new Error("Ciclo de cobro no valido")
  }

  const { supabase, user } = await getAuthenticatedUser()
  await ensureProfessorExists(supabase, user.id, user.email!)

  const { error } = await supabase.from("plans").insert({
    scope: "professor_student",
    professor_id: user.id,
    name,
    amount,
    currency,
    billing_cycle: billingCycle,
    active: true,
  })

  if (error) {
    throw new Error(`No se pudo crear el plan: ${error.message}`)
  }

  revalidatePath("/suscripciones")
  return { ok: true, message: "Plan creado correctamente." }
}

export async function togglePlanActive(planId: string) {
  if (!planId) {
    throw new Error("Plan no encontrado")
  }

  const { supabase, user } = await getAuthenticatedUser()

  const { data: plan, error: fetchError } = await supabase
    .from("plans")
    .select("id, active")
    .eq("id", planId)
    .eq("professor_id", user.id)
    .maybeSingle()

  if (fetchError || !plan) {
    throw new Error("Plan no encontrado")
  }

  const { error } = await supabase
    .from("plans")
    .update({ active: !plan.active, updated_at: new Date().toISOString() })
    .eq("id", plan.id)

  if (error) {
    throw new Error(`No se pudo actualizar el plan: ${error.message}`)
  }

  revalidatePath("/suscripciones")
  return { ok: true, active: !plan.active }
}

export async function createStudentSubscription(input: CreateStudentSubscriptionInput) {
  const studentId = input.studentId.trim()
  const payerEmail = input.payerEmail.trim().toLowerCase()
  const planId = input.planId.trim()

  if (!studentId) {
    throw new Error("Debes seleccionar un alumno")
  }
  if (!planId) {
    throw new Error("Debes seleccionar un plan")
  }
  if (!isEmailValid(payerEmail)) {
    throw new Error("El email del pagador no tiene un formato valido")
  }
  if (!input.confirmPayerEmail) {
    throw new Error("Debes confirmar que el email corresponde a la cuenta de Mercado Pago del alumno")
  }

  const { supabase, user } = await getAuthenticatedUser()

  const [mpAccountRes, studentRes, planRes] = await Promise.all([
    supabase
      .from("mp_accounts")
      .select("id, status, access_token")
      .eq("professor_id", user.id)
      .maybeSingle(),
    supabase
      .from("students")
      .select("id, full_name, email")
      .eq("id", studentId)
      .eq("professor_id", user.id)
      .maybeSingle(),
    supabase
      .from("plans")
      .select("id, name, amount, currency, billing_cycle, active")
      .eq("id", planId)
      .eq("professor_id", user.id)
      .maybeSingle(),
  ])

  if (mpAccountRes.error) {
    throw new Error(`Error al leer la cuenta de Mercado Pago: ${mpAccountRes.error.message}`)
  }
  const mpAccount = mpAccountRes.data
  if (!mpAccount || mpAccount.status !== "connected" || !mpAccount.access_token) {
    throw new Error("Debes conectar tu cuenta de Mercado Pago antes de crear suscripciones")
  }

  if (studentRes.error) {
    throw new Error(`No se pudo obtener el alumno: ${studentRes.error.message}`)
  }
  const student = studentRes.data
  if (!student) {
    throw new Error("Alumno no encontrado")
  }

  if (planRes.error) {
    throw new Error(`No se pudo obtener el plan: ${planRes.error.message}`)
  }
  const plan = planRes.data
  if (!plan) {
    throw new Error("Plan no encontrado")
  }
  if (!plan.active) {
    throw new Error("Este plan esta desactivado")
  }

  const amount = Number(plan.amount)
  const currency = plan.currency
  const billingCycle = plan.billing_cycle as "monthly" | "annual"
  const subscriptionReason = `${plan.name} - ${student.full_name}`

  const externalReferenceForMp = {
    p: user.id,
    s: student.id,
    src: "pa",
  }

  const externalReferencePayload = {
    scope: "professor_student",
    professor_id: user.id,
    student_id: student.id,
    payer_email: payerEmail,
    billing_cycle: billingCycle,
    plan_snapshot_name: subscriptionReason,
    plan_snapshot_amount: amount,
    plan_snapshot_currency: currency,
    source: "professors-app",
  }

  const backUrl = await buildBackUrl("/suscripciones")
  const preapproval = await createPreapproval(mpAccount.access_token, {
    reason: subscriptionReason,
    payerEmail,
    externalReference: JSON.stringify(externalReferenceForMp),
    amount,
    currency,
    frequency: billingCycle === "annual" ? 12 : 1,
    frequencyType: "months",
    backUrl,
  })

  const mpSubscriptionId = String(preapproval.id)
  const checkoutUrl = preapproval.init_point || null

  const { error: insertError } = await supabase.from("subscriptions").upsert(
    {
      scope: "professor_student",
      professor_id: user.id,
      student_id: student.id,
      plan_id: plan.id,
      mp_subscription_id: mpSubscriptionId,
      mp_account_id: mpAccount.id,
      status: mapPreapprovalStatusToSubscriptionStatus(preapproval.status),
      pricing_mode: "plan",
      plan_snapshot_name: subscriptionReason,
      plan_snapshot_amount: amount,
      plan_snapshot_currency: currency,
      billing_cycle: billingCycle,
      payer_email: payerEmail,
      checkout_init_point: checkoutUrl,
      next_billing_date: parseIsoToDate(preapproval.next_payment_date),
      external_reference: externalReferencePayload,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "mp_subscription_id",
    }
  )

  if (insertError) {
    if (isMigrationError(insertError)) {
      throw new Error(migrationRequiredMessage())
    }
    throw new Error(`No se pudo guardar la suscripcion: ${insertError.message}`)
  }

  revalidatePath("/suscripciones")
  revalidatePath("/dashboard")

  return {
    ok: true,
    checkoutUrl,
    message: "Suscripcion creada. Comparte el link de pago con el alumno.",
    mpSubscriptionId,
  }
}

export async function syncSubscriptionStatus(subscriptionId: string) {
  if (!subscriptionId) {
    throw new Error("Suscripcion no encontrada")
  }

  const { supabase, user } = await getAuthenticatedUser()

  const { data: sub, error: subError } = await supabase
    .from("subscriptions")
    .select("id, mp_subscription_id, mp_account_id, status")
    .eq("id", subscriptionId)
    .eq("professor_id", user.id)
    .maybeSingle()

  if (subError || !sub) {
    throw new Error("Suscripcion no encontrada")
  }

  if (!sub.mp_account_id) {
    throw new Error("Suscripcion sin cuenta de Mercado Pago vinculada")
  }

  const { data: mpAccount } = await supabase
    .from("mp_accounts")
    .select("access_token")
    .eq("id", sub.mp_account_id)
    .eq("professor_id", user.id)
    .maybeSingle()

  if (!mpAccount?.access_token) {
    throw new Error("No se pudo acceder a las credenciales de Mercado Pago")
  }

  const preapproval = await getPreapproval(mpAccount.access_token, sub.mp_subscription_id)
  const newStatus = mapPreapprovalStatusToSubscriptionStatus(preapproval.status)
  const nextBillingDate = parseIsoToDate(preapproval.next_payment_date)

  if (newStatus === sub.status) {
    return { ok: true, status: newStatus, message: `Estado ya actualizado: ${newStatus}` }
  }

  const { error: updateError } = await supabase
    .from("subscriptions")
    .update({
      status: newStatus,
      next_billing_date: nextBillingDate,
      updated_at: new Date().toISOString(),
    })
    .eq("id", sub.id)

  if (updateError) {
    throw new Error(`No se pudo actualizar: ${updateError.message}`)
  }

  revalidatePath("/suscripciones")
  revalidatePath("/dashboard")

  return { ok: true, status: newStatus, message: `Estado sincronizado: ${newStatus}` }
}
