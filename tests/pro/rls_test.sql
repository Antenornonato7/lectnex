-- Teste das regras de segurança do Lectnex PRO num Postgres local que imita o Supabase (auth.uid, auth.jwt, papéis).
-- Rodado por tests/pro/rls.sh. Qualquer falha aborta com erro.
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
\i supabase/migrations/0001_fundacao.sql
\i supabase/migrations/0002_so_google.sql
\i supabase/migrations/0003_patrimonio.sql
\i supabase/migrations/0003_patrimonio.sql
\i supabase/migrations/0004_avaliacao.sql
\i supabase/migrations/0004_avaliacao.sql
\i supabase/migrations/0005_renda_fixa.sql
\i supabase/migrations/0005_renda_fixa.sql
\i supabase/migrations/0006_diario.sql
\i supabase/migrations/0006_diario.sql
\i supabase/migrations/0007_mais_renda_fixa.sql
\i supabase/migrations/0007_mais_renda_fixa.sql
\i supabase/migrations/0008_sinais_tradingview.sql
\i supabase/migrations/0008_sinais_tradingview.sql
\i supabase/migrations/0009_webhook_permissoes.sql
\i supabase/migrations/0009_webhook_permissoes.sql
\i supabase/migrations/0010_indicador_lectnex.sql
\i supabase/migrations/0010_indicador_lectnex.sql
\i supabase/migrations/0011_painel_lectnex.sql
\i supabase/migrations/0011_painel_lectnex.sql
\i supabase/migrations/0012_cnpj_fundo.sql
\i supabase/migrations/0012_cnpj_fundo.sql
-- dono, intruso e e-mail não confirmado
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'Dono@Gmail.com', now()),
                              ('22222222-2222-2222-2222-222222222222', 'intruso@gmail.com', now()),
                              ('33333333-3333-3333-3333-333333333333', 'naoconf@gmail.com', null);
insert into public.pro_autorizados values ('dono@gmail.com'), ('naoconf@gmail.com'), ('falso@gmail.com');
insert into auth.identities values ('11111111-1111-1111-1111-111111111111', 'google', '{"email":"dono@gmail.com","email_verified":true}'),
                                  ('22222222-2222-2222-2222-222222222222', 'google', '{"email":"intruso@gmail.com","email_verified":true}'),
                                  ('33333333-3333-3333-3333-333333333333', 'google', '{"email":"naoconf@gmail.com","email_verified":true}');
-- conta criada por e-mail/senha com um endereço autorizado (sem identidade Google): não pode valer
insert into auth.users values ('44444444-4444-4444-4444-444444444444', 'falso@gmail.com', now());
insert into auth.identities values ('44444444-4444-4444-4444-444444444444', 'email', '{"email":"falso@gmail.com","email_verified":true}');
insert into public.pro_config (user_id, prefs) values ('22222222-2222-2222-2222-222222222222', '{"segredo": "do intruso"}');

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;

-- 1. visitante anônimo (só a chave pública)
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.pro_config', 'anônimo lê preferências');
select pg_temp.espera_erro('select count(*) from public.pro_acessos', 'anônimo lê acessos');
select pg_temp.espera_erro('select count(*) from public.pro_autorizados', 'anônimo lê lista de autorizados');
select pg_temp.espera_erro('select public.lx_registrar_acesso(''x'')', 'anônimo grava acesso');
select pg_temp.espera_erro('select public.lx_autorizado()::text', 'anônimo chama lx_autorizado');
select pg_temp.espera('select public.lx_ping()', 'ok', 'anônimo faz ping');
reset role;

-- 2. intruso logado com outra conta Google
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'intruso é autorizado?');
select pg_temp.espera('select public.lx_registrar_acesso(''login'')::text', 'false', 'intruso registra login');
select pg_temp.espera('select count(*)::text from public.pro_config', '0', 'intruso vê preferências (até as dele)');
select pg_temp.espera('select count(*)::text from public.pro_acessos', '0', 'intruso vê acessos');
select pg_temp.espera_erro('insert into public.pro_config (prefs) values (''{}'')', 'intruso cria preferências');
select pg_temp.espera_erro('select count(*) from public.pro_autorizados', 'intruso lê lista de autorizados');
select pg_temp.espera_erro('insert into public.pro_autorizados values (''intruso@gmail.com'')', 'intruso se autoriza');
select pg_temp.espera_erro('delete from public.pro_acessos', 'intruso apaga o registro');
reset role;

