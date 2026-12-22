-- Teste da segunda pessoa no Lectnex PRO (migração 0023): ela entra, tem a área dela e não alcança nada do dono.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_segunda_conta.sql. Qualquer falha aborta com erro.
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

-- como está hoje: só o dono na lista, com uma pergunta antiga na memória do Lectnex AI
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'dono@gmail.com', now()),
                              ('55555555-5555-5555-5555-555555555555', 'ela@gmail.com', now()),
                              ('22222222-2222-2222-2222-222222222222', 'intruso@gmail.com', now());
insert into auth.identities values ('11111111-1111-1111-1111-111111111111', 'google', '{"email":"dono@gmail.com","email_verified":true}'),
                                  ('55555555-5555-5555-5555-555555555555', 'google', '{"email":"ela@gmail.com","email_verified":true}'),
                                  ('22222222-2222-2222-2222-222222222222', 'google', '{"email":"intruso@gmail.com","email_verified":true}');
insert into public.pro_autorizados values ('dono@gmail.com');
insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta) values ('hash-antigo', 'pergunta', 'quanto tenho em PETR4?', 'resposta antiga do dono'),
                                                                             ('pregao|2026-12-18', 'pregao', 'x', 'o mercado subiu'),
                                                                             ('hash-manchete', 'manchete', 'x', 'leitura da manchete');

\i supabase/migrations/0023_segunda_conta.sql
\i supabase/migrations/0023_segunda_conta.sql
-- o passo que só acontece com o OK do dono: e-mail dela entra na lista, como membro
insert into public.pro_autorizados (email) values ('ela@gmail.com');

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;

select pg_temp.espera('select string_agg(email || '' = '' || papel, '', '' order by email) from public.pro_autorizados', 'dono@gmail.com = dono, ela@gmail.com = membro', 'papéis na lista');

-- 1. o dono preenche a área dele
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select public.lx_papel()', 'dono', 'papel do dono');
select pg_temp.espera('select public.lx_registrar_acesso(''login'', ''navegador do dono'')::text', 'true', 'dono entra');
insert into public.pro_config (prefs) values ('{"metaPatrimonio": 1000000}');
insert into public.pro_carteiras (id, nome, instituicao) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Toro ações', 'Santander Toro');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000001', 'PETR4', 'acao');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '2026-11-03', 'compra', 100, 36.5);
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values ('2026-12-19', 'WIN', 0.2, 'compra', 20, 128000, 128150);
insert into public.pro_webhook_tokens (token_hash, final) values (repeat('ab', 32), 'zz9k');
insert into public.site_notas (tipo, texto, publicada) values ('nota', 'rascunho do dono, ainda não publicado', false), ('nota', 'nota publicada no site', true);
select public.pro_ia_gravar('hash-nova', 'pergunta', 'minha carteira está concentrada?', 'resposta nova do dono', 'gemini');
reset role;
-- o que a função do TradingView grava (service role, simulado pelo superusuário)
insert into public.pro_sinais (id, user_id, evento_id, indicador, ticker, timeframe, tipo, direcao, barra_em, enviado_em, bruto) values ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'e1', 'lectnex', 'WINZ26', '9', 'rompimento', 'compra', now(), now(), '{}');
insert into public.pro_webhook_falhas (user_id, motivo, ip) values ('11111111-1111-1111-1111-111111111111', 'teste', '52.89.214.238');
insert into public.pro_lectnex_estados (user_id, evento_id, barra_em, dados) values ('11111111-1111-1111-1111-111111111111', 'est1', now(), '{"lado":0}');

