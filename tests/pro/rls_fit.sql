-- Teste do Lectnex Fit sincronizado (migração 0025): cada pessoa só lê e grava os próprios treinos.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_fit.sql. Qualquer falha aborta com erro.
\set ON_ERROR_STOP on
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create table auth.mfa_factors (id serial, user_id uuid, status text);
create table auth.identities (user_id uuid, provider text, identity_data jsonb);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema public to anon, authenticated;
-- as migrações que rodam fora do Supabase (0013, 0014, 0016 e 0017 usam cron/vault/net e não mexem em quem lê o quê)
\i supabase/migrations/0001_fundacao.sql
\i supabase/migrations/0002_so_google.sql
\i supabase/migrations/0003_patrimonio.sql
\i supabase/migrations/0004_avaliacao.sql
\i supabase/migrations/0005_renda_fixa.sql
\i supabase/migrations/0006_diario.sql
\i supabase/migrations/0007_mais_renda_fixa.sql
\i supabase/migrations/0008_sinais_tradingview.sql
\i supabase/migrations/0009_webhook_permissoes.sql
\i supabase/migrations/0010_indicador_lectnex.sql
\i supabase/migrations/0011_painel_lectnex.sql
\i supabase/migrations/0012_cnpj_fundo.sql
\i supabase/migrations/0015_indexador_igpm.sql
\i supabase/migrations/0018_trades_conta.sql
\i supabase/migrations/0019_ia.sql
\i supabase/migrations/0020_ia_rpc.sql
\i supabase/migrations/0021_ia_pregoes.sql
\i supabase/migrations/0022_site_notas.sql


insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'dono@gmail.com', now()),
                              ('55555555-5555-5555-5555-555555555555', 'ela@gmail.com', now()),
                              ('22222222-2222-2222-2222-222222222222', 'intruso@gmail.com', now());
insert into auth.identities values ('11111111-1111-1111-1111-111111111111', 'google', '{"email":"dono@gmail.com","email_verified":true}'),
                                  ('55555555-5555-5555-5555-555555555555', 'google', '{"email":"ela@gmail.com","email_verified":true}'),
                                  ('22222222-2222-2222-2222-222222222222', 'google', '{"email":"intruso@gmail.com","email_verified":true}');
insert into public.pro_autorizados values ('dono@gmail.com');
\i supabase/migrations/0023_segunda_conta.sql
insert into public.pro_autorizados (email) values ('ela@gmail.com');
\i supabase/migrations/0025_fit_sincronizar.sql
\i supabase/migrations/0025_fit_sincronizar.sql

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;

-- 1. o dono grava a rotina e dois treinos, como o app faz (upsert)
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.fit_dados (user_id, dados) values ('11111111-1111-1111-1111-111111111111', '{"upd":1,"plan":{"next":0}}')
    on conflict (user_id) do update set dados = excluded.dados;
insert into public.fit_dados (user_id, dados) values ('11111111-1111-1111-1111-111111111111', '{"upd":2,"plan":{"next":1}}')
    on conflict (user_id) do update set dados = excluded.dados;
insert into public.fit_sessoes (user_id, id, dados, atualizado_em) values ('11111111-1111-1111-1111-111111111111', 's1', '{"name":"A"}', '2000-01-01'),
                                                                         ('11111111-1111-1111-1111-111111111111', 's2', '{"name":"B"}', '2000-01-01')
    on conflict (user_id, id) do update set dados = excluded.dados, apagado = excluded.apagado;
select pg_temp.espera('select dados->>''upd'' from public.fit_dados', '2', 'dono lê a rotina mais nova');
select pg_temp.espera('select count(*)::text from public.fit_sessoes', '2', 'dono lê os dois treinos');
select pg_temp.espera('select (min(atualizado_em) > now() - interval ''1 minute'')::text from public.fit_sessoes', 'true', 'hora mandada pelo aparelho é trocada pela do servidor');
update public.fit_sessoes set apagado = true, dados = null where id = 's2';
select pg_temp.espera('select count(*)::text from public.fit_sessoes where apagado', '1', 'dono apaga um treino (fica marcado para o outro aparelho)');
select pg_temp.espera_erro('delete from public.fit_sessoes', 'apagar linha de verdade pelo app');
select pg_temp.espera_erro('insert into public.fit_sessoes (user_id, id, dados) values (''55555555-5555-5555-5555-555555555555'', ''x'', ''{}'')', 'dono grava treino na conta dela');
select pg_temp.espera_erro('insert into public.fit_sessoes (id, dados) values (''grande'', jsonb_build_object(''x'', repeat(md5(random()::text), 4000)))', 'treino gigante');
reset role;

-- 2. ela (membro) tem a área dela e não alcança nada do dono
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.fit_dados', '0', 'ela não vê a rotina do dono');
select pg_temp.espera('select count(*)::text from public.fit_sessoes', '0', 'ela não vê os treinos do dono');
select pg_temp.espera('with u as (update public.fit_sessoes set apagado = true returning 1) select count(*)::text from u', '0', 'ela não muda treino do dono');
select pg_temp.espera('with u as (update public.fit_dados set dados = ''{}'' returning 1) select count(*)::text from u', '0', 'ela não muda a rotina do dono');
select pg_temp.espera_erro('insert into public.fit_dados (user_id, dados) values (''11111111-1111-1111-1111-111111111111'', ''{}'') on conflict (user_id) do update set dados = excluded.dados', 'ela sobrescreve a rotina do dono');
select pg_temp.espera_erro('insert into public.fit_sessoes (user_id, id, dados) values (''11111111-1111-1111-1111-111111111111'', ''s1'', ''{}'') on conflict (user_id, id) do update set dados = excluded.dados', 'ela sobrescreve um treino do dono');
insert into public.fit_dados (dados) values ('{"upd":5}');
insert into public.fit_sessoes (id, dados) values ('s1', '{"name":"dela"}');
select pg_temp.espera('select count(*)::text from public.fit_sessoes', '1', 'ela grava e lê o treino dela (mesmo id do dono, sem conflito)');
reset role;

-- 3. quem não está autorizado não lê nem grava
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.fit_sessoes', '0', 'intruso não vê treinos');
select pg_temp.espera_erro('insert into public.fit_sessoes (id, dados) values (''z'', ''{}'')', 'intruso grava treino');
select pg_temp.espera_erro('insert into public.fit_dados (dados) values (''{}'')', 'intruso grava rotina');
reset role;

-- 4. visitante anônimo
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.fit_sessoes', 'anônimo lê treinos');
select pg_temp.espera_erro('select count(*) from public.fit_dados', 'anônimo lê rotina');
reset role;

-- 5. conferência final como administrador: o dono continua com os dele, intactos
select pg_temp.espera('select string_agg(id || ''='' || coalesce(dados->>''name'', ''apagado''), '','' order by id) from public.fit_sessoes where user_id = ''11111111-1111-1111-1111-111111111111''', 's1=A,s2=apagado', 'treinos do dono intactos');
\echo TODOS OS TESTES DE SEGURANÇA PASSARAM
