"use client"

import { useMemo, useState, useTransition } from "react"
import { ChevronDown } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { MpAccountLite, SaveMpCredentialsInput } from "@/lib/types/subscription"

type MpAccountCardProps = {
  account: MpAccountLite | null
  onSave: (input: SaveMpCredentialsInput) => Promise<void>
}

function getStatusLabel(status: MpAccountLite["status"] | undefined): string {
  if (status === "connected") return "Conectada"
  if (status === "needs_reauth") return "Requiere reconexion"
  return "Desconectada"
}

function getStatusClass(status: MpAccountLite["status"] | undefined): string {
  if (status === "connected") return "bg-emerald-100 text-emerald-700 border-emerald-200"
  if (status === "needs_reauth") return "bg-amber-100 text-amber-700 border-amber-200"
  return "bg-muted text-muted-foreground border-border"
}

export function MpAccountCard({ account, onSave }: MpAccountCardProps) {
  const isConnected = account?.status === "connected"
  const [open, setOpen] = useState(!isConnected)
  const [isPending, startTransition] = useTransition()
  const [accessToken, setAccessToken] = useState("")
  const [publicKey, setPublicKey] = useState("")
  const [webhookSecret, setWebhookSecret] = useState("")

  const statusLabel = useMemo(() => getStatusLabel(account?.status), [account?.status])
  const statusClass = useMemo(() => getStatusClass(account?.status), [account?.status])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    startTransition(async () => {
      await onSave({
        accessToken,
        publicKey,
        webhookSecret,
      })
      setAccessToken("")
      setWebhookSecret("")
    })
  }

  return (
    <section className="rounded-xl border bg-card p-4">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setOpen((prev) => !prev)}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">Cuenta de Mercado Pago</h2>
          <Badge variant="outline" className={statusClass}>
            {statusLabel}
          </Badge>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <>
          <p className="text-muted-foreground text-sm mt-1">
            Configura tus credenciales para generar links de suscripcion de alumnos.
          </p>

          <div className="mt-3 space-y-1 text-sm">
            <p className="text-muted-foreground">
              MP User ID: <span className="text-foreground">{account?.mp_user_id ?? "-"}</span>
            </p>
            <p className="text-muted-foreground">
              Access Token guardado:{" "}
              <span className="text-foreground">{account?.has_access_token ? "Si" : "No"}</span>
            </p>
            <p className="text-muted-foreground">
              Firma secreta (webhook):{" "}
              <span className="text-foreground">{account?.has_webhook_secret ? "Configurada" : "No configurada"}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="space-y-1 md:col-span-2">
              <label className="text-sm font-medium" htmlFor="mp-access-token">
                Access Token (obligatorio)
              </label>
              <Input
                id="mp-access-token"
                type="password"
                placeholder="APP_USR-..."
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-sm font-medium" htmlFor="mp-public-key">
                Public Key (opcional)
              </label>
              <Input
                id="mp-public-key"
                placeholder="APP_USR-..."
                value={publicKey}
                onChange={(event) => setPublicKey(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-sm font-medium" htmlFor="mp-webhook-secret">
                Firma secreta del webhook (recomendado)
              </label>
              <Input
                id="mp-webhook-secret"
                type="password"
                placeholder="Firma secreta de Webhooks en Tu aplicacion"
                value={webhookSecret}
                onChange={(event) => setWebhookSecret(event.target.value)}
                autoComplete="off"
              />
              <p className="text-muted-foreground text-xs">
                Se encuentra en Tus integraciones &gt; Tu app &gt; Webhooks &gt; Configurar notificaciones &gt; Guardar.
              </p>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={isPending}>
                {isPending ? "Guardando..." : "Guardar credenciales"}
              </Button>
            </div>
          </form>
        </>
      )}
    </section>
  )
}

