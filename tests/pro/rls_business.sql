-- Teste do Lectnex Business (migração 0030): só o dono entra; cada pessoa só lê e grava as próprias linhas.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_business.sql. Qualquer falha aborta com erro.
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
\i supabase/migrations/0030_business.sql
\i supabase/migrations/0030_business.sql
\i supabase/migrations/0031_business_combinados.sql
\i supabase/migrations/0031_business_combinados.sql

create function pg_temp.espera_erro(sql text, rotulo text) returns void language plpgsql as $$
begin execute sql; raise exception 'FALHOU: % (deveria ser bloqueado)', rotulo;
exception when others then if sqlerrm like 'FALHOU:%' then raise; end if; raise notice 'ok  bloqueado: % (%)', rotulo, sqlerrm; end $$;
create function pg_temp.espera(sql text, esperado text, rotulo text) returns void language plpgsql as $$
declare r text; begin execute sql into r; if r is distinct from esperado then raise exception 'FALHOU: % → % (esperado %)', rotulo, r, esperado; end if; raise notice 'ok  %: %', rotulo, r; end $$;
grant execute on function pg_temp.espera_erro(text, text), pg_temp.espera(text, text, text) to anon, authenticated;

-- 1. o dono entra, grava as preferências e dois registros, como o app faz (upsert)
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business()::text', 'true', 'dono pode usar o Business');
insert into public.business_dados (user_id, dados) values ('11111111-1111-1111-1111-111111111111', '{"upd":1,"profs":["barbeiro"]}')
    on conflict (user_id) do update set dados = excluded.dados;
insert into public.business_dados (user_id, dados) values ('11111111-1111-1111-1111-111111111111', '{"upd":2,"profs":["barbeiro","motorista"]}')
    on conflict (user_id) do update set dados = excluded.dados;
insert into public.business_itens (user_id, id, tipo, dados, atualizado_em) values ('11111111-1111-1111-1111-111111111111', 'a1', 'lancamento', '{"v":45}', '2000-01-01'),
                                                                               ('11111111-1111-1111-1111-111111111111', 'a2', 'cliente', '{"nome":"João"}', '2000-01-01')
    on conflict (user_id, id) do update set dados = excluded.dados, apagado = excluded.apagado;
