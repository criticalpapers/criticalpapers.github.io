-- Dependências: reader_items, reader_statistics() e migração de notificações.
begin;
create table if not exists public.cp_reader_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key(user_id,day)
);
create index if not exists cp_activity_day_idx on public.cp_reader_activity(day);
alter table public.cp_reader_activity enable row level security;
revoke all on public.cp_reader_activity from public,anon,authenticated;
create or replace function public.cp_reader_activity_today()
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'denied' using errcode='42501'; end if;
  insert into public.cp_reader_activity values(auth.uid(), (now() at time zone 'America/Bahia')::date) on conflict do nothing;
  return true;
end $$;
-- Reutiliza a autorização do RPC administrativo existente, sem enviar informações por leitor.
create or replace function public.reader_statistics_v2()
returns jsonb language plpgsql security definer set search_path='' as $$
declare s jsonb; today date := (now() at time zone 'America/Bahia')::date;
begin
  if auth.uid() is null then return null; end if;
  s := to_jsonb(public.reader_statistics());
  if s is null or jsonb_typeof(s)<>'object' or not (s ? 'leitores') then return null; end if;
  -- A retenção de eventos diários é limitada a 90 dias.
  delete from public.cp_reader_activity where day<today-89;
  return s || jsonb_build_object(
    'ativos7',(select count(distinct user_id) from public.cp_reader_activity where day>=today-6),
    'ativos30',(select count(distinct user_id) from public.cp_reader_activity where day>=today-29),
    'aparelhos',(select count(*) from public.cp_push_subscriptions),
    'artigos_top',coalesce((select jsonb_agg(to_jsonb(q)) from
       (select item_id as id,count(distinct user_id) as leitores from public.reader_items
         where kind='lidos' and not deleted group by item_id having count(distinct user_id)>=3
         order by leitores desc,item_id limit 10) q),'[]'::jsonb),
    'questoes_top',coalesce((select jsonb_agg(to_jsonb(q)) from
       (select item_id as id,count(distinct user_id) as leitores,
         count(distinct user_id) filter(where case when jsonb_typeof(value->'erradas')='array' then jsonb_array_length(value->'erradas')>0 else false end) as erraram
         from public.reader_items where kind='questoes' and not deleted group by item_id having count(distinct user_id)>=3
         order by leitores desc,item_id limit 10) q),'[]'::jsonb),
    'edicoes',coalesce((select jsonb_agg(to_jsonb(q)) from
       (select left(item_id,10) as id,count(*) filter(where kind='lidos') as leituras,count(*) filter(where kind='questoes') as questoes,
         count(distinct user_id) as leitores from public.reader_items where kind in ('lidos','questoes') and not deleted
         and item_id ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' group by left(item_id,10) having count(distinct user_id)>=3
         order by id desc limit 12) q),'[]'::jsonb)
  );
end $$;
revoke all on function public.cp_reader_activity_today(),public.reader_statistics_v2() from public,anon,authenticated;
grant execute on function public.cp_reader_activity_today(),public.reader_statistics_v2() to authenticated;
commit;
