"use client"

import { useState, useTransition } from "react"
import { RefreshCw } from "lucide-react"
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
import type { StudentSubscription } from "@/lib/types/subscription"

type SubscriptionsTableProps = {
  subscriptions: StudentSubscription[]
  onSync: (subscriptionId: string) => Promise<void>
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "-"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "-"
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}

function formatAmount(value: number | null, currency: string | null): string {
  if (value === null) return "-"
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: currency || "ARS",
    maximumFractionDigits: 2,
  }).format(value)
}

function statusClassName(status: StudentSubscription["status"]): string {
  if (status === "active") return "bg-emerald-100 text-emerald-700 border-emerald-200"
  if (status === "pending") return "bg-amber-100 text-amber-700 border-amber-200"
  if (status === "paused") return "bg-sky-100 text-sky-700 border-sky-200"
  if (status === "cancelled") return "bg-rose-100 text-rose-700 border-rose-200"
  return "bg-muted text-muted-foreground border-border"
}

function statusLabel(status: StudentSubscription["status"]): string {
  if (status === "active") return "Activa"
  if (status === "pending") return "Pendiente"
  if (status === "paused") return "Pausada"
  if (status === "cancelled") return "Cancelada"
  return "Expirada"
}

function SyncButton({ subscriptionId, onSync }: { subscriptionId: string; onSync: (id: string) => Promise<void> }) {
  const [isPending, startTransition] = useTransition()

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="h-7 w-7 p-0"
      title="Sincronizar estado con Mercado Pago"
      disabled={isPending}
      onClick={() => startTransition(() => onSync(subscriptionId))}
    >
      <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
    </Button>
  )
}

export function SubscriptionsTable({ subscriptions, onSync }: SubscriptionsTableProps) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">Suscripciones creadas</h2>
        <Badge className="bg-orange-100 text-orange-700" variant="outline">
          {subscriptions.length}
        </Badge>
      </div>

      <Table className="min-w-[1200px]">
        <TableHeader>
          <TableRow>
            <TableHead className="w-12 text-center">#</TableHead>
            <TableHead>Alumno</TableHead>
            <TableHead>Email pagador</TableHead>
            <TableHead>Monto</TableHead>
            <TableHead>Ciclo</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>MP Subscription ID</TableHead>
            <TableHead>Proximo cobro</TableHead>
            <TableHead>Creada</TableHead>
            <TableHead className="w-10"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {subscriptions.length === 0 && (
            <TableRow>
              <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                Aun no hay suscripciones creadas.
              </TableCell>
            </TableRow>
          )}

          {subscriptions.map((subscription, index) => (
            <TableRow key={subscription.id}>
              <TableCell className="text-center text-muted-foreground">{index + 1}</TableCell>
              <TableCell>{subscription.student_name || "-"}</TableCell>
              <TableCell>{subscription.payer_email}</TableCell>
              <TableCell>
                {formatAmount(subscription.plan_snapshot_amount, subscription.plan_snapshot_currency)}
              </TableCell>
              <TableCell>{subscription.billing_cycle === "annual" ? "Anual" : "Mensual"}</TableCell>
              <TableCell>
                <Badge variant="outline" className={statusClassName(subscription.status)}>
                  {statusLabel(subscription.status)}
                </Badge>
              </TableCell>
              <TableCell className="max-w-[280px] truncate" title={subscription.mp_subscription_id}>
                {subscription.mp_subscription_id}
              </TableCell>
              <TableCell>{formatDate(subscription.next_billing_date)}</TableCell>
              <TableCell>{formatDate(subscription.created_at)}</TableCell>
              <TableCell>
                <SyncButton subscriptionId={subscription.id} onSync={onSync} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
