# DB Context (`public`)
Generado: 2026-02-19 20:21:20 UTC

> Nota: este snapshot refleja el estado previo a V2. Para grupos/importacion/perfiles extendidos,
> aplicar `database-sql-v2-groups-import.sql`.

- Tablas: 6
- Foreign Keys: 10
- Índices (sin PK): 23

## Tabla `mp_accounts`
- `id` uuid NOT NULL DEFAULT gen_random_uuid()
- `professor_id` uuid NOT NULL
- `mp_user_id` text
- `access_token` text
- `refresh_token` text
- `token_expires_at` timestamp with time zone
- `public_key` text
- `status` text NOT NULL DEFAULT 'disconnected'::text
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: `professor_id` -> `professors.id` (mp_accounts_professor_id_fkey)
- IDX: `idx_mp_accounts_mp_user_id` -> CREATE INDEX idx_mp_accounts_mp_user_id ON public.mp_accounts USING btree (mp_user_id)
- IDX: `idx_mp_accounts_professor_id` -> CREATE INDEX idx_mp_accounts_professor_id ON public.mp_accounts USING btree (professor_id)
- IDX: `mp_accounts_professor_id_key` -> CREATE UNIQUE INDEX mp_accounts_professor_id_key ON public.mp_accounts USING btree (professor_id)
- RLS: enabled
- Policy: `mp_accounts_delete_own` [DELETE]
- Policy: `mp_accounts_insert_own` [INSERT]
- Policy: `mp_accounts_select_own` [SELECT]
- Policy: `mp_accounts_update_own` [UPDATE]

## Tabla `payments`
- `id` uuid NOT NULL DEFAULT gen_random_uuid()
- `scope` text NOT NULL
- `professor_id` uuid NOT NULL
- `subscription_id` uuid NOT NULL
- `student_id` uuid
- `mp_payment_id` text NOT NULL
- `status` text NOT NULL
- `amount` numeric(12,2)
- `currency` text DEFAULT 'ARS'::text
- `paid_at` timestamp with time zone
- `raw` jsonb
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: `professor_id` -> `professors.id` (payments_professor_id_fkey)
- FK: `student_id` -> `students.id` (payments_student_id_fkey)
- FK: `subscription_id` -> `subscriptions.id` (payments_subscription_id_fkey)
- IDX: `idx_payments_professor_created_at` -> CREATE INDEX idx_payments_professor_created_at ON public.payments USING btree (professor_id, created_at)
- IDX: `idx_payments_professor_paid_at` -> CREATE INDEX idx_payments_professor_paid_at ON public.payments USING btree (professor_id, paid_at)
- IDX: `idx_payments_scope` -> CREATE INDEX idx_payments_scope ON public.payments USING btree (scope)
- IDX: `idx_payments_student_id` -> CREATE INDEX idx_payments_student_id ON public.payments USING btree (student_id)
- IDX: `idx_payments_subscription_id` -> CREATE INDEX idx_payments_subscription_id ON public.payments USING btree (subscription_id)
- IDX: `payments_mp_payment_id_key` -> CREATE UNIQUE INDEX payments_mp_payment_id_key ON public.payments USING btree (mp_payment_id)
- RLS: enabled
- Policy: `payments_delete_own` [DELETE]
- Policy: `payments_insert_own` [INSERT]
- Policy: `payments_select_own` [SELECT]
- Policy: `payments_update_own` [UPDATE]

## Tabla `plans`
- `id` uuid NOT NULL DEFAULT gen_random_uuid()
- `scope` text NOT NULL
- `professor_id` uuid
- `name` text NOT NULL
- `amount` numeric(12,2) NOT NULL
- `currency` text NOT NULL DEFAULT 'ARS'::text
- `billing_cycle` text NOT NULL DEFAULT 'monthly'::text
- `mp_plan_id` text
- `active` boolean NOT NULL DEFAULT true
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: `professor_id` -> `professors.id` (plans_professor_id_fkey)
- IDX: `idx_plans_professor_id` -> CREATE INDEX idx_plans_professor_id ON public.plans USING btree (professor_id)
- IDX: `idx_plans_scope` -> CREATE INDEX idx_plans_scope ON public.plans USING btree (scope)
- IDX: `idx_plans_scope_professor` -> CREATE INDEX idx_plans_scope_professor ON public.plans USING btree (scope, professor_id)
- IDX: `uq_plans_mp_plan_id_not_null` -> CREATE UNIQUE INDEX uq_plans_mp_plan_id_not_null ON public.plans USING btree (mp_plan_id) WHERE (mp_plan_id IS NOT NULL)
- RLS: enabled
- Policy: `plans_delete_own` [DELETE]
- Policy: `plans_insert_own` [INSERT]
- Policy: `plans_select_own_or_global` [SELECT]
- Policy: `plans_update_own` [UPDATE]