-- 2. ela entra com o Google dela: autorizada, como membro, sem 2º fator
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'true', 'ela é autorizada');
select pg_temp.espera('select public.lx_papel()', 'membro', 'papel dela');
select pg_temp.espera('select public.lx_dono()::text', 'false', 'ela é dona?');
select pg_temp.espera('select public.lx_registrar_acesso(''login'', ''navegador dela'')::text', 'true', 'ela entra');
-- nada do dono aparece para ela
select pg_temp.espera('select count(*)::text from public.pro_config', '0', 'ela vê preferências do dono');
select pg_temp.espera('select count(*)::text from public.pro_carteiras', '0', 'ela vê carteiras do dono');
select pg_temp.espera('select count(*)::text from public.pro_ativos', '0', 'ela vê ativos do dono');
select pg_temp.espera('select count(*)::text from public.pro_movimentacoes', '0', 'ela vê movimentações do dono');
select pg_temp.espera('select count(*)::text from public.pro_mov_historico', '0', 'ela vê histórico do patrimônio do dono');
select pg_temp.espera('select count(*)::text from public.pro_trades', '0', 'ela vê o diário do dono');
select pg_temp.espera('select count(*)::text from public.pro_trades_historico', '0', 'ela vê o histórico do diário do dono');
select pg_temp.espera('select count(*)::text from public.pro_sinais', '0', 'ela vê sinais do dono');
select pg_temp.espera('select count(*)::text from public.pro_webhook_tokens', '0', 'ela vê o webhook do dono');
select pg_temp.espera('select count(*)::text from public.pro_webhook_falhas', '0', 'ela vê falhas do webhook do dono');
select pg_temp.espera('select count(*)::text from public.pro_lectnex_estados', '0', 'ela vê o painel LECTNEX do dono');
select pg_temp.espera('select string_agg(email, '','') from public.pro_acessos', 'ela@gmail.com', 'ela vê no registro de acessos só os dela');
select pg_temp.espera('select string_agg(texto, '','') from public.site_notas', 'nota publicada no site', 'ela vê da Nota do site só o que é público');
select pg_temp.espera('select count(*)::text from public.pro_ia_ler(''hash-antigo'')', '0', 'ela lê pergunta antiga do dono no Lectnex AI');
select pg_temp.espera('select count(*)::text from public.pro_ia_ler(''hash-nova'')', '0', 'ela lê pergunta nova do dono no Lectnex AI');
select pg_temp.espera('select resposta from public.pro_ia_ler(''hash-manchete'')', 'leitura da manchete', 'ela lê leitura de manchete (texto público)');
select pg_temp.espera('select count(*)::text from public.pro_ia_pregoes(10)', '1', 'ela lê o Diário do mercado (texto de mercado, comum)');
-- nada do dono muda pela mão dela
select pg_temp.espera('with u as (update public.pro_ativos set codigo = ''X'' returning 1) select count(*)::text from u', '0', 'ela altera ativo do dono');
select pg_temp.espera('with d as (delete from public.pro_trades returning 1) select count(*)::text from d', '0', 'ela apaga o diário do dono');
select pg_temp.espera('with d as (delete from public.pro_movimentacoes returning 1) select count(*)::text from d', '0', 'ela apaga movimentações do dono');
select pg_temp.espera('with u as (update public.pro_config set prefs = ''{}'' returning 1) select count(*)::text from u', '0', 'ela muda preferências do dono');
select pg_temp.espera('with d as (delete from public.pro_sinais returning 1) select count(*)::text from d', '0', 'ela apaga sinais do dono');
select pg_temp.espera('with u as (update public.pro_webhook_tokens set ativo = false returning 1) select count(*)::text from u', '0', 'ela desliga o webhook do dono');
select pg_temp.espera('with u as (update public.site_notas set texto = ''hackeado'' returning 1) select count(*)::text from u', '0', 'ela muda a Nota do site');
select pg_temp.espera('with d as (delete from public.site_notas returning 1) select count(*)::text from d', '0', 'ela apaga a Nota do site');
select pg_temp.espera_erro('insert into public.site_notas (tipo, texto) values (''nota'', ''texto dela no site'')', 'ela publica no site');
select pg_temp.espera_erro('insert into public.pro_carteiras (user_id, nome) values (''11111111-1111-1111-1111-111111111111'', ''na conta do dono'')', 'ela grava carteira em nome do dono');
select pg_temp.espera_erro('insert into public.pro_trades (user_id, data, ativo, multiplicador, direcao, contratos, entrada, saida) values (''11111111-1111-1111-1111-111111111111'', ''2026-12-19'', ''WIN'', 0.2, ''compra'', 1, 1, 1)', 'ela grava operação no diário do dono');
select pg_temp.espera_erro('insert into public.pro_config (user_id, prefs) values (''11111111-1111-1111-1111-111111111111'', ''{}'')', 'ela grava preferências do dono');
select pg_temp.espera_erro('select count(*) from public.pro_autorizados', 'ela lê a lista de autorizados');
select pg_temp.espera_erro('update public.pro_autorizados set papel = ''dono''', 'ela se promove a dona');
select pg_temp.espera_erro('insert into public.pro_autorizados values (''amiga@gmail.com'')', 'ela autoriza outra pessoa');
select pg_temp.espera_erro('select count(*) from public.pro_ia_cache', 'ela lê a memória do Lectnex AI direto na tabela');
-- a área dela funciona
insert into public.pro_config (prefs) values ('{"tema": "claro"}');
insert into public.pro_carteiras (id, nome, instituicao) values ('aaaaaaaa-0000-0000-0000-000000000005', 'Minha carteira', 'Nubank');
insert into public.pro_ativos (id, codigo, classe) values ('bbbbbbbb-0000-0000-0000-000000000005', 'ITSA4', 'acao');
insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco) values ('aaaaaaaa-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000005', '2026-12-20', 'compra', 10, 10.5);
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida) values ('2026-12-20', 'WIN', 0.2, 'venda', 1, 128300, 128200);
select pg_temp.espera_erro('insert into public.pro_movimentacoes (carteira_id, ativo_id, data, tipo, quantidade, preco) values (''aaaaaaaa-0000-0000-0000-000000000001'', ''bbbbbbbb-0000-0000-0000-000000000005'', ''2026-12-20'', ''compra'', 1, 1)', 'ela aponta para a carteira do dono');
select pg_temp.espera_erro('insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, sinal_id) values (''2026-12-20'', ''WIN'', 0.2, ''compra'', 1, 1, 1, ''cccccccc-0000-0000-0000-000000000001'')', 'ela liga operação ao sinal do dono');
select public.pro_ia_gravar('hash-dela', 'pergunta', 'o que é PGBL?', 'resposta para ela', 'gemini');
select pg_temp.espera('select concat_ws('','', (select count(*) from public.pro_config), (select count(*) from public.pro_carteiras), (select count(*) from public.pro_ativos), (select count(*) from public.pro_movimentacoes), (select count(*) from public.pro_trades))', '1,1,1,1,1', 'ela vê só a área dela (config, carteira, ativo, movimentação, operação)');
select pg_temp.espera('select resposta from public.pro_ia_ler(''hash-dela'')', 'resposta para ela', 'ela lê a própria pergunta no Lectnex AI');
reset role;

