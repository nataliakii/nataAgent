-- Atomic per-user daily allowance. Quota enforced by a SECURITY DEFINER
-- function; never accept the user ID or quota ceiling from client input.
create table if not exists public.chat_daily_quota (
  owner_id uuid not null references auth.users(id) on delete cascade,
  quota_day date not null,
  used integer not null check (used >= 0),
  primary key (owner_id, quota_day)
);
alter table public.chat_daily_quota enable row level security;
revoke all on public.chat_daily_quota from public, anon, authenticated;

create or replace function public.consume_chat_quota()
returns boolean language plpgsql security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  updated_count integer;
begin
  if current_user_id is null then
    return false;
  end if;
  insert into public.chat_daily_quota (owner_id, quota_day, used)
  values (current_user_id, (now() at time zone 'UTC')::date, 1)
  on conflict (owner_id, quota_day) do update
    set used = public.chat_daily_quota.used + 1
    where public.chat_daily_quota.used < 30
  returning used into updated_count;
  return updated_count is not null;
end;
$$;
revoke all on function public.consume_chat_quota() from public, anon;
grant execute on function public.consume_chat_quota() to authenticated;
