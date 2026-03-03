-- V3: Suscripciones ad-hoc sin plan asociado (Mercado Pago por alumno)

BEGIN;

ALTER TABLE public.subscriptions
  ALTER COLUMN plan_id DROP NOT NULL;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS pricing_mode text NOT NULL DEFAULT 'adhoc',
  ADD COLUMN IF NOT EXISTS plan_snapshot_name text,
  ADD COLUMN IF NOT EXISTS plan_snapshot_amount numeric,
  ADD COLUMN IF NOT EXISTS plan_snapshot_currency text DEFAULT 'ARS',
  ADD COLUMN IF NOT EXISTS billing_cycle text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS payer_email text,
  ADD COLUMN IF NOT EXISTS external_reference jsonb,
  ADD COLUMN IF NOT EXISTS checkout_init_point text;

UPDATE public.subscriptions
SET payer_email = COALESCE(payer_email, 'unknown@unknown.local')
WHERE payer_email IS NULL;

ALTER TABLE public.subscriptions
  ALTER COLUMN payer_email SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_subscriptions_pricing_mode'
  ) THEN
    ALTER TABLE public.subscriptions
      ADD CONSTRAINT chk_subscriptions_pricing_mode
      CHECK (pricing_mode IN ('adhoc', 'plan'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_subscriptions_billing_cycle'
  ) THEN
    ALTER TABLE public.subscriptions
      ADD CONSTRAINT chk_subscriptions_billing_cycle
      CHECK (billing_cycle IN ('monthly', 'annual'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_subscriptions_plan_vs_adhoc'
  ) THEN
    ALTER TABLE public.subscriptions
      ADD CONSTRAINT chk_subscriptions_plan_vs_adhoc
      CHECK (
        (pricing_mode = 'plan' AND plan_id IS NOT NULL)
        OR
        (
          pricing_mode = 'adhoc'
          AND plan_id IS NULL
          AND plan_snapshot_amount IS NOT NULL
          AND plan_snapshot_currency IS NOT NULL
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_subscriptions_professor_status_created
  ON public.subscriptions (professor_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_student_created
  ON public.subscriptions (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_payer_email
  ON public.subscriptions (payer_email);

CREATE INDEX IF NOT EXISTS idx_subscriptions_external_reference_gin
  ON public.subscriptions USING gin (external_reference);

COMMIT;

