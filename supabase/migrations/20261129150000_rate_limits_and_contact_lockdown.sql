-- Rate limits kept in the database, so they work across every server instance.
create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from public, anon, authenticated;
grant all on public.rate_limits to service_role;

-- Returns true while the caller is under the limit.
create or replace function public.check_rate_limit(
  p_key text,
  p_max integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hits integer;
begin
  -- Now and then, remove old rows so the table stays small.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update
    set window_start = case
          when r.window_start < now() - make_interval(secs => p_window_seconds) then now()
          else r.window_start end,
        hits = case
          when r.window_start < now() - make_interval(secs => p_window_seconds) then 1
          else r.hits + 1 end
  returning r.hits into v_hits;

  return v_hits <= p_max;
end;
$$;

revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- Contact messages are now saved only by the server (with rate limit), not straight from the browser.
drop policy if exists contact_insert on public.contact_messages;
revoke insert on table public.contact_messages from anon, authenticated;

-- Safe to run more than once: drop the constraints first, then add them again.
alter table public.contact_messages
  drop constraint if exists contact_name_len,
  drop constraint if exists contact_email_len,
  drop constraint if exists contact_message_len;

alter table public.contact_messages
  add constraint contact_name_len check (char_length(name) <= 100) not valid,
  add constraint contact_email_len check (char_length(email) <= 200) not valid,
  add constraint contact_message_len check (char_length(message) <= 4000) not valid;