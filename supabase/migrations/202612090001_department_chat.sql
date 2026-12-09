-- Department rooms and private one-to-one chats.
create table if not exists public.department_chat_conversations (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('marketing', 'sales', 'finance')),
  kind text not null check (kind in ('room', 'direct')),
  participant_low uuid references public.profiles(id) on delete cascade,
  participant_high uuid references public.profiles(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint department_chat_participants_check check (
    (kind = 'room' and participant_low is null and participant_high is null)
    or (kind = 'direct' and participant_low is not null and participant_high is not null and participant_low < participant_high)
  )
);

create unique index if not exists department_chat_one_room_per_department
  on public.department_chat_conversations (department) where kind = 'room';
create unique index if not exists department_chat_unique_direct_pair
  on public.department_chat_conversations (department, participant_low, participant_high) where kind = 'direct';
create index if not exists department_chat_conversations_department_idx
  on public.department_chat_conversations (department, created_at desc);

create table if not exists public.department_chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.department_chat_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists department_chat_messages_conversation_idx
  on public.department_chat_messages (conversation_id, created_at desc);

insert into public.department_chat_conversations (department, kind, created_by)
select d.department, 'room', p.id
from (values ('marketing'), ('sales'), ('finance')) as d(department)
cross join lateral (
  select id from public.profiles where active = true order by created_at, id limit 1
) as p
where p.id is not null
on conflict (department) where kind = 'room' do nothing;

create or replace function public.can_read_department_chat(target_department text, target_kind text, low_id uuid, high_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid() and viewer.active = true
      and (
        viewer.role in ('super_admin', 'admin')
        or (
          viewer.department = target_department
          and (target_kind = 'room' or viewer.id = low_id or viewer.id = high_id)
        )
      )
  );
$$;

create or replace function public.can_write_department_chat(target_department text, target_kind text, low_id uuid, high_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles viewer
    where viewer.id = auth.uid() and viewer.active = true
      and viewer.department = target_department
      and (
        target_kind = 'room'
        or (
          (viewer.id = low_id or viewer.id = high_id)
          and exists (select 1 from public.profiles low_person where low_person.id = low_id and low_person.active = true and low_person.department = target_department)
          and exists (select 1 from public.profiles high_person where high_person.id = high_id and high_person.active = true and high_person.department = target_department)
        )
      )
  );
$$;

revoke all on function public.can_read_department_chat(text, text, uuid, uuid) from public;
revoke all on function public.can_write_department_chat(text, text, uuid, uuid) from public;
grant execute on function public.can_read_department_chat(text, text, uuid, uuid) to authenticated;
grant execute on function public.can_write_department_chat(text, text, uuid, uuid) to authenticated;

alter table public.department_chat_conversations enable row level security;
alter table public.department_chat_messages enable row level security;

drop policy if exists "Department chat conversations are scoped" on public.department_chat_conversations;
create policy "Department chat conversations are scoped"
  on public.department_chat_conversations for select to authenticated
  using (public.can_read_department_chat(department, kind, participant_low, participant_high));
drop policy if exists "Department members create direct conversations" on public.department_chat_conversations;
create policy "Department members create direct conversations"
  on public.department_chat_conversations for insert to authenticated
  with check (
    created_by = auth.uid()
    and public.can_write_department_chat(department, kind, participant_low, participant_high)
  );

drop policy if exists "Messages visible in authorized conversations" on public.department_chat_messages;
create policy "Messages visible in authorized conversations"
  on public.department_chat_messages for select to authenticated
  using (exists (
    select 1 from public.department_chat_conversations c
    where c.id = conversation_id
      and public.can_read_department_chat(c.department, c.kind, c.participant_low, c.participant_high)
  ));
drop policy if exists "Department members send messages" on public.department_chat_messages;
create policy "Department members send messages"
  on public.department_chat_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.department_chat_conversations c
      where c.id = conversation_id
        and public.can_write_department_chat(c.department, c.kind, c.participant_low, c.participant_high)
    )
  );

grant select, insert on public.department_chat_conversations to authenticated;
grant select, insert on public.department_chat_messages to authenticated;