-- 3. e-mail autorizado mas não confirmado
set role authenticated; select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'e-mail não confirmado é autorizado?');
reset role;

-- 3b. e-mail autorizado criado por e-mail/senha, sem Google
set role authenticated; select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'conta e-mail/senha com endereço autorizado');
reset role;

-- 4. dono
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'true', 'dono é autorizado?');
select pg_temp.espera('select public.lx_registrar_acesso(''login'', ''teste'')::text', 'true', 'dono registra login');
insert into public.pro_config (prefs) values ('{"privacidade": true}');
select pg_temp.espera('select count(*)::text from public.pro_config', '1', 'dono vê só as próprias preferências');
select pg_temp.espera_erro('update public.pro_config set user_id = ''22222222-2222-2222-2222-222222222222''', 'dono passa a linha para outro usuário');
select pg_temp.espera('select count(*)::text from public.pro_acessos', '2', 'dono vê o registro de acessos (inclui a tentativa do intruso)');
select pg_temp.espera_erro('delete from public.pro_acessos', 'dono apaga o registro pela API');
-- limite de requisições
do $$ begin for i in 1..19 loop perform public.lx_registrar_acesso('carga'); end loop; end $$;
select pg_temp.espera_erro('select public.lx_registrar_acesso(''carga'')', '21º evento no mesmo minuto');
reset role;

-- 5. dono ativa o 2º fator: sessão sem 2º fator perde acesso
insert into auth.mfa_factors (user_id, status) values ('11111111-1111-1111-1111-111111111111', 'verified');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'dono com 2º fator, sessão aal1');
select pg_temp.espera('select count(*)::text from public.pro_config', '0', 'dono aal1 vê preferências');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal2"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'true', 'dono com 2º fator, sessão aal2');
select pg_temp.espera('select count(*)::text from public.pro_config', '1', 'dono aal2 vê preferências');
reset role;