## Tabla `professors`
- `id` uuid NOT NULL
- `full_name` text
- `email` text NOT NULL
- `phone` text
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: (ninguna)
- IDX: `idx_professors_email` -> CREATE INDEX idx_professors_email ON public.professors USING btree (email)
- RLS: enabled
- Policy: `professors_delete_own` [DELETE]
- Policy: `professors_insert_own` [INSERT]
- Policy: `professors_select_own` [SELECT]
- Policy: `professors_update_own` [UPDATE]

## Tabla `students`
- `id` uuid NOT NULL DEFAULT gen_random_uuid()
- `professor_id` uuid NOT NULL
- `full_name` text NOT NULL
- `phone` text
- `email` text
- `medical_pdf_path` text
- `status` text NOT NULL DEFAULT 'inactive'::text
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: `professor_id` -> `professors.id` (students_professor_id_fkey)
- IDX: `idx_students_professor_id` -> CREATE INDEX idx_students_professor_id ON public.students USING btree (professor_id)
- IDX: `idx_students_professor_status` -> CREATE INDEX idx_students_professor_status ON public.students USING btree (professor_id, status)
- RLS: enabled
- Policy: `students_delete_own` [DELETE]
- Policy: `students_insert_own` [INSERT]
- Policy: `students_select_own` [SELECT]
- Policy: `students_update_own` [UPDATE]

## Tabla `subscriptions`
- `id` uuid NOT NULL DEFAULT gen_random_uuid()
- `scope` text NOT NULL
- `subscriber_user_id` uuid
- `professor_id` uuid NOT NULL
- `student_id` uuid
- `plan_id` uuid NOT NULL
- `mp_subscription_id` text NOT NULL
- `mp_account_id` uuid
- `status` text NOT NULL DEFAULT 'pending'::text
- `current_period_end` timestamp with time zone
- `next_billing_date` date
- `created_at` timestamp with time zone NOT NULL DEFAULT now()
- `updated_at` timestamp with time zone NOT NULL DEFAULT now()
- PK: `(id)`
- FK: `mp_account_id` -> `mp_accounts.id` (subscriptions_mp_account_id_fkey)
- FK: `plan_id` -> `plans.id` (subscriptions_plan_id_fkey)
- FK: `professor_id` -> `professors.id` (subscriptions_professor_id_fkey)
- FK: `student_id` -> `students.id` (subscriptions_student_id_fkey)
- IDX: `idx_subscriptions_plan_id` -> CREATE INDEX idx_subscriptions_plan_id ON public.subscriptions USING btree (plan_id)
- IDX: `idx_subscriptions_professor_id` -> CREATE INDEX idx_subscriptions_professor_id ON public.subscriptions USING btree (professor_id)
- IDX: `idx_subscriptions_professor_status` -> CREATE INDEX idx_subscriptions_professor_status ON public.subscriptions USING btree (professor_id, status)
- IDX: `idx_subscriptions_scope` -> CREATE INDEX idx_subscriptions_scope ON public.subscriptions USING btree (scope)
- IDX: `idx_subscriptions_student_id` -> CREATE INDEX idx_subscriptions_student_id ON public.subscriptions USING btree (student_id)
- IDX: `subscriptions_mp_subscription_id_key` -> CREATE UNIQUE INDEX subscriptions_mp_subscription_id_key ON public.subscriptions USING btree (mp_subscription_id)
- IDX: `uq_active_subscription_per_student` -> CREATE UNIQUE INDEX uq_active_subscription_per_student ON public.subscriptions USING btree (student_id) WHERE ((scope = 'professor_student'::text) AND (status = 'active'::text))
- RLS: enabled
- Policy: `subscriptions_delete_own` [DELETE]
- Policy: `subscriptions_insert_own` [INSERT]
- Policy: `subscriptions_select_own` [SELECT]
- Policy: `subscriptions_update_own` [UPDATE]
