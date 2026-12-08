create table if not exists public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  approver_id uuid not null references public.profiles(id) on delete restrict,
  department text not null check (department in ('marketing', 'sales', 'finance')),
  request_type text not null check (request_type in ('discount', 'expense', 'budget')),
  title text not null check (char_length(title) between 2 and 180),
  amount numeric(14, 2) check (amount is null or amount >= 0),
  details text not null default '' check (char_length(details) <= 4000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_note text not null default '' check (char_length(decision_note) <= 2000),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists approval_requests_requester_created_idx
  on public.approval_requests (requester_id, created_at desc);
create index if not exists approval_requests_approver_status_idx
  on public.approval_requests (approver_id, status, created_at desc);
create index if not exists approval_requests_department_created_idx
  on public.approval_requests (department, created_at desc);

alter table public.approval_requests enable row level security;
drop policy if exists "Users can read approval requests in their scope" on public.approval_requests;
create policy "Users can read approval requests in their scope"
  on public.approval_requests for select to authenticated
  using (
    requester_id = auth.uid()
    or approver_id = auth.uid()
    or exists (
      select 1 from public.profiles viewer
      where viewer.id = auth.uid() and viewer.active = true
        and (
          viewer.role in ('super_admin', 'admin')
          or (viewer.role = 'department_head' and viewer.department = approval_requests.department)
        )
    )
  );
revoke all on public.approval_requests from anon, authenticated;
grant select on public.approval_requests to authenticated;
