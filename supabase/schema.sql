-- LearningPad GH — Supabase PostgreSQL Schema
-- Follows Supabase Postgres & RLS performance best practices.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Teacher Profiles & Credit Balances
create table if not exists public.teacher_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  school_name text not null default '',
  district text not null default '',
  default_level text not null default 'jhs' check (default_level in ('kg', 'primary', 'jhs', 'shs')),
  default_class text not null default 'Basic 7 (JHS 1)',
  class_size integer not null default 40 check (class_size > 0 and class_size <= 250),
  credits_balance integer not null default 2 check (credits_balance >= 0),
  is_paid_member boolean not null default false,
  referral_code text unique default substring(md5(gen_random_uuid()::text), 1, 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.teacher_profiles enable row level security;

create policy "Teachers view own profile"
  on public.teacher_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Teachers insert own profile"
  on public.teacher_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Teachers update own profile"
  on public.teacher_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists trg_teacher_profiles_updated_at on public.teacher_profiles;
create trigger trg_teacher_profiles_updated_at
  before update on public.teacher_profiles
  for each row execute function public.set_updated_at();

-- 2. Saved Generated Documents (Lesson Plans, Schemes, Exams)
create table if not exists public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  doc_type text not null check (doc_type in ('lesson_plan', 'scheme', 'exam')),
  format_type text not null default 'basic_jhs' check (format_type in ('basic_jhs', 'shs', 'standard')),
  class_name text not null,
  subject text not null,
  title text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_generated_documents_user_created
  on public.generated_documents (user_id, created_at desc);

alter table public.generated_documents enable row level security;

create policy "Teachers view own documents"
  on public.generated_documents for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Teachers create own documents"
  on public.generated_documents for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Teachers delete own documents"
  on public.generated_documents for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Paystack MoMo Credit Top-Up Transactions
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paystack_reference text not null unique,
  plan_id text not null,
  amount_ghs numeric(10, 2) not null check (amount_ghs >= 0),
  credits_added integer not null check (credits_added > 0),
  status text not null default 'completed' check (status in ('pending', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_credit_transactions_user_created
  on public.credit_transactions (user_id, created_at desc);

alter table public.credit_transactions enable row level security;

create policy "Teachers view own transactions"
  on public.credit_transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Teacher Referrals (Invite 3 Teachers -> Bonus Credits)
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_user_id uuid not null references auth.users(id) on delete cascade,
  referred_user_id uuid not null unique references auth.users(id) on delete cascade,
  bonus_credits integer not null default 2,
  created_at timestamptz not null default now()
);

create index if not exists idx_referrals_referrer
  on public.referrals (referrer_user_id);

alter table public.referrals enable row level security;

create policy "Teachers view own referrals"
  on public.referrals for select
  to authenticated
  using ((select auth.uid()) = referrer_user_id);
