"use client"

import { useMemo, useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type {
  CreateStudentSubscriptionInput,
  Plan,
  StudentLiteForSubscription,
} from "@/lib/types/subscription"

type CreateSubscriptionFormProps = {
  students: StudentLiteForSubscription[]
  plans: Plan[]
  mpConnected: boolean
  onCreate: (input: CreateStudentSubscriptionInput) => Promise<void>
}

function formatAmount(amount: number, currency: string) {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: currency === "USD" ? "USD" : "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function CreateSubscriptionForm({
  students,
  plans,
  mpConnected,
  onCreate,
}: CreateSubscriptionFormProps) {
  const [isPending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState(() => students[0]?.id ?? "")
  const [planId, setPlanId] = useState("")
  const [payerEmail, setPayerEmail] = useState(() => students[0]?.email ?? "")
  const [confirmPayerEmail, setConfirmPayerEmail] = useState(false)

  const activePlans = useMemo(() => plans.filter((p) => p.active), [plans])

  const selectedStudentId = useMemo(() => {
    if (students.some((student) => student.id === studentId)) return studentId
    return students[0]?.id ?? ""
  }, [studentId, students])

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === planId) ?? null,
    [planId, activePlans]
  )

  function handleStudentChange(nextStudentId: string) {
    setStudentId(nextStudentId)
    const student = students.find((item) => item.id === nextStudentId)
    setPayerEmail(student?.email ?? "")
    setConfirmPayerEmail(false)
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    startTransition(async () => {
      await onCreate({
        studentId: selectedStudentId,
        payerEmail,
        planId,
        confirmPayerEmail,
      })
      setConfirmPayerEmail(false)
    })
  }

  const creationDisabled =
    !mpConnected || students.length === 0 || activePlans.length === 0 || isPending

  return (
    <section className="rounded-xl border bg-card p-4">
      <div>
        <h2 className="font-semibold">Crear suscripcion de alumno</h2>
        <p className="text-muted-foreground text-sm">
          Genera un checkout link de Mercado Pago para enviar al alumno.
        </p>
      </div>

      {!mpConnected && (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Conecta primero tu cuenta de Mercado Pago para habilitar la creacion.
        </div>
      )}

      {students.length === 0 && (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Aun no tienes alumnos cargados.
        </div>
      )}

      {mpConnected && activePlans.length === 0 && (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Crea al menos un plan activo arriba para poder generar suscripciones.
        </div>
      )}

      <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={handleSubmit}>
        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="plan">
            Plan
          </label>
          <select
            id="plan"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            disabled={creationDisabled}
            required
          >
            <option value="">Selecciona un plan</option>
            {activePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatAmount(p.amount, p.currency)}/{p.billing_cycle === "monthly" ? "mes" : "año"}
              </option>
            ))}
          </select>
          {selectedPlan && (
            <p className="text-xs text-muted-foreground">
              {formatAmount(selectedPlan.amount, selectedPlan.currency)} {selectedPlan.currency} /{" "}
              {selectedPlan.billing_cycle === "monthly" ? "mes" : "año"}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium" htmlFor="student">
            Alumno
          </label>
          <select
            id="student"
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            value={selectedStudentId}
            onChange={(event) => handleStudentChange(event.target.value)}
            disabled={creationDisabled}
            required
          >
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1 md:col-span-2">
          <label className="text-sm font-medium" htmlFor="payer-email">
            Email pagador (Mercado Pago)
          </label>
          <Input
            id="payer-email"
            type="email"
            value={payerEmail}
            onChange={(event) => {
              setPayerEmail(event.target.value)
              setConfirmPayerEmail(false)
            }}
            disabled={creationDisabled}
            placeholder="alumno@email.com"
            required
          />
        </div>

        <div className="md:col-span-2">
          <label className="inline-flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={confirmPayerEmail}
              onChange={(event) => setConfirmPayerEmail(event.target.checked)}
              disabled={creationDisabled}
              required
            />
            <span>
              Confirmo que este email corresponde a la cuenta de Mercado Pago del alumno
              pagador.
            </span>
          </label>
          <p className="text-muted-foreground mt-1 text-xs">
            Si el email no coincide, Mercado Pago puede rechazar o friccionar el checkout.
          </p>
        </div>

        <div className="md:col-span-2">
          <Button type="submit" disabled={creationDisabled}>
            {isPending ? "Generando link..." : "Generar link de suscripcion"}
          </Button>
        </div>
      </form>
    </section>
  )
}
