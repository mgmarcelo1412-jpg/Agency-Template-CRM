-- Separate invoices, expenses, and client retainers from general CRM JSON.
-- The copy runs before the old JSON fields are cleared so existing values are
-- preserved in the protected table. The migration is safe to re-run.
create table if not exists public.finance_workspace_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('invoice', 'expense', 'client')),
  record_id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  primary key (owner_id, record_type, record_id)
);

create or replace function public.can_read_finance_workspace(target_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles as viewer
    where viewer.id = auth.uid() and viewer.active = true
      and (
        viewer.role in ('super_admin', 'admin')
        or (
          viewer.department = 'finance'
          and (
            viewer.id = target_owner
            or (
              viewer.role = 'department_head'
              and exists (
                select 1 from public.profiles as owner
                where owner.id = target_owner and owner.active = true and owner.department = 'finance'
              )
            )
          )
        )
      )
  );
$$;

create or replace function public.can_manage_finance_workspace(target_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles as viewer
    where viewer.id = auth.uid() and viewer.active = true
      and (
        viewer.role in ('super_admin', 'admin')
        or (
          viewer.department = 'finance'
          and (
            viewer.id = target_owner
            or (
              viewer.role = 'department_head'
              and exists (
                select 1 from public.profiles as owner
                where owner.id = target_owner and owner.active = true and owner.department = 'finance'
              )
            )
          )
        )
      )
  );
$$;

revoke all on function public.can_read_finance_workspace(uuid) from public;
revoke all on function public.can_manage_finance_workspace(uuid) from public;
grant execute on function public.can_read_finance_workspace(uuid) to authenticated;
grant execute on function public.can_manage_finance_workspace(uuid) to authenticated;

alter table public.finance_workspace_records enable row level security;
drop policy if exists "Finance scope can read finance records" on public.finance_workspace_records;
create policy "Finance scope can read finance records"
  on public.finance_workspace_records for select to authenticated
  using (public.can_read_finance_workspace(owner_id));
drop policy if exists "Finance scope can create finance records" on public.finance_workspace_records;
create policy "Finance scope can create finance records"
  on public.finance_workspace_records for insert to authenticated
  with check (public.can_manage_finance_workspace(owner_id) and updated_by = auth.uid());
drop policy if exists "Finance scope can update finance records" on public.finance_workspace_records;
create policy "Finance scope can update finance records"
  on public.finance_workspace_records for update to authenticated
  using (public.can_manage_finance_workspace(owner_id))
  with check (public.can_manage_finance_workspace(owner_id) and updated_by = auth.uid());
drop policy if exists "Finance scope can delete finance records" on public.finance_workspace_records;
create policy "Finance scope can delete finance records"
  on public.finance_workspace_records for delete to authenticated
  using (public.can_manage_finance_workspace(owner_id));
grant select, insert, update, delete on public.finance_workspace_records to authenticated;
revoke all on public.finance_workspace_records from anon;

-- Preserve the finance values in the new table, keyed to their original user.
insert into public.finance_workspace_records (owner_id, record_type, record_id, data, updated_by)
select workspace.owner_id, 'invoice', item->>'id', item, workspace.owner_id
from public.private_workspace_data as workspace
cross join lateral jsonb_array_elements(coalesce(workspace.data->'invoices', '[]'::jsonb)) as item
where coalesce(item->>'id', '') <> ''
on conflict (owner_id, record_type, record_id) do update set data = excluded.data, updated_at = now();

insert into public.finance_workspace_records (owner_id, record_type, record_id, data, updated_by)
select workspace.owner_id, 'expense', item->>'id', item, workspace.owner_id
from public.private_workspace_data as workspace
cross join lateral jsonb_array_elements(coalesce(workspace.data->'expenses', '[]'::jsonb)) as item
where coalesce(item->>'id', '') <> ''
on conflict (owner_id, record_type, record_id) do update set data = excluded.data, updated_at = now();

insert into public.finance_workspace_records (owner_id, record_type, record_id, data, updated_by)
select workspace.owner_id, 'client', item->>'id', jsonb_build_object('retainer', item->'retainer'), workspace.owner_id
from public.private_workspace_data as workspace
cross join lateral jsonb_array_elements(coalesce(workspace.data->'clients', '[]'::jsonb)) as item
where coalesce(item->>'id', '') <> '' and item ? 'retainer'
on conflict (owner_id, record_type, record_id) do update set data = excluded.data, updated_at = now();

-- Only after the protected copies exist, remove those fields from broad workspace JSON.
update public.private_workspace_data as workspace
set data = jsonb_set(
  jsonb_set(
    jsonb_set(workspace.data, '{invoices}', '[]'::jsonb, true),
    '{expenses}', '[]'::jsonb, true
  ),
  '{clients}',
  coalesce((
    select jsonb_agg(client - 'retainer')
    from jsonb_array_elements(coalesce(workspace.data->'clients', '[]'::jsonb)) as client
  ), '[]'::jsonb),
  true
)
where jsonb_array_length(coalesce(workspace.data->'invoices', '[]'::jsonb)) > 0
   or jsonb_array_length(coalesce(workspace.data->'expenses', '[]'::jsonb)) > 0
   or exists (
     select 1 from jsonb_array_elements(coalesce(workspace.data->'clients', '[]'::jsonb)) as client
     where client ? 'retainer'
   );
