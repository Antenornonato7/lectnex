-- Teste dos proventos automáticos (migração 0027): a mesma parcela não entra duas vezes e o que foi apagado fica no histórico de quem apagou.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_proventos.sql. Qualquer falha aborta com erro.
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
\i supabase/migrations/0027_proventos_automaticos.sql
\i supabase/migrations/0027_proventos_automaticos.sql

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;

-- 1. o dono lança o mesmo provento duas vezes (dois aparelhos abertos)
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_carteiras (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Demo'), ('aaaaaaaa-0000-0000-0000-000000000002', 'Demo 2');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000001', 'HGLG11', 'fii');
insert into public.pro_movimentacoes (id, carteira_id, ativo_id, data, tipo, valor, origem, evento) values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-14', 'rendimento', 11.70, 'automatico', 'rendimento|2026-11-30|2026-12-14');
select pg_temp.espera_erro($q$insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor, origem, evento) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-14', 'rendimento', 12, 'automatico', 'rendimento|2026-11-30|2026-12-14')$q$, 'a mesma parcela duas vezes na mesma carteira');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor, origem, evento) values ('aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-14', 'rendimento', 5.85, 'automatico', 'rendimento|2026-11-30|2026-12-14');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-11-16', 'rendimento', 10), ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-10-15', 'rendimento', 10);
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '4', 'outra carteira e lançamentos à mão (sem evento) entram normalmente');
select pg_temp.espera_erro($q$insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor, origem) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-09-14', 'rendimento', 12, 'qualquer')$q$, 'origem desconhecida');
-- 2. corrige (mantém a chave) e apaga: a chave fica no histórico, que é o que impede de voltar
update public.pro_movimentacoes set valor = 11.68, origem = 'manual' where id = 'cccccccc-0000-0000-0000-000000000001';
select pg_temp.espera($q$select evento from public.pro_movimentacoes where id = 'cccccccc-0000-0000-0000-000000000001'$q$, 'rendimento|2026-11-30|2026-12-14', 'corrigido continua com a chave');
delete from public.pro_movimentacoes where id = 'cccccccc-0000-0000-0000-000000000001';
select pg_temp.espera($q$select antes->>'evento' from public.pro_mov_historico where acao = 'delete' and antes->>'evento' is not null$q$, 'rendimento|2026-11-30|2026-12-14', 'apagado fica no histórico com a chave');
reset role;
-- 3. ela não vê nem altera nada disso, e pode ter a mesma parcela na conta dela
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '0', 'ela não vê os proventos do dono');
select pg_temp.espera('select count(*)::text from public.pro_mov_historico', '0', 'ela não vê o histórico do dono');
insert into public.pro_carteiras (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000005', 'Dela');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000005', 'HGLG11', 'fii');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor, origem, evento) values ('aaaaaaaa-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000005', '2026-12-14', 'rendimento', 1.17, 'automatico', 'rendimento|2026-11-30|2026-12-14');
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '1', 'ela tem o próprio provento');
reset role;
do $$ begin raise notice 'TODOS OS TESTES DOS PROVENTOS NO BANCO PASSARAM'; end $$;
