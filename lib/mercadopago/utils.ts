import { createHmac } from "node:crypto"

export type SubscriptionStatus = "pending" | "active" | "cancelled" | "paused" | "expired"

export function parseIsoToDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

export function mapPreapprovalStatusToSubscriptionStatus(
  status: string | null | undefined
): SubscriptionStatus {
  if (status === "authorized") return "active"
  if (status === "paused") return "paused"
  if (status === "cancelled") return "cancelled"
  if (status === "inactive" || status === "expired") return "expired"
  return "pending"
}

export function parseExternalReference(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== "object") return null
    return parsed
  } catch {
    return null
  }
}

/**
 * Verifica la firma HMAC que MercadoPago envia en el header x-signature.
 * Segun la documentacion oficial de MP, el template es:
 *   "id:<data.id from query params>;request-id:<x-request-id header>;ts:<ts from x-signature>;"
 * Si algun valor no esta presente, se omite del template.
 * Retorna true si la firma es valida o si no hay secret configurado (modo desarrollo).
 */
export function verifyWebhookSignature(params: {
  xSignature: string | null
  xRequestId: string | null
  dataId: string | null
  secret: string | undefined
}): boolean {
  const { xSignature, xRequestId, dataId, secret } = params

  if (!secret) return true
  if (!xSignature) return false

  const parts = Object.fromEntries(
    xSignature.split(",").map((part) => {
      const [key, ...rest] = part.split("=")
      return [key?.trim(), rest.join("=").trim()]
    })
  )

  const ts = parts["ts"]
  const v1 = parts["v1"]

  if (!ts || !v1) return false

  let manifest = ""
  if (dataId) manifest += `id:${dataId};`
  if (xRequestId) manifest += `request-id:${xRequestId};`
  manifest += `ts:${ts};`

  const computed = createHmac("sha256", secret).update(manifest).digest("hex")

  return computed === v1
}
