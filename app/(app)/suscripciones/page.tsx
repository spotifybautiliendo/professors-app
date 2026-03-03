import { getSubscriptionsPageData } from "./actions"
import { SuscripcionesClient } from "@/components/suscripciones/suscripciones-client"

export default async function SuscripcionesPage() {
  let data: Awaited<ReturnType<typeof getSubscriptionsPageData>> | null = null
  let loadErrorMessage: string | null = null

  try {
    data = await getSubscriptionsPageData()
  } catch (error) {
    loadErrorMessage =
      error instanceof Error ? error.message : "No se pudo cargar el modulo de suscripciones"
  }

  if (!data) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
        {loadErrorMessage || "No se pudo cargar el modulo de suscripciones"}
      </div>
    )
  }

  return (
    <SuscripcionesClient
      students={data.students}
      subscriptions={data.subscriptions}
      mpAccount={data.mpAccount}
      plans={data.plans}
    />
  )
}
