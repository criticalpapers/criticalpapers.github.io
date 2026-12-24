-- Execute no SQL Editor do projeto existente. Não contém credenciais.
-- Pode ser reexecutado; não altera os dados de leitura existentes.
begin;
create table if not exists public.cp_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  last_edition text not null default '',
  last_menno text not null default '',
  updated_at timestamptz not null default now(),
  test_requested_at timestamptz,
  test_sent_at timestamptz
);
create index if not exists cp_push_user_idx on public.cp_push_subscriptions(user_id);
alter table public.cp_push_subscriptions enable row level security;
revoke all on public.cp_push_subscriptions from public, anon, authenticated;

create table if not exists public.cp_push_dispatch_auth (
  singleton boolean primary key default true check(singleton),
  token_sha256 text not null check(token_sha256 ~ '^[0-9a-f]{64}$')
);
alter table public.cp_push_dispatch_auth enable row level security;
revoke all on public.cp_push_dispatch_auth from public, anon, authenticated;

create or replace function public.cp_push_register(p_endpoint text, p_p256dh text, p_auth text, p_edition text, p_menno text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); existing uuid;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_endpoint is null or length(p_endpoint)>2048 or p_endpoint !~ '^https://(([a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)/[^[:space:]#]+$'
    or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
    or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    or p_edition is null or p_edition !~ '^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$'
    or p_menno is null or p_menno !~ '^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$'
  then raise exception 'invalid subscription'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select user_id into existing from public.cp_push_subscriptions where endpoint=p_endpoint;
  if existing is not null and existing<>uid then return false; end if;
  if existing is null and (select count(*) from public.cp_push_subscriptions where user_id=uid)>=8 then
    raise exception 'device limit'; end if;
  insert into public.cp_push_subscriptions(user_id,endpoint,p256dh,auth_key,last_edition,last_menno)
  values(uid,p_endpoint,p_p256dh,p_auth,p_edition,p_menno)
  on conflict(endpoint) do update set p256dh=excluded.p256dh, auth_key=excluded.auth_key, updated_at=now()
  where cp_push_subscriptions.user_id=uid;
  return found;
end $$;
create or replace function public.cp_push_status(p_endpoint text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.cp_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint)
$$;
create or replace function public.cp_push_unregister(p_endpoint text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  delete from public.cp_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint;
  return true;
end $$;
-- Teste opt-in, limitado a uma solicitação por aparelho a cada 24 h.
create or replace function public.cp_push_request_test(p_endpoint text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.cp_push_subscriptions set test_requested_at=now()
    where user_id=auth.uid() and endpoint=p_endpoint
      and (test_requested_at is null or test_requested_at<now()-interval '24 hours');
  return found;
end $$;
-- A credencial do despachante NÃO tem acesso a outras tabelas ou serviços.
create or replace function public.cp_push_fetch(p_token text,p_kind text,p_edition text,p_after uuid,p_limit integer)
returns table(id uuid,endpoint text,p256dh text,auth_key text) language plpgsql security definer set search_path='' as $$
begin
  if p_token is null or length(p_token)<>43 or not exists(
    select 1 from public.cp_push_dispatch_auth where token_sha256=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')),'hex')
  ) then raise exception 'denied' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('edicao','menno','teste') or p_edition is null or p_edition !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid dispatch'; end if;
  return query select s.id,s.endpoint,s.p256dh,s.auth_key from public.cp_push_subscriptions s
    where (p_after is null or s.id>p_after)
      and ((p_kind='edicao' and s.last_edition<p_edition) or (p_kind='menno' and s.last_menno<p_edition)
        or (p_kind='teste' and s.test_requested_at is not null and (s.test_sent_at is null or s.test_sent_at<s.test_requested_at)))
    order by s.id limit least(greatest(coalesce(p_limit,50),1),100);
end $$;
create or replace function public.cp_push_ack(p_token text,p_kind text,p_edition text,p_id uuid,p_result text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_token is null or length(p_token)<>43 or not exists(
    select 1 from public.cp_push_dispatch_auth where token_sha256=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')),'hex')
  ) then raise exception 'denied' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('edicao','menno','teste') or p_edition is null or p_edition !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid dispatch'; end if;
  if p_result='expired' then delete from public.cp_push_subscriptions where id=p_id;
  elsif p_result='sent' then
    update public.cp_push_subscriptions set
      last_edition=case when p_kind='edicao' then greatest(last_edition,p_edition) else last_edition end,
      last_menno=case when p_kind='menno' then greatest(last_menno,p_edition) else last_menno end,
      test_sent_at=case when p_kind='teste' then now() else test_sent_at end
    where id=p_id;
  else raise exception 'invalid result'; end if;
  return true;
end $$;
revoke all on function public.cp_push_register(text,text,text,text,text),public.cp_push_status(text),public.cp_push_unregister(text),public.cp_push_request_test(text) from public,anon,authenticated;
grant execute on function public.cp_push_register(text,text,text,text,text),public.cp_push_status(text),public.cp_push_unregister(text),public.cp_push_request_test(text) to authenticated;
revoke all on function public.cp_push_fetch(text,text,text,uuid,integer),public.cp_push_ack(text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.cp_push_fetch(text,text,text,uuid,integer),public.cp_push_ack(text,text,text,uuid,text) to anon;
commit;
