-- Teste da migração 0028: as 3 funções internas (gatilhos) deixam de ser chamáveis por visitante ou por quem está logado,
-- e continuam funcionando quando um lançamento ou uma operação é gravada.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_funcoes.sql. Qualquer falha aborta com erro.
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
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'dono@gmail.com', now()), ('55555555-5555-5555-5555-555555555555', 'ela@gmail.com', now());
insert into auth.identities values ('11111111-1111-1111-1111-111111111111', 'google', '{"email":"dono@gmail.com","email_verified":true}'), ('55555555-5555-5555-5555-555555555555', 'google', '{"email":"ela@gmail.com","email_verified":true}');
insert into public.pro_autorizados values ('dono@gmail.com');
\i supabase/migrations/0023_segunda_conta.sql
insert into public.pro_autorizados (email) values ('ela@gmail.com');
\i supabase/migrations/0027_proventos_automaticos.sql

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;
create view pg_temp.abertas as select p.proname, r.rolname from pg_proc p cross join (values ('anon'), ('authenticated')) r(rolname)
    where p.pronamespace = 'public'::regnamespace and p.proname in ('lx_mov_checa_dono', 'lx_mov_historico', 'lx_trade_checa_sinal') and has_function_privilege(r.rolname, p.oid, 'execute');

-- 1. antes: abertas para os dois papéis (é o que o verificador do Supabase aponta); depois: nenhuma. Rodar de novo não dá erro.
select pg_temp.espera('select count(*)::text from pg_temp.abertas', '6', 'antes da 0028, permissões abertas (3 funções × 2 papéis)');
\i supabase/migrations/0028_fecha_funcoes_internas.sql
\i supabase/migrations/0028_fecha_funcoes_internas.sql
select pg_temp.espera('select count(*)::text from pg_temp.abertas', '0', 'depois da 0028, permissões abertas');
select pg_temp.espera($q$select count(*)::text from public.pro_migracoes where versao = '0028_fecha_funcoes_internas'$q$, '1', 'migração registrada uma vez');

-- 2. o dono grava como sempre: os gatilhos rodam mesmo sem a permissão
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_carteiras (id, nome) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Demo');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000001', 'PETR4', 'acao');
insert into public.pro_movimentacoes (id, carteira_id, ativo_id, data, tipo, quantidade, preco) values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-14', 'compra', 100, 30);
update public.pro_movimentacoes set preco = 31 where id = 'cccccccc-0000-0000-0000-000000000001';
delete from public.pro_movimentacoes where id = 'cccccccc-0000-0000-0000-000000000001';
select pg_temp.espera($q$select string_agg(acao, ',' order by id) from public.pro_mov_historico$q$, 'insert,update,delete', 'o histórico registra criar, mudar e apagar');
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values ('2026-12-14', 'WINZ26', 0.2, 'compra', 1, 130000, 130100);
select pg_temp.espera('select count(*)::text from public.pro_trades', '1', 'operação do diário é gravada');
select pg_temp.espera_erro($q$insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, sinal_id) values ('2026-12-14', 'WINZ26', 0.2, 'compra', 1, 130000, 130100, 'dddddddd-0000-0000-0000-000000000001')$q$, 'operação ligada a sinal que não é da pessoa');
select pg_temp.espera_erro('select public.lx_mov_historico()', 'dono chamando a função interna direto');
reset role;

-- 3. a outra pessoa continua barrada ao apontar para a carteira do dono
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera_erro($q$insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-12-14', 'compra', 1, 1)$q$, 'lançamento na carteira de outra pessoa');
reset role;
set role anon; select pg_temp.espera_erro('select public.lx_trade_checa_sinal()', 'visitante chamando a função interna'); reset role;
do $$ begin raise notice 'TODOS OS TESTES DAS FUNÇÕES INTERNAS PASSARAM'; end $$;