-- 6. patrimônio (0003): dono sem 2º fator de novo
delete from auth.mfa_factors;
insert into public.pro_carteiras (id, user_id, nome) values ('aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'carteira do intruso');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_carteiras (id, nome, instituicao) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Toro ações', 'Santander Toro');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000001', 'PETR4', 'acao');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco, taxas) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-11-03', 'compra', 100, 36.5, 0.5);
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '1', 'dono grava movimentação');
select pg_temp.espera_erro('insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco, taxas) values (''aaaaaaaa-0000-0000-0000-000000000001'', ''bbbbbbbb-0000-0000-0000-000000000001'', ''2026-11-03'', ''compra'', 100, 36.5, 0.5)', 'movimentação duplicada');
select pg_temp.espera('select count(*)::text from public.pro_carteiras', '1', 'dono vê só a própria carteira');
select pg_temp.espera_erro('insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco) values (''aaaaaaaa-0000-0000-0000-000000000002'', ''bbbbbbbb-0000-0000-0000-000000000001'', ''2026-11-04'', ''compra'', 1, 1)', 'dono aponta para carteira de outro usuário');
select pg_temp.espera_erro('insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade) values (''aaaaaaaa-0000-0000-0000-000000000001'', ''bbbbbbbb-0000-0000-0000-000000000001'', ''2026-11-04'', ''compra'', -5)', 'quantidade negativa');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, valor) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-11-20', 'avaliacao', 3800);
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes where tipo = ''avaliacao''', '1', 'dono grava avaliação (0004)');
update public.pro_movimentacoes set preco = 36.6 where tipo = 'compra';
update public.pro_ativos set rf_vencimento = '2028-01-03', rf_indexador = 'cdi', rf_taxa = 110, rf_emissor = 'Banco X', rf_fgc = true;
select pg_temp.espera('select rf_indexador || rf_taxa::text from public.pro_ativos', 'cdi110.0000', 'dono grava dados de renda fixa (0005)');
select pg_temp.espera_erro('update public.pro_ativos set rf_indexador = ''xyz''', 'indexador inválido');
select pg_temp.espera('select count(*)::text from public.pro_mov_historico', '3', 'histórico registra inserções e alteração');
select pg_temp.espera_erro('delete from public.pro_mov_historico', 'apagar o histórico pela API');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '0', 'intruso vê movimentações');
select pg_temp.espera('select count(*)::text from public.pro_carteiras', '0', 'intruso vê carteiras (até a dele)');
select pg_temp.espera('select count(*)::text from public.pro_mov_historico', '0', 'intruso vê histórico');
select pg_temp.espera_erro('insert into public.pro_ativos (codigo, classe) values (''X'', ''acao'')', 'intruso cadastra ativo');
select pg_temp.espera('with u as (update public.pro_ativos set rf_taxa = 1 returning 1) select count(*)::text from u', '0', 'intruso altera renda fixa do dono');
select pg_temp.espera('with d as (delete from public.pro_movimentacoes returning 1) select count(*)::text from d', '0', 'intruso apaga movimentações do dono');
reset role;
-- 0007 · novas classes de renda fixa
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_ativos (codigo, classe, rf_indexador, rf_taxa, rf_vencimento) values ('CRA EMPRESA X 2029', 'cri_cra', 'ipca', 7.1, '2029-06-15');
select pg_temp.espera('select count(*)::text from public.pro_ativos where classe = ''cri_cra''', '1', 'dono cadastra CRA (0007)');
select pg_temp.espera_erro('insert into public.pro_ativos (codigo, classe) values (''X1'', ''inventada'')', 'classe inexistente');
reset role;
-- 0006 · diário operacional
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, stop, custos) values ('2026-11-27', 'WIN', 0.2, 'compra', 2, 128000, 128150, 127900, 1.5);
select pg_temp.espera('select count(*)::text from public.pro_trades', '1', 'dono grava operação no diário');
update public.pro_trades set saida = 128200;
select pg_temp.espera('select count(*)::text from public.pro_trades_historico', '2', 'diário guarda histórico (insert + update)');
select pg_temp.espera_erro('insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values (''2026-11-27'', ''WIN'', 0.2, ''lado'', 1, 1, 1)', 'direção inválida');
select pg_temp.espera_erro('insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values (''2026-11-27'', ''WIN'', 0.2, ''compra'', 0, 1, 1)', 'contratos zero');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_trades', '0', 'intruso vê o diário do dono');
select pg_temp.espera('select count(*)::text from public.pro_trades_historico', '0', 'intruso vê o histórico do diário');
select pg_temp.espera('with d as (delete from public.pro_trades returning 1) select count(*)::text from d', '0', 'intruso apaga o diário do dono');
select pg_temp.espera_erro('insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values (''2026-11-27'', ''WIN'', 0.2, ''compra'', 1, 1, 1)', 'intruso grava no diário');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.pro_trades', 'anônimo lê o diário');
reset role;
-- 0008 · webhook do TradingView: tokens (só hash), sinais e falhas
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_webhook_tokens (token_hash, final) values (repeat('ab', 32), 'zz9k');
select pg_temp.espera('select count(*)::text from public.pro_webhook_tokens', '1', 'dono cria token do webhook');
select pg_temp.espera_erro('insert into public.pro_webhook_tokens (token_hash, final) values (''nao-e-hash'', ''abcd'')', 'token sem formato de hash');
select pg_temp.espera_erro('update public.pro_webhook_tokens set token_hash = repeat(''cd'', 32)', 'dono troca o hash do token');
update public.pro_webhook_tokens set ativo = false;
select pg_temp.espera('select count(*)::text from public.pro_webhook_tokens where not ativo', '1', 'dono revoga o token');
select pg_temp.espera_erro('insert into public.pro_sinais (user_id, evento_id, indicador, ticker, timeframe, tipo, direcao, barra_em, enviado_em, bruto) values (''11111111-1111-1111-1111-111111111111'', ''x'', ''lectnex'', ''WIN'', ''5'', ''rompimento'', ''compra'', now(), now(), ''{}'')', 'página grava sinal (só a função pode)');
reset role;
-- 0009 · a função (service_role) consegue gravar sinal e recusa e ler o token, mas não apaga nem lê falhas
set role service_role;
insert into public.pro_webhook_falhas (motivo, ip) values ('teste service_role', '52.89.214.238');
select pg_temp.espera('select count(*)::text from public.pro_webhook_tokens', '1', 'função lê o token pelo hash');
update public.pro_webhook_tokens set ultimo_uso = now();
select pg_temp.espera_erro('update public.pro_webhook_tokens set token_hash = repeat(''ef'', 32)', 'função troca o hash do token');
select pg_temp.espera_erro('delete from public.pro_sinais', 'função apaga sinais');
reset role;
delete from public.pro_webhook_falhas;
-- a função (service role) grava: simulado pelo superusuário
insert into public.pro_sinais (user_id, evento_id, indicador, ticker, timeframe, tipo, direcao, barra_em, enviado_em, bruto) values ('11111111-1111-1111-1111-111111111111', 'e1', 'lectnex', 'WINZ26', '5', 'rompimento', 'compra', now(), now(), '{}');
insert into public.pro_webhook_falhas (user_id, motivo, ip) values ('11111111-1111-1111-1111-111111111111', 'teste', '52.89.214.238'), (null, 'token desconhecido', '1.2.3.4');
do $$ begin insert into public.pro_sinais (user_id, evento_id, indicador, ticker, timeframe, tipo, direcao, barra_em, enviado_em, bruto) values ('11111111-1111-1111-1111-111111111111', 'e1', 'lectnex', 'WINZ26', '5', 'rompimento', 'compra', now(), now(), '{}'); raise exception 'FALHOU: sinal duplicado entrou'; exception when unique_violation then raise notice 'ok: sinal duplicado recusado (dedupe)'; end $$;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_sinais', '1', 'dono lê os próprios sinais');
select pg_temp.espera('select count(*)::text from public.pro_webhook_falhas', '1', 'dono vê só as próprias falhas');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_sinais', '0', 'intruso vê sinais do dono');
select pg_temp.espera('select count(*)::text from public.pro_webhook_tokens', '0', 'intruso vê tokens do dono');
select pg_temp.espera('select count(*)::text from public.pro_webhook_falhas', '0', 'intruso vê falhas');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.pro_sinais', 'anônimo lê sinais');
select pg_temp.espera_erro('select count(*) from public.pro_webhook_tokens', 'anônimo lê tokens');
reset role;
-- 0011 · estados do painel e diário ligado ao sinal
set role service_role;
insert into public.pro_lectnex_estados (user_id, evento_id, barra_em, dados) values ('11111111-1111-1111-1111-111111111111', 'est1', now(), '{"lado":0}');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_lectnex_estados', '1', 'dono lê o estado do painel');
select pg_temp.espera_erro('insert into public.pro_lectnex_estados (user_id, evento_id, barra_em, dados) values (''11111111-1111-1111-1111-111111111111'', ''x'', now(), ''{}'')', 'página grava estado (só a função pode)');
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, stop, sinal_id) select '2026-11-30', 'WIN', 0.2, 'compra', 1, 128450, 128750, 128300, id from public.pro_sinais limit 1;
select pg_temp.espera('select count(*)::text from public.pro_trades where sinal_id is not null', '1', 'dono confirma operação ligada ao sinal');
select pg_temp.espera_erro('insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, sinal_id) select ''2026-11-30'', ''WIN'', 0.2, ''compra'', 1, 1, 1, id from public.pro_sinais limit 1', 'mesmo sinal confirmado duas vezes');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from public.pro_lectnex_estados', '0', 'intruso vê o painel do dono');
reset role;
-- 0012 · CNPJ do fundo de previdência
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
insert into public.pro_ativos (codigo, classe, cnpj_fundo) values ('PGBL TESTE', 'previdencia', '12345678000190');
select pg_temp.espera('select count(*)::text from public.pro_ativos where cnpj_fundo = ''12345678000190''', '1', 'dono grava o CNPJ do fundo (0012)');
select pg_temp.espera_erro('insert into public.pro_ativos (codigo, classe, cnpj_fundo) values (''X2'', ''previdencia'', ''12.345.678/0001-90'')', 'CNPJ com pontuação');
reset role;
\echo TODOS OS TESTES DE SEGURANÇA PASSARAM
