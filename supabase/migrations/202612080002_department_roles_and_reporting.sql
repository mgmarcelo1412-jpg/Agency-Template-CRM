-- Department access and reporting relationships.
alter table public.profiles
  add column if not exists department text,
  add column if not exists reports_to uuid references public.profiles(id) on delete set null;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('super_admin', 'admin', 'department_head', 'employee'));

alter table public.profiles drop constraint if exists profiles_department_check;
alter table public.profiles
  add constraint profiles_department_check
  check (department is null or department in ('marketing', 'sales', 'finance'));

-- Promote the first existing administrator to the workspace owner role.
do $$
declare
  owner_id uuid;
begin
  select id into owner_id
  from public.profiles
  where role = 'super_admin'
  order by created_at, id
  limit 1;

  if owner_id is null then
    select id into owner_id
    from public.profiles
    where role = 'admin'
    order by created_at, id
    limit 1;

    if owner_id is not null then
      update public.profiles
      set role = 'super_admin', department = null, reports_to = null
      where id = owner_id;
    end if;
  end if;

  if owner_id is not null then
    update public.profiles
    set reports_to = owner_id, department = null
    where role = 'admin' and id <> owner_id and reports_to is null;
  end if;
end $$;

create or replace function public.is_workspace_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('super_admin', 'admin') and active = true
  );
$$;

create or replace function public.can_view_profile(target_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles as viewer
    where viewer.id = auth.uid() and viewer.active = true
      and (
        viewer.role in ('super_admin', 'admin')
        or viewer.id = target_id
        or (
          viewer.role = 'department_head'
          and exists (
            select 1 from public.profiles as report
            where report.id = target_id
              and report.active = true
              and report.department = viewer.department
          )
        )
      )
  );
$$;

create or replace function public.can_read_private_workspace(target_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles as viewer
    where viewer.id = auth.uid() and viewer.active = true
      and (
        viewer.id = target_owner
        or viewer.role in ('super_admin', 'admin')
        or (
          viewer.role = 'department_head'
          and exists (
            select 1 from public.profiles as report
            where report.id = target_owner
              and report.active = true
              and report.department = viewer.department
          )
        )
      )
  );
$$;

revoke all on function public.can_view_profile(uuid) from public;
revoke all on function public.can_read_private_workspace(uuid) from public;
grant execute on function public.can_view_profile(uuid) to authenticated;
grant execute on function public.can_read_private_workspace(uuid) to authenticated;

drop policy if exists "Users can read own profile or admins can read all" on public.profiles;
drop policy if exists "Users can read profiles in their reporting scope" on public.profiles;
create policy "Users can read profiles in their reporting scope"
  on public.profiles for select to authenticated
  using (public.can_view_profile(id));

drop policy if exists "Users can read own private workspace" on public.private_workspace_data;
drop policy if exists "Users can read workspaces in their reporting scope" on public.private_workspace_data;
create policy "Users can read workspaces in their reporting scope"
  on public.private_workspace_data for select to authenticated
  using (public.can_read_private_workspace(owner_id));

grant select on public.profiles to authenticated;
grant select on public.private_workspace_data to authenticated;
