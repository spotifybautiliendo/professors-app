const MP_API_BASE = "https://api.mercadopago.com"

type MercadoPagoRequestConfig = {
  accessToken: string
  method?: "GET" | "POST"
  path: string
  body?: Record<string, unknown>
}

type MercadoPagoErrorPayload = {
  message?: string
  error?: string
  cause?: Array<{ description?: string }>
}

export type MercadoPagoPreapprovalStatus =
  | "pending"
  | "authorized"
  | "paused"
  | "cancelled"
  | "inactive"
  | "expired"
  | string

export type MercadoPagoPreapproval = {
  id: string | number
  status: MercadoPagoPreapprovalStatus
  payer_email?: string | null
  external_reference?: string | null
  init_point?: string | null
  next_payment_date?: string | null
  auto_recurring?: {
    frequency?: number
    frequency_type?: string
    transaction_amount?: number
    currency_id?: string
    end_date?: string | null
  } | null
}

export type CreatePreapprovalInput = {
  reason: string
  payerEmail: string
  externalReference: string
  amount: number
  currency: string
  frequency?: number
  frequencyType?: "months" | "days"
  backUrl: string
}

async function mercadoPagoRequest<T>({
  accessToken,
  method = "GET",
  path,
  body,
}: MercadoPagoRequestConfig): Promise<T> {
  const response = await fetch(`${MP_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  })

  if (!response.ok) {
    let payload: MercadoPagoErrorPayload | null = null
    try {
      payload = (await response.json()) as MercadoPagoErrorPayload
    } catch {
      payload = null
    }

    const detail =
      payload?.message ||
      payload?.error ||
      payload?.cause?.[0]?.description ||
      response.statusText

    throw new Error(`Mercado Pago API error (${response.status}): ${detail}`)
  }

  return (await response.json()) as T
}

export async function validateMercadoPagoAccessToken(accessToken: string): Promise<{
  mpUserId: string
}> {
  const data = await mercadoPagoRequest<{ id: string | number }>({
    accessToken,
    path: "/users/me",
  })

  return {
    mpUserId: String(data.id),
  }
}

export async function createPreapproval(
  accessToken: string,
  input: CreatePreapprovalInput
): Promise<MercadoPagoPreapproval> {
  return mercadoPagoRequest<MercadoPagoPreapproval>({
    accessToken,
    method: "POST",
    path: "/preapproval",
    body: {
      reason: input.reason,
      external_reference: input.externalReference,
      payer_email: input.payerEmail,
      auto_recurring: {
        frequency: input.frequency ?? 1,
        frequency_type: input.frequencyType ?? "months",
        transaction_amount: input.amount,
        currency_id: input.currency,
      },
      back_url: input.backUrl,
      status: "pending",
    },
  })
}

export async function getPreapproval(
  accessToken: string,
  preapprovalId: string
): Promise<MercadoPagoPreapproval> {
  return mercadoPagoRequest<MercadoPagoPreapproval>({
    accessToken,
    path: `/preapproval/${preapprovalId}`,
  })
}
