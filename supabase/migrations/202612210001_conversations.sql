-- Run via the Supabase SQL editor or CLI after creating a project.
-- RLS is essential: users must never see another user's conversation.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  model_choice text not null default 'google' check (model_choice in ('google','openai')),
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_message_size check (pg_column_size(messages) < 500000)
);

create index if not exists conversations_owner_updated_idx
  on public.conversations(owner_id, updated_at desc);
alter table public.conversations enable row level security;

create policy "owner can select conversations" on public.conversations
  for select to authenticated using (auth.uid() = owner_id);
create policy "owner can insert conversations" on public.conversations
  for insert to authenticated with check (auth.uid() = owner_id);
create policy "owner can update conversations" on public.conversations
  for update to authenticated using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
create policy "owner can delete conversations" on public.conversations
  for delete to authenticated using (auth.uid() = owner_id);

-- Hardening: the anonymous role has no access to conversations.
revoke all on public.conversations from anon;
grant select, insert, update, delete on public.conversations to authenticated;
