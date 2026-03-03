import { NextRequest, NextResponse } from "next/server"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { getPreapproval } from "@/lib/mercadopago/client"
import {
  parseIsoToDate,
  mapPreapprovalStatusToSubscriptionStatus,
  parseExternalReference,
  verifyWebhookSignature,
} from "@/lib/mercadopago/utils"

export const runtime = "nodejs"

type WebhookBody = {
  action?: string
  type?: string
  data?: {
    id?: string | number
  }
}

function createServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    return null
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as WebhookBody
    const preapprovalId = body.data?.id ? String(body.data.id) : null

    if (!preapprovalId) {
      return NextResponse.json({ message: "Webhook sin data.id" }, { status: 200 })
    }

    if (body.type !== "subscription_preapproval") {
      return NextResponse.json({ message: "Evento ignorado" }, { status: 200 })
    }

    const supabase = createServiceClient()
    if (!supabase) {
      console.error("[MP webhook] SUPABASE_SERVICE_ROLE_KEY no configurada")
      return NextResponse.json(
        { message: "Falta configurar SUPABASE_SERVICE_ROLE_KEY para webhook" },
        { status: 500 }
      )
    }

    // --- Busqueda optimizada de la cuenta MP ---

    type MatchedAccount = {
      id: string
      professor_id: string
      access_token: string | null
      webhook_secret: string | null
    }

    // Paso 1: Si ya existe la suscripcion, obtener mp_account_id directo
    const { data: existingSub } = await supabase
      .from("subscriptions")
      .select("id, mp_account_id")
      .eq("mp_subscription_id", preapprovalId)
      .maybeSingle()

    let matchedPreapproval: Awaited<ReturnType<typeof getPreapproval>> | null = null
    let matchedAccount: MatchedAccount | null = null

    if (existingSub?.mp_account_id) {
      const { data: account } = await supabase
        .from("mp_accounts")
        .select("id, professor_id, access_token, webhook_secret")
        .eq("id", existingSub.mp_account_id)
        .eq("status", "connected")
        .maybeSingle()

      if (account?.access_token) {
        try {
          matchedPreapproval = await getPreapproval(account.access_token, preapprovalId)
          matchedAccount = account as MatchedAccount
        } catch {
          console.warn("[MP webhook] Cuenta vinculada no pudo acceder al preapproval, buscando alternativas")
        }
      }
    }

    // Paso 2: Fallback — iterar cuentas conectadas
    if (!matchedPreapproval) {
      const { data: mpAccounts, error: accountsError } = await supabase
        .from("mp_accounts")
        .select("id, professor_id, access_token, webhook_secret")
        .eq("status", "connected")
        .not("access_token", "is", null)

      if (accountsError) {
        console.error("[MP webhook] Error consultando mp_accounts:", accountsError)
        return NextResponse.json({ message: "Error consultando cuentas MP" }, { status: 500 })
      }

      if (!mpAccounts || mpAccounts.length === 0) {
        return NextResponse.json({ message: "Sin cuentas MP conectadas" }, { status: 200 })
      }

      for (const account of mpAccounts) {
        if (!account.access_token) continue
        try {
          matchedPreapproval = await getPreapproval(account.access_token, preapprovalId)
          matchedAccount = account as MatchedAccount
          break
        } catch {
          continue
        }
      }
    }

    if (!matchedPreapproval || !matchedAccount) {
      return NextResponse.json(
        { message: "Preapproval no accesible con cuentas registradas" },
        { status: 200 }
      )
    }

    // --- Verificar firma usando el webhook_secret de la cuenta identificada ---
    const accountSecret = matchedAccount.webhook_secret || undefined
    const queryDataId = request.nextUrl.searchParams.get("data.id")

    const signatureValid = verifyWebhookSignature({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      dataId: queryDataId,
      secret: accountSecret,
    })

    if (!signatureValid) {
      console.warn(`[MP webhook] Firma invalida para cuenta ${matchedAccount.id}`)
      return NextResponse.json({ message: "Firma invalida" }, { status: 401 })
    }

    // --- Extraer datos del preapproval ---

    const externalReference = parseExternalReference(matchedPreapproval.external_reference)
    const status = mapPreapprovalStatusToSubscriptionStatus(matchedPreapproval.status)
    const nextBillingDate = parseIsoToDate(matchedPreapproval.next_payment_date)
    const endDate = matchedPreapproval.auto_recurring?.end_date ?? null

    // Soporta formato compacto (p/s) y formato legacy (professor_id/student_id)
    const externalProfessorId =
      typeof externalReference?.professor_id === "string"
        ? externalReference.professor_id
        : typeof externalReference?.p === "string"
          ? externalReference.p
          : null
    const externalStudentId =
      typeof externalReference?.student_id === "string"
        ? externalReference.student_id
        : typeof externalReference?.s === "string"
          ? externalReference.s
          : null
    const payerEmail =
      matchedPreapproval.payer_email ||
      (typeof externalReference?.payer_email === "string" ? externalReference.payer_email : null)
    const planSnapshotName =
      typeof externalReference?.plan_snapshot_name === "string"
        ? externalReference.plan_snapshot_name
        : null
    const planSnapshotAmount =
      typeof externalReference?.plan_snapshot_amount === "number"
        ? externalReference.plan_snapshot_amount
        : typeof matchedPreapproval.auto_recurring?.transaction_amount === "number"
          ? matchedPreapproval.auto_recurring.transaction_amount
          : null
    const planSnapshotCurrency =
      typeof externalReference?.plan_snapshot_currency === "string"
        ? externalReference.plan_snapshot_currency
        : matchedPreapproval.auto_recurring?.currency_id || "ARS"
    const billingCycle =
      typeof externalReference?.billing_cycle === "string" &&
      ["monthly", "annual"].includes(externalReference.billing_cycle)
        ? (externalReference.billing_cycle as "monthly" | "annual")
        : "monthly"

    // --- Upsert de la suscripcion ---

    if (existingSub) {
      const { error: updateError } = await supabase
        .from("subscriptions")
        .update({
          status,
          next_billing_date: nextBillingDate,
          current_period_end: endDate,
          payer_email: payerEmail ?? undefined,
          checkout_init_point: matchedPreapproval.init_point ?? undefined,
          external_reference: externalReference,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSub.id)

      if (updateError) {
        console.error("[MP webhook] Error actualizando suscripcion:", updateError)
        return NextResponse.json({ message: "Error actualizando suscripcion" }, { status: 500 })
      }
    } else {
      const professorId = externalProfessorId || matchedAccount.professor_id

      if (!payerEmail) {
        console.warn(
          `[MP webhook] Preapproval ${preapprovalId} sin payer_email, no se puede crear suscripcion`
        )
        return NextResponse.json(
          { message: "Preapproval sin payer_email, no se crea suscripcion" },
          { status: 200 }
        )
      }

      const { error: insertError } = await supabase.from("subscriptions").insert({
        scope: "professor_student",
        professor_id: professorId,
        student_id: externalStudentId,
        plan_id: null,
        mp_subscription_id: String(matchedPreapproval.id),
        mp_account_id: matchedAccount.id,
        status,
        current_period_end: endDate,
        next_billing_date: nextBillingDate,
        pricing_mode: "adhoc",
        plan_snapshot_name: planSnapshotName,
        plan_snapshot_amount: planSnapshotAmount,
        plan_snapshot_currency: planSnapshotCurrency,
        billing_cycle: billingCycle,
        payer_email: payerEmail,
        checkout_init_point: matchedPreapproval.init_point ?? null,
        external_reference: externalReference,
      })

      if (insertError) {
        console.error("[MP webhook] Error creando suscripcion desde webhook:", insertError)
        return NextResponse.json({ message: "Error creando suscripcion" }, { status: 500 })
      }
    }

    return NextResponse.json({ message: "Webhook procesado" }, { status: 200 })
  } catch (error) {
    console.error("[MP webhook] Error procesando webhook:", error)
    return NextResponse.json(
      {
        message: "Error interno procesando webhook",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
