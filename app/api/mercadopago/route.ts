import { NextRequest, NextResponse } from "next/server"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { getPreapproval } from "@/lib/mercadopago/client"
import {
  parseIsoToDate,
  mapPreapprovalStatusToSubscriptionStatus,
  parseExternalReference,
  verifyWebhookSignature,
} from "@/lib/mercadopago/utils"

export const runtime = "nodejs"

export async function GET() {
  return NextResponse.json({ message: "Webhook endpoint activo" }, { status: 200 })
}

type WebhookBody = {
  action?: string
  type?: string
  entity?: string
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

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

async function findPreapprovalAndAccount(
  supabase: ReturnType<typeof createServiceClient> & object,
  preapprovalId: string
) {
  let matchedPreapproval: Awaited<ReturnType<typeof getPreapproval>> | null = null
  let matchedAccount: {
    id: string
    professor_id: string
    access_token: string | null
    webhook_secret: string | null
  } | null = null

  const { data: existingSub } = await supabase
    .from("subscriptions")
    .select("id, mp_account_id")
    .eq("mp_subscription_id", preapprovalId)
    .maybeSingle()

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
        matchedAccount = account
      } catch {
        console.warn("[MP webhook] Cuenta vinculada no pudo acceder al preapproval, buscando alternativas")
      }
    }
  }

  if (!matchedPreapproval) {
    const { data: mpAccounts, error: accountsError } = await supabase
      .from("mp_accounts")
      .select("id, professor_id, access_token, webhook_secret")
      .eq("status", "connected")
      .not("access_token", "is", null)

    if (accountsError) {
      console.error("[MP webhook] Error consultando mp_accounts:", accountsError)
      return { matchedPreapproval: null, matchedAccount: null, existingSub }
    }

    for (const account of mpAccounts ?? []) {
      if (!account.access_token) continue
      try {
        matchedPreapproval = await getPreapproval(account.access_token, preapprovalId)
        matchedAccount = account
        break
      } catch {
        continue
      }
    }
  }

  return { matchedPreapproval, matchedAccount, existingSub }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as WebhookBody
    const preapprovalId = body.data?.id ? String(body.data.id) : null

    console.log(
      `[MP webhook] Action: ${body.action}, Type: ${body.type}, Entity: ${body.entity ?? "N/A"}`
    )

    if (!preapprovalId) {
      return NextResponse.json({ message: "Webhook sin data.id" }, { status: 200 })
    }

    if (body.type !== "subscription_preapproval") {
      return NextResponse.json({ message: "Evento ignorado" }, { status: 200 })
    }

    if (body.entity && body.entity !== "preapproval") {
      return NextResponse.json({ message: "Entidad ignorada" }, { status: 200 })
    }

    const supabase = createServiceClient()
    if (!supabase) {
      console.error("[MP webhook] SUPABASE_SERVICE_ROLE_KEY no configurada")
      return NextResponse.json(
        { message: "Falta configurar SUPABASE_SERVICE_ROLE_KEY para webhook" },
        { status: 200 }
      )
    }

    // --- CASO 1: Suscripcion creada ---
    if (body.action === "created") {
      console.log("[MP webhook] CASO 1: Suscripcion creada, verificando registro")

      const { existingSub } = await (async () => {
        const { data } = await supabase
          .from("subscriptions")
          .select("id")
          .eq("mp_subscription_id", preapprovalId)
          .maybeSingle()
        return { existingSub: data }
      })()

      if (existingSub) {
        console.log("[MP webhook] Suscripcion ya existe en DB, ignorando created")
        return NextResponse.json({ message: "Suscripcion ya existe" }, { status: 200 })
      }

      const { matchedPreapproval, matchedAccount } = await findPreapprovalAndAccount(
        supabase,
        preapprovalId
      )

      if (!matchedPreapproval || !matchedAccount) {
        console.warn("[MP webhook] created: preapproval no accesible")
        return NextResponse.json(
          { message: "Preapproval no accesible con cuentas registradas" },
          { status: 200 }
        )
      }

      const externalReference = parseExternalReference(matchedPreapproval.external_reference)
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

      if (!payerEmail) {
        console.warn(`[MP webhook] Preapproval ${preapprovalId} sin payer_email`)
        return NextResponse.json({ message: "Sin payer_email" }, { status: 200 })
      }

      const professorId = externalProfessorId || matchedAccount.professor_id

      const { error: insertError } = await supabase.from("subscriptions").insert({
        scope: "professor_student",
        professor_id: professorId,
        student_id: externalStudentId,
        plan_id: null,
        mp_subscription_id: String(matchedPreapproval.id),
        mp_account_id: matchedAccount.id,
        status: "pending",
        current_period_end: null,
        next_billing_date: parseIsoToDate(matchedPreapproval.next_payment_date),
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
        console.error("[MP webhook] Error creando suscripcion:", insertError)
      } else {
        console.log("[MP webhook] Suscripcion creada con status=pending")
      }

      return NextResponse.json({ message: "Webhook created procesado" }, { status: 200 })
    }

    // --- CASO 2: Suscripcion actualizada ---
    if (body.action === "updated") {
      console.log("[MP webhook] CASO 2: Suscripcion actualizada, consultando MP")

      const { matchedPreapproval, matchedAccount, existingSub } =
        await findPreapprovalAndAccount(supabase, preapprovalId)

      if (!matchedPreapproval || !matchedAccount) {
        console.warn("[MP webhook] updated: preapproval no accesible")
        return NextResponse.json(
          { message: "Preapproval no accesible con cuentas registradas" },
          { status: 200 }
        )
      }

      // Verificar firma HMAC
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
        return NextResponse.json({ message: "Firma invalida" }, { status: 200 })
      }

      const status = mapPreapprovalStatusToSubscriptionStatus(matchedPreapproval.status)
      const nextBillingDate = parseIsoToDate(matchedPreapproval.next_payment_date)
      const endDate = matchedPreapproval.auto_recurring?.end_date ?? null
      const payerEmail =
        matchedPreapproval.payer_email ||
        (typeof parseExternalReference(matchedPreapproval.external_reference)?.payer_email === "string"
          ? (parseExternalReference(matchedPreapproval.external_reference)!.payer_email as string)
          : null)

      console.log(`[MP webhook] Preapproval status: ${matchedPreapproval.status} -> DB status: ${status}`)

      if (existingSub) {
        const { error: updateError } = await supabase
          .from("subscriptions")
          .update({
            status,
            next_billing_date: nextBillingDate,
            current_period_end: endDate,
            payer_email: payerEmail ?? undefined,
            checkout_init_point: matchedPreapproval.init_point ?? undefined,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingSub.id)

        if (updateError) {
          console.error("[MP webhook] Error actualizando suscripcion:", updateError)
        } else {
          console.log(`[MP webhook] Suscripcion ${existingSub.id} actualizada a status=${status}`)
        }
      } else {
        console.warn(`[MP webhook] updated: suscripcion con mp_subscription_id=${preapprovalId} no existe en DB`)
      }

      return NextResponse.json({ message: "Webhook updated procesado" }, { status: 200 })
    }

    // Accion no reconocida: ignorar
    console.log(`[MP webhook] Action "${body.action}" no manejada, ignorando`)
    return NextResponse.json({ message: "Action no manejada" }, { status: 200 })
  } catch (error) {
    console.error("[MP webhook] Error procesando webhook:", error)
    return NextResponse.json(
      {
        message: "Error interno procesando webhook",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 200 }
    )
  }
}
