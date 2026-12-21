-- Teste do aviso de nova pessoa no Lectnex PRO (migração 0024): o dono recebe um aviso só no PRIMEIRO acesso dela.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_aviso_membro.sql. Qualquer falha aborta com erro.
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
\i supabase/migrations/0023_segunda_conta.sql

-- pg_net e Vault de mentira: cada chamada fica anotada em net.chamadas
create schema net; create schema vault;
create table net.chamadas (id serial, url text, headers jsonb, body jsonb);
create table net.falhar (sim boolean);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint
language plpgsql as $$ declare n bigint; begin
  if exists (select 1 from net.falhar where sim) then raise exception 'pg_net fora do ar'; end if;
  insert into net.chamadas (url, headers, body) values (url, headers, body) returning id into n; return n; end $$;
create view vault.decrypted_secrets as select 'lx_cron_resumo'::text as name, 'segredo-de-teste'::text as decrypted_secret;

\i supabase/migrations/0024_aviso_novo_membro.sql
\i supabase/migrations/0024_aviso_novo_membro.sql

insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'dono@gmail.com', now()),
                              ('55555555-5555-5555-5555-555555555555', 'ela@gmail.com', now()),
                              ('22222222-2222-2222-2222-222222222222', 'intruso@gmail.com', now());
insert into auth.identities values ('11111111-1111-1111-1111-111111111111', 'google', '{"email":"dono@gmail.com","email_verified":true}'),
                                  ('55555555-5555-5555-5555-555555555555', 'google', '{"email":"ela@gmail.com","email_verified":true}'),
                                  ('22222222-2222-2222-2222-222222222222', 'google', '{"email":"intruso@gmail.com","email_verified":true}');
insert into public.pro_autorizados (email, papel) values ('dono@gmail.com', 'dono'), ('ela@gmail.com', 'membro');

create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera(text, text, text) to anon, authenticated;
create function pg_temp.entra(uid text, ev text) returns text language plpgsql as $$
declare r boolean; begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, false);
  set local role authenticated; r := public.lx_registrar_acesso(ev, 'teste'); reset role; return r::text; end $$;
create function pg_temp.avisos() returns text language sql as $$ select count(*)::text from net.chamadas $$;

-- 1. o dono entra: nada de aviso
select pg_temp.espera('select pg_temp.entra(''11111111-1111-1111-1111-111111111111'', ''login'')', 'true', 'dono entra');
select pg_temp.espera('select pg_temp.avisos()', '0', 'login do dono não avisa');
-- 2. o intruso tenta: negado e sem aviso
select pg_temp.espera('select pg_temp.entra(''22222222-2222-2222-2222-222222222222'', ''login'')', 'false', 'intruso entra');
select pg_temp.espera('select pg_temp.avisos()', '0', 'intruso não avisa');
-- 3. ela entra pela primeira vez: um aviso, para a função certa, com o segredo do Vault e o tipo novo_membro
select pg_temp.espera('select pg_temp.entra(''55555555-5555-5555-5555-555555555555'', ''login'')', 'true', 'ela entra pela 1ª vez');
select pg_temp.espera('select pg_temp.avisos()', '1', 'primeiro acesso dela avisa');
select pg_temp.espera('select url from net.chamadas', 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal', 'chama a função do aviso');
select pg_temp.espera('select headers ->> ''x-lx-cron'' from net.chamadas', 'segredo-de-teste', 'usa o segredo do Vault');
select pg_temp.espera('select body ->> ''tipo'' from net.chamadas', 'novo_membro', 'tipo novo_membro');
select pg_temp.espera('select body::text from net.chamadas', '{"tipo": "novo_membro"}', 'nada dela vai no corpo além do tipo');
-- 4. ela volta (sessão, logout, novo login): nenhum aviso a mais
select pg_temp.espera('select pg_temp.entra(''55555555-5555-5555-5555-555555555555'', ''sessao'')', 'true', 'ela volta');
select pg_temp.espera('select pg_temp.entra(''55555555-5555-5555-5555-555555555555'', ''logout'')', 'true', 'ela sai');
select pg_temp.espera('select pg_temp.entra(''55555555-5555-5555-5555-555555555555'', ''login'')', 'true', 'ela entra de novo');
select pg_temp.espera('select pg_temp.avisos()', '1', 'só o primeiro acesso avisa');
-- 5. se o aviso falhar (pg_net fora do ar), o login de outra pessoa nova continua funcionando
insert into auth.users values ('66666666-6666-6666-6666-666666666666', 'outra@gmail.com', now());
insert into auth.identities values ('66666666-6666-6666-6666-666666666666', 'google', '{"email":"outra@gmail.com","email_verified":true}');
insert into public.pro_autorizados (email) values ('outra@gmail.com');
insert into net.falhar values (true);
select pg_temp.espera('select pg_temp.entra(''66666666-6666-6666-6666-666666666666'', ''login'')', 'true', 'login dela com pg_net fora do ar');
select pg_temp.espera('select count(*)::text from public.pro_acessos where user_id = ''66666666-6666-6666-6666-666666666666''', '1', 'acesso registrado mesmo sem aviso');
-- 6. ninguém de fora chama a função do gatilho
select pg_temp.espera('select has_function_privilege(''authenticated'', ''public.lx_aviso_novo_membro()'', ''execute'')::text', 'false', 'conta logada não executa o gatilho');
select pg_temp.espera('select has_function_privilege(''anon'', ''public.lx_aviso_novo_membro()'', ''execute'')::text', 'false', 'visitante não executa o gatilho');
select pg_temp.espera('select has_column_privilege(''service_role'', ''public.pro_autorizados'', ''papel'', ''select'')::text', 'true', 'função lê o papel de cada e-mail');
select pg_temp.espera('select has_column_privilege(''service_role'', ''public.pro_acessos'', ''quando'', ''select'')::text', 'true', 'função lê quando cada um entrou');
select pg_temp.espera('select has_column_privilege(''service_role'', ''public.pro_acessos'', ''navegador'', ''select'')::text', 'false', 'função não lê o navegador');
select pg_temp.espera('select has_table_privilege(''service_role'', ''public.pro_acessos'', ''insert'')::text', 'false', 'função não grava acessos');
select pg_temp.espera('select max(versao) from public.pro_migracoes', '0024_aviso_novo_membro', 'migração registrada');
do $$ begin raise notice 'TODOS os testes do aviso de nova pessoa passaram'; end $$;
