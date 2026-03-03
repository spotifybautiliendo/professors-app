"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { BillingCycle, CreatePlanInput, Plan } from "@/lib/types/subscription"

type PlansCardProps = {
  plans: Plan[]
  onCreatePlan: (input: CreatePlanInput) => Promise<void>
  onTogglePlan: (planId: string) => Promise<void>
}

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: currency === "USD" ? "USD" : "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function PlansCard({ plans, onCreatePlan, onTogglePlan }: PlansCardProps) {
  const [isCreating, startCreateTransition] = useTransition()
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [, startToggleTransition] = useTransition()

  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const [currency, setCurrency] = useState("ARS")
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly")
  const [showForm, setShowForm] = useState(false)

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    startCreateTransition(async () => {
      await onCreatePlan({ name, amount: Number(amount), currency, billingCycle })
      setName("")
      setAmount("")
      setCurrency("ARS")
      setBillingCycle("monthly")
      setShowForm(false)
    })
  }

  function handleToggle(planId: string) {
    setTogglingId(planId)
    startToggleTransition(async () => {
      await onTogglePlan(planId)
      setTogglingId(null)
    })
  }

  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Mis planes</h2>
          <p className="text-muted-foreground text-sm">
            Crea planes reutilizables para asignar a tus alumnos.
          </p>
        </div>
        {!showForm && (
          <Button type="button" size="sm" variant="outline" onClick={() => setShowForm(true)}>
            Nuevo plan
          </Button>
        )}
      </div>

      {showForm && (
        <form className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-5" onSubmit={handleCreate}>
          <div className="space-y-1 lg:col-span-2">
            <label className="text-sm font-medium" htmlFor="plan-name">
              Nombre
            </label>
            <Input
              id="plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Musculacion"
              disabled={isCreating}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="plan-amount">
              Monto
            </label>
            <Input
              id="plan-amount"
              type="number"
              min={1}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="15000"
              disabled={isCreating}
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="plan-currency">
              Moneda
            </label>
            <select
              id="plan-currency"
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              disabled={isCreating}
            >
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium" htmlFor="plan-cycle">
              Ciclo
            </label>
            <select
              id="plan-cycle"
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
              disabled={isCreating}
            >
              <option value="monthly">Mensual</option>
              <option value="annual">Anual</option>
            </select>
          </div>

          <div className="flex items-end gap-2 lg:col-span-5">
            <Button type="submit" size="sm" disabled={isCreating}>
              {isCreating ? "Creando..." : "Crear plan"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowForm(false)}
              disabled={isCreating}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {plans.length > 0 && (
        <div className="mt-4 divide-y rounded-md border">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-3">
                <span
                  className={
                    plan.active
                      ? "inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700"
                      : "inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500"
                  }
                >
                  {plan.active ? "Activo" : "Inactivo"}
                </span>
                <span className="font-medium">{plan.name}</span>
                <span className="text-muted-foreground">
                  {formatAmount(plan.amount, plan.currency)} / {plan.billing_cycle === "monthly" ? "mes" : "año"}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={togglingId === plan.id}
                onClick={() => handleToggle(plan.id)}
              >
                {togglingId === plan.id
                  ? "..."
                  : plan.active
                    ? "Desactivar"
                    : "Activar"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {plans.length === 0 && !showForm && (
        <p className="mt-3 text-sm text-muted-foreground">
          Aun no tienes planes creados. Crea tu primer plan para empezar a suscribir alumnos.
        </p>
      )}
    </section>
  )
}
