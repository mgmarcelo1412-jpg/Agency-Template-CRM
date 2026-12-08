-- Give each signed-in account a private CRM workspace.
-- Preserve the former shared workspace for the first active administrator.

create table if not exists public.private_workspace_data (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.private_workspace_data enable row level security;

drop policy if exists "Users can read own private workspace" on public.private_workspace_data;
create policy "Users can read own private workspace"
  on public.private_workspace_data for select to authenticated
  using (owner_id = auth.uid() and public.is_active_workspace_user());

drop policy if exists "Users can create own private workspace" on public.private_workspace_data;
create policy "Users can create own private workspace"
  on public.private_workspace_data for insert to authenticated
  with check (owner_id = auth.uid() and updated_by = auth.uid() and public.is_active_workspace_user());

drop policy if exists "Users can update own private workspace" on public.private_workspace_data;
create policy "Users can update own private workspace"
  on public.private_workspace_data for update to authenticated
  using (owner_id = auth.uid() and public.is_active_workspace_user())
  with check (owner_id = auth.uid() and updated_by = auth.uid() and public.is_active_workspace_user());

grant select, insert, update on public.private_workspace_data to authenticated;

-- Copy the former shared records into the first active admin's private workspace.
insert into public.private_workspace_data (owner_id, data, updated_at, updated_by)
select admin.id, shared.data, shared.updated_at, admin.id
from public.workspace_data as shared
cross join lateral (
  select id
  from public.profiles
  where role = 'admin' and active = true
  order by created_at, id
  limit 1
) as admin
where shared.id = 'main'
on conflict (owner_id) do nothing;

-- Keep the legacy row as a service-role-only backup; signed-in employees must
-- access workspace data exclusively through the owner-checked table above.
drop policy if exists "Authenticated employees can read workspace data" on public.workspace_data;
drop policy if exists "Authenticated employees can add workspace data" on public.workspace_data;
drop policy if exists "Authenticated employees can update workspace data" on public.workspace_data;
revoke all on public.workspace_data from anon, authenticated;