select pg_temp.espera('select count(*)::text from public.business_dados', '1', 'dono tem uma linha de preferências');
select pg_temp.espera('select dados ->> ''upd'' from public.business_dados', '2', 'a segunda gravação substituiu a primeira');
select pg_temp.espera('select count(*)::text from public.business_itens', '2', 'dono lê os dois registros');
select pg_temp.espera('select (min(atualizado_em) > now() - interval ''1 minute'')::text from public.business_itens', 'true', 'a hora é a do servidor, não a que o aparelho mandou');
-- apagar pelo app = marcar apagado e esvaziar
update public.business_itens set apagado = true, dados = null where id = 'a2';
select pg_temp.espera('select count(*)::text from public.business_itens where apagado and dados is null', '1', 'registro apagado fica só como marca');
select pg_temp.espera_erro('delete from public.business_itens', 'apagar linha direto na tabela');
select pg_temp.espera_erro('insert into public.business_itens (user_id, id, tipo, dados) values (''55555555-5555-5555-5555-555555555555'', ''x'', ''cliente'', ''{}'')', 'dono gravar em nome de outra pessoa');
select pg_temp.espera_erro('insert into public.business_itens (id, tipo, dados) values (''x2'', ''Tipo Errado'', ''{}'')', 'tipo fora do padrão');
select pg_temp.espera_erro('insert into public.business_itens (id, tipo, dados) values (''x3'', ''foto'', jsonb_build_object(''b'', (select string_agg(md5(i::text), '''') from generate_series(1, 3000) i)))', 'registro grande demais');
select pg_temp.espera_erro('select * from public.business_liberados', 'app ler a lista de liberados');
select pg_temp.espera_erro('insert into public.business_liberados values (''intruso@gmail.com'')', 'app se liberar sozinho');
reset role;

-- 2. o outro membro do PRO não entra no Business
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'true', 'ela é membro do PRO');
select pg_temp.espera('select public.lx_business()::text', 'false', 'membro do PRO não usa o Business');
select pg_temp.espera('select count(*)::text from public.business_itens', '0', 'membro não lê nada do Business');
select pg_temp.espera('select count(*)::text from public.business_dados', '0', 'membro não lê as preferências do dono');
select pg_temp.espera_erro('insert into public.business_itens (id, tipo, dados) values (''m1'', ''cliente'', ''{}'')', 'membro gravar no Business');
select pg_temp.espera_erro('insert into public.business_dados (dados) values (''{}'')', 'membro gravar preferências');
select pg_temp.espera('with u as (update public.business_itens set dados = ''{"v":0}'' returning 1) select count(*)::text from u', '0', 'membro não altera registro do dono');
select pg_temp.espera_erro('select public.lx_business_apagar_tudo()', 'membro chamar o apagar tudo');
reset role;

-- 3. quem não é do PRO e o visitante sem login
set role authenticated; select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business()::text', 'false', 'intruso não usa o Business');
select pg_temp.espera('select count(*)::text from public.business_itens', '0', 'intruso não lê nada');
select pg_temp.espera_erro('insert into public.business_itens (id, tipo, dados) values (''i1'', ''cliente'', ''{}'')', 'intruso gravar');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.business_itens', 'visitante ler registros');
select pg_temp.espera_erro('select count(*) from public.business_dados', 'visitante ler preferências');
select pg_temp.espera_erro('select public.lx_business()', 'visitante chamar lx_business');
select pg_temp.espera_erro('select public.lx_business_apagar_tudo()', 'visitante chamar o apagar tudo');
reset role;

-- 4. o dono libera a outra pessoa pelo painel: ela entra, mas só com as próprias linhas
insert into public.business_liberados values ('ela@gmail.com');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business()::text', 'true', 'liberada usa o Business');
select pg_temp.espera('select count(*)::text from public.business_itens', '0', 'liberada não vê os registros do dono');
insert into public.business_itens (id, tipo, dados) values ('e1', 'cliente', '{"nome":"Rê"}');
select pg_temp.espera('select count(*)::text from public.business_itens', '1', 'liberada vê só o dela');
select pg_temp.espera('with u as (update public.business_itens set dados = ''{"v":0}'' where id = ''a1'' returning 1) select count(*)::text from u', '0', 'liberada não altera registro do dono');
reset role;
-- liberada que sai do PRO perde o Business também
update public.pro_autorizados set email = 'saiu@gmail.com' where email = 'ela@gmail.com';
set role authenticated;
select pg_temp.espera('select public.lx_business()::text', 'false', 'quem sai do PRO perde o Business');
reset role;
update public.pro_autorizados set email = 'ela@gmail.com' where email = 'saiu@gmail.com';

-- 5. apagar tudo: só o que é de quem chama
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business_apagar_tudo()::text', '3', 'dono apaga os 2 registros e as preferências');
select pg_temp.espera('select count(*)::text from public.business_itens', '0', 'nada do dono sobrou');
reset role;
select pg_temp.espera('select count(*)::text from public.business_itens', '1', 'o registro da outra pessoa continua lá');

-- 6. combinado com aceite (migração 0031): o dono cria, o cliente vê e aceita só com o link, ninguém edita
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_combinados (id, ref, versao, dados) values (''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'', ''comb-0'', 1, ''{}'')', 'dono escolher o segredo do link');
insert into public.business_combinados (ref, versao, dados) values ('comb-1', 1, '{"titulo":"Faxina completa","total":18000}');
select id as cid from public.business_combinados \gset
select pg_temp.espera('select count(*)::text from public.business_combinados', '1', 'dono cria e lê o combinado dele');
select pg_temp.espera_erro('insert into public.business_combinados (ref, versao, dados, aceito_em, aceito_por) values (''comb-2'', 1, ''{}'', now(), ''Eu mesmo'')', 'dono criar combinado já aceito');
select pg_temp.espera_erro('update public.business_combinados set dados = ''{"total":1}''', 'dono mudar o texto depois de enviado');
select pg_temp.espera_erro('update public.business_combinados set aceito_em = now(), aceito_por = ''Eu mesmo''', 'dono gravar o aceite no lugar do cliente');
select pg_temp.espera_erro('insert into public.business_combinados (ref, versao, dados) values (''comb-1'', 1, ''{}'')', 'duas vezes a mesma versão');
select pg_temp.espera_erro('insert into public.business_combinados (user_id, ref, versao, dados) values (''55555555-5555-5555-5555-555555555555'', ''x'', 1, ''{}'')', 'dono criar combinado em nome de outra pessoa');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.business_combinados', 'visitante ler a tabela de combinados');
select pg_temp.espera('select coalesce(public.lx_combinado_ver(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'')::text, ''nada'')', 'nada', 'link errado não mostra nada');
select pg_temp.espera('select coalesce(public.lx_combinado_aceitar(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'', ''Alguém'')::text, ''nada'')', 'nada', 'link errado não aceita nada');
select pg_temp.espera(format('select public.lx_combinado_ver(%L) -> ''dados'' ->> ''titulo''', :'cid'), 'Faxina completa', 'com o link, o cliente vê o combinado sem login');
select pg_temp.espera(format('select coalesce(public.lx_combinado_ver(%L) ->> ''aceito_em'', ''ainda não'')', :'cid'), 'ainda não', 'antes do aceite, aparece como não aceito');
select pg_temp.espera_erro(format('select public.lx_combinado_aceitar(%L, '' '')', :'cid'), 'aceitar sem dizer o nome');
select pg_temp.espera(format('select public.lx_combinado_aceitar(%L, ''  Lúcia   Souza '') ->> ''aceito_por''', :'cid'), 'Lúcia Souza', 'o cliente aceita com o nome dele');
select pg_temp.espera(format('select public.lx_combinado_aceitar(%L, ''Outra pessoa'') ->> ''aceito_por''', :'cid'), 'Lúcia Souza', 'segundo aceite não troca o primeiro');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select count(*)::text from public.business_combinados', '0', 'liberada não vê os combinados do dono');
select pg_temp.espera('with d as (delete from public.business_combinados returning 1) select count(*)::text from d', '0', 'liberada não apaga combinado do dono');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_combinados (ref, versao, dados) values (''i'', 1, ''{}'')', 'intruso criar combinado');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select aceito_por from public.business_combinados', 'Lúcia Souza', 'o dono vê quem aceitou');
select pg_temp.espera(format('select public.lx_combinado_ver(%L) ->> ''atual''', :'cid'), 'true', 'sem versão mais nova, o link é o atual');
insert into public.business_combinados (ref, versao, dados) values ('comb-1', 2, '{"titulo":"Faxina completa","total":24000}');
select pg_temp.espera(format('select public.lx_combinado_ver(%L) ->> ''atual''', :'cid'), 'false', 'com um extra, o link antigo avisa que existe versão mais nova');
select pg_temp.espera('select count(*)::text from public.business_combinados where aceito_em is null', '1', 'a versão nova nasce sem aceite');
select pg_temp.espera('select public.lx_business_apagar_tudo()::text', '2', 'apagar tudo leva também os combinados enviados');
reset role;
select pg_temp.espera('select count(*)::text from public.business_combinados', '0', 'nenhum combinado sobrou');

\echo TODOS OS TESTES DE SEGURANÇA PASSARAM
