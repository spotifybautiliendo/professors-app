export type MpAccountStatus = "connected" | "disconnected" | "needs_reauth"

export type BillingCycle = "monthly" | "annual"

export type SubscriptionStatus =
  | "pending"
  | "active"
  | "cancelled"
  | "paused"
  | "expired"

export type StudentLiteForSubscription = {
  id: string
  full_name: string
  email: string | null
  status: "active" | "inactive" | "paused"
}

export type MpAccountLite = {
  id: string
  status: MpAccountStatus
  mp_user_id: string | null
  public_key: string | null
  has_access_token: boolean
  has_webhook_secret: boolean
}

export type StudentSubscription = {
  id: string
  professor_id: string
  student_id: string | null
  student_name: string | null
  status: SubscriptionStatus
  mp_subscription_id: string
  payer_email: string
  billing_cycle: BillingCycle
  plan_snapshot_name: string | null
  plan_snapshot_amount: number | null
  plan_snapshot_currency: string | null
  checkout_init_point: string | null
  next_billing_date: string | null
  current_period_end: string | null
  created_at: string
}

export type Plan = {
  id: string
  name: string
  amount: number
  currency: string
  billing_cycle: BillingCycle
  active: boolean
}

export type CreatePlanInput = {
  name: string
  amount: number
  currency: string
  billingCycle: BillingCycle
}

export type SuscripcionesPageData = {
  students: StudentLiteForSubscription[]
  subscriptions: StudentSubscription[]
  mpAccount: MpAccountLite | null
  plans: Plan[]
}

export type SaveMpCredentialsInput = {
  accessToken: string
  publicKey?: string
  webhookSecret?: string
}

export type CreateStudentSubscriptionInput = {
  studentId: string
  payerEmail: string
  planId: string
  confirmPayerEmail: boolean
}

