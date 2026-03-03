"use client"

import { useState, useTransition } from "react"
import {
  createStudentSubscription,
  saveMpCredentials,
  createPlan,
  togglePlanActive,
  syncSubscriptionStatus,
} from "@/app/(app)/suscripciones/actions"
import { Button } from "@/components/ui/button"
import { CreateSubscriptionForm } from "@/components/suscripciones/create-subscription-form"
import { MpAccountCard } from "@/components/suscripciones/mp-account-card"
import { PlansCard } from "@/components/suscripciones/plans-card"
import { SubscriptionsTable } from "@/components/suscripciones/subscriptions-table"
import type {
  CreatePlanInput,
  CreateStudentSubscriptionInput,
  SaveMpCredentialsInput,
  SuscripcionesPageData,
} from "@/lib/types/subscription"

type FeedbackState = {
  type: "success" | "error"
  message: string
} | null

type SuscripcionesClientProps = SuscripcionesPageData

export function SuscripcionesClient({
  students,
  subscriptions,
  mpAccount,
  plans,
}: SuscripcionesClientProps) {
  const [feedback, setFeedback] = useState<FeedbackState>(null)
  const [checkoutData, setCheckoutData] = useState<{
    url: string
    mpSubscriptionId: string
  } | null>(null)
  const [isCopying, startCopyTransition] = useTransition()

  async function handleSaveCredentials(input: SaveMpCredentialsInput) {
    try {
      const result = await saveMpCredentials(input)
      setFeedback({ type: "success", message: result.message })
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "No se pudo guardar la cuenta de Mercado Pago",
      })
    }
  }

  async function handleCreatePlan(input: CreatePlanInput) {
    try {
      const result = await createPlan(input)
      setFeedback({ type: "success", message: result.message })
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "No se pudo crear el plan",
      })
    }
  }

  async function handleTogglePlan(planId: string) {
    try {
      await togglePlanActive(planId)
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "No se pudo actualizar el plan",
      })
    }
  }

  async function handleCreateSubscription(input: CreateStudentSubscriptionInput) {
    try {
      const result = await createStudentSubscription(input)
      setFeedback({ type: "success", message: result.message })
      if (result.checkoutUrl) {
        setCheckoutData({
          url: result.checkoutUrl,
          mpSubscriptionId: result.mpSubscriptionId,
        })
      } else {
        setCheckoutData(null)
      }
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "No se pudo crear la suscripcion. Revisa el email del pagador.",
      })
    }
  }

  async function handleSync(subscriptionId: string) {
    try {
      const result = await syncSubscriptionStatus(subscriptionId)
      setFeedback({ type: "success", message: result.message })
    } catch (error) {
      setFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "No se pudo sincronizar",
      })
    }
  }

  function copyCheckoutUrl() {
    if (!checkoutData?.url) return
    startCopyTransition(async () => {
      await navigator.clipboard.writeText(checkoutData.url)
      setFeedback({
        type: "success",
        message: "Link de checkout copiado al portapapeles.",
      })
    })
  }

  const isConnected = mpAccount?.status === "connected" && Boolean(mpAccount.has_access_token)

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-x-hidden">
      <div>
        <h1 className="text-2xl font-bold">Suscripciones</h1>
        <p className="text-muted-foreground text-sm">
          Crea y monitorea suscripciones de alumnos con Mercado Pago.
        </p>
      </div>

      {feedback && (
        <div
          className={
            feedback.type === "success"
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
              : "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          }
        >
          {feedback.message}
        </div>
      )}

      {checkoutData?.url && (
        <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-3 text-sm text-sky-800">
          <p className="font-medium">Link de checkout generado</p>
          <p className="mt-1 break-all">{checkoutData.url}</p>
          <p className="mt-1 text-xs">
            MP Subscription ID: <span className="font-medium">{checkoutData.mpSubscriptionId}</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={copyCheckoutUrl} disabled={isCopying}>
              {isCopying ? "Copiando..." : "Copiar link"}
            </Button>
            <Button type="button" size="sm" asChild>
              <a href={checkoutData.url} target="_blank" rel="noreferrer">
                Abrir checkout
              </a>
            </Button>
          </div>
        </div>
      )}

      <MpAccountCard account={mpAccount} onSave={handleSaveCredentials} />

      <PlansCard
        plans={plans}
        onCreatePlan={handleCreatePlan}
        onTogglePlan={handleTogglePlan}
      />

      <CreateSubscriptionForm
        students={students}
        plans={plans}
        mpConnected={isConnected}
        onCreate={handleCreateSubscription}
      />

      <SubscriptionsTable subscriptions={subscriptions} onSync={handleSync} />
    </div>
  )
}
