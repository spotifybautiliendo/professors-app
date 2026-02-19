-- =========================================================
-- MVP DB (Supabase) - Profesores + Alumnos + MP (multi-merchant)
-- Para pegar directo en SQL Editor
-- =========================================================

-- 0) Requisitos
create extension if not exists "pgcrypto";

-- 1) Profesores (1:1 con auth.users)
create table if not exists public.professors (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_professors_email on public.professors using btree (email);

-- 2) Cuenta Mercado Pago conectada por profesor (multi-merchant)
create table if not exists public.mp_accounts (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null unique references public.professors(id) on delete cascade,

  -- Identidad de cuenta MP (si la tenés)
  mp_user_id text,

  -- Tokens (si usás OAuth) o token pegado por el profe (si vas por manual)
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,

  public_key text,

  status text not null default 'disconnected',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint mp_accounts_status_check
    check (status in ('connected','disconnected','needs_reauth'))
);

create index if not exists idx_mp_accounts_professor_id on public.mp_accounts using btree (professor_id);
create index if not exists idx_mp_accounts_mp_user_id on public.mp_accounts using btree (mp_user_id);

-- 3) Alumnos (sin login) + ficha médica como PDF en Storage
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references public.professors(id) on delete cascade,

  full_name text not null,
  phone text,
  email text,

  -- path en Supabase Storage, ej: students/<student_id>/medical.pdf
  medical_pdf_path text,

  -- estado rápido para UX (se actualiza según suscripción)
  status text not null default 'inactive',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint students_status_check
    check (status in ('active','inactive'))
);

create index if not exists idx_students_professor_id on public.students using btree (professor_id);
create index if not exists idx_students_professor_status on public.students using btree (professor_id, status);

-- 4) Planes (dos scopes: tu SaaS y el cobro del profe a alumno)
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),

  -- 'saas_professor' = planes tuyos (profes te pagan a vos)
  -- 'professor_student' = planes del profe (alumnos le pagan al profe)
  scope text not null,
  professor_id uuid null references public.professors(id) on delete cascade,

  name text not null,
  amount numeric(12,2) not null,
  currency text not null default 'ARS',
  billing_cycle text not null default 'monthly', -- monthly | annual

  -- Plan asociado en MP (si lo usás)
  mp_plan_id text,

  active boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint plans_scope_check
    check (scope in ('saas_professor','professor_student')),

  constraint plans_billing_cycle_check
    check (billing_cycle in ('monthly','annual')),

  -- Regla de ownership:
  -- - saas_professor => professor_id debe ser NULL (plan global tuyo)
  -- - professor_student => professor_id NO puede ser NULL (plan del profe)
  constraint plans_scope_owner_check
    check (
      (scope = 'saas_professor' and professor_id is null)
      or
      (scope = 'professor_student' and professor_id is not null)
    )
);

create index if not exists idx_plans_scope on public.plans using btree (scope);
create index if not exists idx_plans_professor_id on public.plans using btree (professor_id);
create index if not exists idx_plans_scope_professor on public.plans using btree (scope, professor_id);
create unique index if not exists uq_plans_mp_plan_id_not_null on public.plans (mp_plan_id) where mp_plan_id is not null;

-- 5) Suscripciones (una sola tabla para ambos scopes)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),

  scope text not null,

  -- Para 'saas_professor': quién paga (profe user_id)
  subscriber_user_id uuid null references auth.users(id) on delete cascade,

  -- Siempre tenemos a qué profe/tenant pertenece esto
  professor_id uuid not null references public.professors(id) on delete cascade,

  -- Para 'professor_student': alumno (no hay auth user del alumno)
  student_id uuid null references public.students(id) on delete cascade,

  plan_id uuid not null references public.plans(id) on delete restrict,

  -- ID de suscripción/preapproval en MP
  mp_subscription_id text not null,

  -- Multi-merchant: cuando el cobro es del profe a alumno, guardamos qué cuenta MP lo cobra
  mp_account_id uuid null references public.mp_accounts(id) on delete set null,

  status text not null default 'pending',
  current_period_end timestamptz null,
  next_billing_date date null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint subscriptions_scope_check
    check (scope in ('saas_professor','professor_student')),

  constraint subscriptions_status_check
    check (status in ('pending','active','cancelled','paused','expired')),

  constraint subscriptions_mp_subscription_id_key
    unique (mp_subscription_id),

  -- Reglas por scope:
  -- saas_professor:
  --  - subscriber_user_id NOT NULL
  --  - student_id IS NULL
  --  - mp_account_id IS NULL (merchant sos vos)
  -- professor_student:
  --  - subscriber_user_id IS NULL
  --  - student_id NOT NULL
  --  - mp_account_id NOT NULL (merchant es el profe)
  constraint subscriptions_scope_fields_check
    check (
      (scope = 'saas_professor'
        and subscriber_user_id is not null
        and student_id is null
        and mp_account_id is null)
      or
      (scope = 'professor_student'
        and subscriber_user_id is null
        and student_id is not null
        and mp_account_id is not null)
    )
);

create index if not exists idx_subscriptions_professor_id on public.subscriptions using btree (professor_id);
create index if not exists idx_subscriptions_professor_status on public.subscriptions using btree (professor_id, status);
create index if not exists idx_subscriptions_student_id on public.subscriptions using btree (student_id);
create index if not exists idx_subscriptions_plan_id on public.subscriptions using btree (plan_id);
create index if not exists idx_subscriptions_scope on public.subscriptions using btree (scope);

-- (Opcional recomendado) Una sola suscripción ACTIVA por alumno
create unique index if not exists uq_active_subscription_per_student
on public.subscriptions (student_id)
where scope = 'professor_student' and status = 'active';

-- 6) Pagos (registro de cobros para métricas reales)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),

  scope text not null,
  professor_id uuid not null references public.professors(id) on delete cascade,

  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  student_id uuid null references public.students(id) on delete set null,

  mp_payment_id text not null,
  status text not null,

  amount numeric(12,2),
  currency text default 'ARS',
  paid_at timestamptz null,

  raw jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint payments_scope_check
    check (scope in ('saas_professor','professor_student')),

  constraint payments_mp_payment_id_key
    unique (mp_payment_id)
);

create index if not exists idx_payments_professor_created_at on public.payments using btree (professor_id, created_at);
create index if not exists idx_payments_professor_paid_at on public.payments using btree (professor_id, paid_at);
create index if not exists idx_payments_subscription_id on public.payments using btree (subscription_id);
create index if not exists idx_payments_student_id on public.payments using btree (student_id);
create index if not exists idx_payments_scope on public.payments using btree (scope);

-- =========================================================
-- updated_at automático
-- =========================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_professors_updated_at on public.professors;
create trigger trg_professors_updated_at
before update on public.professors
for each row execute function public.set_updated_at();

drop trigger if exists trg_mp_accounts_updated_at on public.mp_accounts;
create trigger trg_mp_accounts_updated_at
before update on public.mp_accounts
for each row execute function public.set_updated_at();

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
before update on public.students
for each row execute function public.set_updated_at();

drop trigger if exists trg_plans_updated_at on public.plans;
create trigger trg_plans_updated_at
before update on public.plans
for each row execute function public.set_updated_at();

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
before update on public.subscriptions
for each row execute function public.set_updated_at();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

-- =========================================================
-- Auto-create professor on user signup
-- =========================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.professors (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
