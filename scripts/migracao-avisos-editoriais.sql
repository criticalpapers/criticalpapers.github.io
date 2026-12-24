-- Avisos editoriais e lembrete semanal. Execute depois de migracao-notificacoes.sql.
-- Idempotente: conserva as inscrições e credenciais existentes, sem reenviar publicações antigas.
begin;
alter table public.cp_push_subscriptions
  add column if not exists last_commentary text not null default to_char((now() at time zone 'America/Bahia')::date,'YYYY-MM-DD'),
  add column if not exists last_study_reminder text not null default to_char((now() at time zone 'America/Bahia')::date,'YYYY-MM-DD');
-- Leitores já inscritos conservam a escolha original; o administrador pediu o novo lembrete.
-- Novas inscrições recebem o aviso semanal expressamente descrito no app, com opção de desligar.
do $$
begin
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='cp_push_subscriptions' and column_name='study_enabled') then
    alter table public.cp_push_subscriptions add column study_enabled boolean not null default false;
    update public.cp_push_subscriptions s set study_enabled=true where exists(select 1 from public.reader_admins a where a.user_id=s.user_id);
    alter table public.cp_push_subscriptions alter column study_enabled set default true;
  end if;
end $$;
create or replace function public.cp_push_register_v2(p_endpoint text, p_p256dh text, p_auth text, p_edition text, p_menno text, p_commentary text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); existing uuid;
begin
  if uid is null then raise exception 'authentication required' using errcode='42501'; end if;
  if p_endpoint is null or length(p_endpoint)>2048 or p_endpoint !~ '^https://(([a-z0-9-]+\.)*push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)/[^[:space:]#]+$'
    or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
    or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{22}$'
    or p_edition is null or p_edition !~ '^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$'
    or p_menno is null or p_menno !~ '^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$'
    or p_commentary is null or p_commentary !~ '^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$'
  then raise exception 'invalid subscription'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text, 0));
  select user_id into existing from public.cp_push_subscriptions where endpoint=p_endpoint;
  if existing is not null and existing<>uid then return false; end if;
  if existing is null and (select count(*) from public.cp_push_subscriptions where user_id=uid)>=8 then
    raise exception 'device limit'; end if;
  insert into public.cp_push_subscriptions(user_id,endpoint,p256dh,auth_key,last_edition,last_menno,last_commentary)
  values(uid,p_endpoint,p_p256dh,p_auth,p_edition,p_menno,p_commentary)
  on conflict(endpoint) do update set p256dh=excluded.p256dh, auth_key=excluded.auth_key, updated_at=now()
  where cp_push_subscriptions.user_id=uid;
  return found;
end $$;
create or replace function public.cp_push_study_status(p_endpoint text)
returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select study_enabled from public.cp_push_subscriptions where user_id=auth.uid() and endpoint=p_endpoint),false)
$$;
create or replace function public.cp_push_set_study(p_endpoint text,p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_enabled is null then raise exception 'invalid preference' using errcode='42501'; end if;
  update public.cp_push_subscriptions set study_enabled=p_enabled,
    last_study_reminder=case when p_enabled and not study_enabled then greatest(last_study_reminder,pg_catalog.to_char((now() at time zone 'America/Bahia')::date,'YYYY-MM-DD')) else last_study_reminder end
    where user_id=auth.uid() and endpoint=p_endpoint;
  return found;
end $$;
create or replace function public.cp_push_fetch(p_token text,p_kind text,p_edition text,p_after uuid,p_limit integer)
returns table(id uuid,endpoint text,p256dh text,auth_key text) language plpgsql security definer set search_path='' as $$
begin
  if p_token is null or length(p_token)<>43 or not exists(
    select 1 from public.cp_push_dispatch_auth where token_sha256=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')),'hex')
  ) then raise exception 'denied' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('edicao','menno','comentario','lembrete','teste') or p_edition is null or p_edition !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid dispatch'; end if;
  return query select s.id,s.endpoint,s.p256dh,s.auth_key from public.cp_push_subscriptions s
    where (p_after is null or s.id>p_after)
      and ((p_kind='edicao' and s.last_edition<p_edition) or (p_kind='menno' and s.last_menno<p_edition)
        or (p_kind='comentario' and s.last_commentary<p_edition)
        or (p_kind='lembrete' and s.study_enabled and s.last_study_reminder<p_edition)
        or (p_kind='teste' and s.test_requested_at is not null and (s.test_sent_at is null or s.test_sent_at<s.test_requested_at)))
    order by s.id limit least(greatest(coalesce(p_limit,50),1),100);
end $$;
create or replace function public.cp_push_ack(p_token text,p_kind text,p_edition text,p_id uuid,p_result text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_token is null or length(p_token)<>43 or not exists(
    select 1 from public.cp_push_dispatch_auth where token_sha256=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8')),'hex')
  ) then raise exception 'denied' using errcode='42501'; end if;
  if p_kind is null or p_kind not in ('edicao','menno','comentario','lembrete','teste') or p_edition is null or p_edition !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'invalid dispatch'; end if;
  if p_result='expired' then delete from public.cp_push_subscriptions where id=p_id;
  elsif p_result='sent' then
    update public.cp_push_subscriptions set
      last_edition=case when p_kind='edicao' then greatest(last_edition,p_edition) else last_edition end,
      last_menno=case when p_kind='menno' then greatest(last_menno,p_edition) else last_menno end,
      last_commentary=case when p_kind='comentario' then greatest(last_commentary,p_edition) else last_commentary end,
      last_study_reminder=case when p_kind='lembrete' then greatest(last_study_reminder,p_edition) else last_study_reminder end,
      test_sent_at=case when p_kind='teste' then now() else test_sent_at end
    where id=p_id;
  else raise exception 'invalid result'; end if;
  return true;
end $$;
revoke all on function public.cp_push_register_v2(text,text,text,text,text,text),public.cp_push_study_status(text),public.cp_push_set_study(text,boolean) from public,anon,authenticated;
grant execute on function public.cp_push_register_v2(text,text,text,text,text,text),public.cp_push_study_status(text),public.cp_push_set_study(text,boolean) to authenticated;
revoke all on function public.cp_push_fetch(text,text,text,uuid,integer),public.cp_push_ack(text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.cp_push_fetch(text,text,text,uuid,integer),public.cp_push_ack(text,text,text,uuid,text) to anon;
commit;
