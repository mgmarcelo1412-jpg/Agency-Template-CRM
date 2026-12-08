-- Add optional team profile and department planning fields.
-- This migration adds schema only; it does not rewrite existing profile data.
alter table public.profiles
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists employee_id text,
  add column if not exists photo_url text,
  add column if not exists job_title text,
  add column if not exists start_date date,
  add column if not exists sales_monthly_target numeric(14, 2),
  add column if not exists sales_commission_rate numeric(7, 4),
  add column if not exists sales_territory text,
  add column if not exists marketing_channels text[] not null default '{}',
  add column if not exists marketing_budget_limit numeric(14, 2),
  add column if not exists finance_approval_limit numeric(14, 2),
  add column if not exists finance_cost_centre text,
  add column if not exists timezone text not null default 'Asia/Dubai',
  add column if not exists language text not null default 'en',
  add column if not exists notification_preferences jsonb not null default '{"email":true,"tasks":true,"mentions":true}'::jsonb,
  add column if not exists out_of_office boolean not null default false,
  add column if not exists backup_person_id uuid references public.profiles(id) on delete set null,
  add column if not exists last_login_at timestamptz;

create table if not exists public.workspace_settings (
  id text primary key check (id = 'main'),
  company_name text not null default 'Northline',
  currency text not null default 'AED',
  vat_rate numeric(7, 4) not null default 0,
  pipeline_stages jsonb not null default '["New","Qualified","Proposal","Negotiation","Won","Lost"]'::jsonb,
  scoring_rules jsonb not null default '{}'::jsonb,
  templates jsonb not null default '[]'::jsonb,
  login_rules jsonb not null default '{}'::jsonb,
  integrations jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.workspace_settings enable row level security;
drop policy if exists "Admins can read workspace settings" on public.workspace_settings;
create policy "Admins can read workspace settings"
  on public.workspace_settings for select to authenticated
  using (exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('super_admin', 'admin') and active = true
  ));
grant select on public.workspace_settings to authenticated;

insert into public.workspace_settings (id) values ('main') on conflict (id) do nothing;

alter table public.profiles
  drop constraint if exists profiles_sales_commission_rate_check,
  add constraint profiles_sales_commission_rate_check
    check (sales_commission_rate is null or (sales_commission_rate >= 0 and sales_commission_rate <= 1)),
  drop constraint if exists profiles_sales_target_check,
  add constraint profiles_sales_target_check
    check (sales_monthly_target is null or sales_monthly_target >= 0),
  drop constraint if exists profiles_marketing_budget_check,
  add constraint profiles_marketing_budget_check
    check (marketing_budget_limit is null or marketing_budget_limit >= 0),
  drop constraint if exists profiles_finance_approval_check,
  add constraint profiles_finance_approval_check
    check (finance_approval_limit is null or finance_approval_limit >= 0);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  target_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;
drop policy if exists "Super admins can read audit log" on public.audit_log;
create policy "Super admins can read audit log"
  on public.audit_log for select to authenticated
  using (exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'super_admin' and active = true
  ));
grant select on public.audit_log to authenticated;