-- 3. o dono continua com tudo dele, e nada dela aparece misturado
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select concat_ws('','', (select count(*) from public.pro_config), (select count(*) from public.pro_carteiras), (select count(*) from public.pro_ativos), (select count(*) from public.pro_movimentacoes), (select count(*) from public.pro_trades))', '1,1,1,1,1', 'dono vê só a área dele');
select pg_temp.espera('select string_agg(codigo, '','') from public.pro_ativos', 'PETR4', 'ativo do dono intacto');
select pg_temp.espera('select count(*)::text from public.site_notas', '2', 'dono vê rascunho e nota publicada');
select pg_temp.espera('select count(distinct email)::text from public.pro_acessos', '2', 'dono vê o registro de acessos de todos');
select pg_temp.espera('select resposta from public.pro_ia_ler(''hash-antigo'')', 'resposta antiga do dono', 'dono lê a pergunta antiga');
select pg_temp.espera('select resposta from public.pro_ia_ler(''hash-nova'')', 'resposta nova do dono', 'dono lê a pergunta nova');
select pg_temp.espera('select count(*)::text from public.pro_ia_ler(''hash-dela'')', '0', 'dono lê a pergunta dela');
insert into public.site_notas (tipo, texto) values ('abertura', 'frase da abertura');
select pg_temp.espera('select count(*)::text from public.site_notas', '3', 'dono continua escrevendo no site');
insert into public.pro_trades (data, ativo, multiplicador, direcao, contratos, entrada, saida, sinal_id) values ('2026-12-19', 'WIN', 0.2, 'compra', 1, 128450, 128750, 'cccccccc-0000-0000-0000-000000000001');
select pg_temp.espera('select count(*)::text from public.pro_trades where sinal_id is not null', '1', 'dono liga operação ao próprio sinal');
reset role;

-- 4. se ela ativar o 2º fator, vale a mesma regra do dono
insert into auth.mfa_factors (user_id, status) values ('55555555-5555-5555-5555-555555555555', 'verified');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select coalesce(public.lx_papel(), ''nenhum'')', 'nenhum', 'ela com 2º fator, sessão sem o código');
select pg_temp.espera('select count(*)::text from public.pro_carteiras', '0', 'ela sem o código vê a própria carteira');
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal2"}', false);
select pg_temp.espera('select count(*)::text from public.pro_carteiras', '1', 'ela com o código vê a própria carteira');
reset role;

-- 5. quem não está na lista continua de fora
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select coalesce(public.lx_papel(), ''nenhum'')', 'nenhum', 'papel do intruso');
select pg_temp.espera('select public.lx_registrar_acesso(''login'')::text', 'false', 'intruso entra');
select pg_temp.espera('select count(*)::text from public.pro_acessos', '0', 'intruso vê acessos');
select pg_temp.espera('select count(*)::text from public.pro_ia_pregoes(10)', '0', 'intruso lê o Diário do mercado');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select public.lx_papel()', 'anônimo pergunta o papel');
select pg_temp.espera('select count(*)::text from public.site_notas', '2', 'visitante do site vê só o que está publicado (nota e abertura)');
reset role;

-- 6. cartão "Acessos recentes" da Central (mesma leitura que a página faz): depois da tentativa do intruso,
--    o dono vê a tentativa negada; ela continua vendo só as linhas dela (sem a do intruso e sem as do dono)
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', false);
select pg_temp.espera('select count(*)::text from (select user_id, email, autorizado, evento, navegador, quando from public.pro_acessos where not autorizado) x', '1', 'cartão do dono mostra a tentativa negada');
select pg_temp.espera('select count(distinct user_id)::text from public.pro_acessos where autorizado', '2', 'cartão do dono mostra as duas pessoas');
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal2"}', false);
select pg_temp.espera('select count(*)::text from (select user_id, email, autorizado, evento, navegador, quando from public.pro_acessos where user_id <> auth.uid() or not autorizado) x', '0', 'cartão dela não mostra ninguém além dela');
select pg_temp.espera('select (count(*) > 0)::text from public.pro_acessos', 'true', 'cartão dela mostra os acessos dela');
reset role;
\echo TODOS OS TESTES DE SEGURANÇA PASSARAM
