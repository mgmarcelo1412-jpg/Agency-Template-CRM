create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{1,30}$'),
  display_name text not null,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  active boolean not null default true,
  team_member_id text not null default 'u_maya',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_workspace_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active = true
  );
$$;

revoke all on function public.is_workspace_admin() from public;
grant execute on function public.is_workspace_admin() to authenticated;

create or replace function public.is_active_workspace_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and active = true
  );
$$;

revoke all on function public.is_active_workspace_user() from public;
grant execute on function public.is_active_workspace_user() to authenticated;

drop policy if exists "Users can read own profile or admins can read all" on public.profiles;
create policy "Users can read own profile or admins can read all"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_workspace_admin());

create table if not exists public.workspace_data (
  id text primary key check (id = 'main'),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.workspace_data enable row level security;

drop policy if exists "Authenticated employees can read workspace data" on public.workspace_data;
create policy "Authenticated employees can read workspace data"
  on public.workspace_data for select to authenticated
  using (public.is_active_workspace_user());

drop policy if exists "Authenticated employees can add workspace data" on public.workspace_data;
create policy "Authenticated employees can add workspace data"
  on public.workspace_data for insert to authenticated
  with check (public.is_active_workspace_user() and updated_by = auth.uid());

drop policy if exists "Authenticated employees can update workspace data" on public.workspace_data;
create policy "Authenticated employees can update workspace data"
  on public.workspace_data for update to authenticated
  using (public.is_active_workspace_user())
  with check (public.is_active_workspace_user() and updated_by = auth.uid());

grant select on public.profiles to authenticated;
grant select, insert, update on public.workspace_data to authenticated;
