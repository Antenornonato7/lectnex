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
\i supabase/migrations/0032_business_marcar.sql
\i supabase/migrations/0032_business_marcar.sql
\i supabase/migrations/0033_business_aprovacao.sql
\i supabase/migrations/0033_business_aprovacao.sql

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

-- 7. link de marcação (migração 0032): o dono publica a vitrine; quem tem o link vê só horário livre e pede;
--    ninguém lê tabela sem login; pedido falso, em massa ou em cima de outro é recusado
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_vitrines (id, prof, dados) values (''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'', ''manicure'', ''{}'')', 'dono escolher o segredo do link de marcação');
insert into public.business_vitrines (prof, dados) values ('cabeleireiro', jsonb_build_object('v', 1, 'prof', 'cabeleireiro', 'de', 'Studio da Ana', 'tel', '11912345678', 'modo', 'hora', 'passo', 30, 'antes', 120,
    'srv', jsonb_build_array(jsonb_build_array('Escova', 60, 8000), jsonb_build_array('Coloração', 120, 22000)),
    'dias', jsonb_build_object((current_date + 3)::text, jsonb_build_array(jsonb_build_array(540, 720), jsonb_build_array(840, 1080)))));
select id as vid from public.business_vitrines \gset
select (current_date + 3)::text as d3 \gset
select pg_temp.espera_erro('insert into public.business_vitrines (prof, dados) values (''cabeleireiro'', ''{}'')', 'dois links para a mesma profissão');
select pg_temp.espera_erro(format('insert into public.business_pedidos (vitrine, user_id, dia, ini, min, servico, nome, tel) values (%L, ''11111111-1111-1111-1111-111111111111'', current_date + 3, 540, 60, ''x'', ''Eu'', ''11999990000'')', :'vid'), 'dono criar pedido direto na tabela');
select pg_temp.espera_erro('update public.business_vitrines set user_id = ''55555555-5555-5555-5555-555555555555''', 'dono passar o link para outra conta');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.business_vitrines', 'visitante ler a tabela de links');
select pg_temp.espera_erro('select count(*) from public.business_pedidos', 'visitante ler a tabela de pedidos');
select pg_temp.espera_erro(format('insert into public.business_pedidos (vitrine, user_id, dia, ini, min, servico, nome, tel) values (%L, ''11111111-1111-1111-1111-111111111111'', current_date + 3, 540, 60, ''x'', ''Eu'', ''11999990000'')', :'vid'), 'visitante criar pedido direto na tabela');
select pg_temp.espera('select coalesce(public.lx_marcar_ver(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'')::text, ''nada'')', 'nada', 'link errado não mostra agenda nenhuma');
select pg_temp.espera('select coalesce(public.lx_marcar_pedir(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'', current_date + 3, 540, 0, ''Alguém'', ''11999990000'')::text, ''nada'')', 'nada', 'link errado não aceita pedido');
select pg_temp.espera(format('select public.lx_marcar_ver(%L) -> ''dados'' ->> ''de''', :'vid'), 'Studio da Ana', 'com o link, o cliente vê a vitrine sem login');
select pg_temp.espera(format('select public.lx_marcar_ver(%L) ->> ''ocupados''', :'vid'), '[]', 'sem pedido, nada aparece como tomado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 540, 0, '' '', ''11999990000'') ->> ''erro''', :'vid'), 'dados', 'pedido sem nome é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 540, 0, ''Bia'', ''123'') ->> ''erro''', :'vid'), 'dados', 'pedido com telefone errado é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 540, 9, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'dados', 'serviço que não está na vitrine é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 750, 0, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'fora', 'horário fora dos livres é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 690, 0, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'fora', 'serviço que não cabe no buraco é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 545, 0, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'fora', 'horário quebrado (fora do passo) é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 9, 540, 0, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'fora', 'dia que não está na vitrine é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date - 1, 540, 0, ''Bia'', ''11999990000'') ->> ''erro''', :'vid'), 'fora', 'dia que já passou é recusado');
select public.lx_marcar_pedir(:'vid', current_date + 3, 540, 0, '  Bia   Lima ', '(11) 99999-0000') ->> 'id' as pid \gset
select pg_temp.espera(format('select public.lx_marcar_estado(%L) ->> ''estado''', :'pid'), 'pedido', 'o cliente pede e fica esperando a resposta');
select pg_temp.espera(format('select public.lx_marcar_estado(%L) ->> ''nome''', :'pid'), 'Bia Lima', 'o nome entra limpo');
select pg_temp.espera(format('select public.lx_marcar_ver(%L) ->> ''ocupados''', :'vid'), format('[["%s", 540, 60]]', :'d3'), 'o horário pedido aparece tomado, sem nome nem telefone');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 540, 0, ''Carla'', ''11988880000'') ->> ''erro''', :'vid'), 'ocupado', 'segundo cliente no mesmo horário é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 570, 0, ''Carla'', ''11988880000'') ->> ''erro''', :'vid'), 'ocupado', 'pedido que encosta em outro também é recusado');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 840, 1, ''Carla'', ''11988880000'') ->> ''servico''', :'vid'), 'Coloração', 'outro horário livre entra, com o serviço da vitrine');
select pg_temp.espera(format('select (public.lx_marcar_pedir(%L, current_date + 3, 600, 0, ''Bia Lima'', ''11999990000'') ->> ''erro'') is null', :'vid'), 'true', 'o mesmo telefone pode ter dois pedidos esperando');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 660, 0, ''Bia Lima'', ''11999990000'') ->> ''erro''', :'vid'), 'repetido', 'o terceiro pedido do mesmo telefone é recusado');
select pg_temp.espera('select coalesce(public.lx_marcar_estado(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'')::text, ''nada'')', 'nada', 'código de pedido errado não mostra nada');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select count(*)::text from public.business_vitrines', '0', 'liberada não vê o link do dono');
select pg_temp.espera('select count(*)::text from public.business_pedidos', '0', 'liberada não vê os pedidos do dono');
select pg_temp.espera('with d as (update public.business_pedidos set estado = ''aceito'' returning 1) select count(*)::text from d', '0', 'liberada não aceita pedido do dono');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_vitrines (prof, dados) values (''manicure'', ''{}'')', 'intruso criar link de marcação');
select pg_temp.espera('select count(*)::text from public.business_pedidos', '0', 'intruso não vê pedido nenhum');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select count(*)::text from public.business_pedidos where estado = ''pedido''', '3', 'o dono vê os três pedidos');
select pg_temp.espera_erro('update public.business_pedidos set nome = ''Outro''', 'dono trocar o nome de quem pediu');
select pg_temp.espera(format('with d as (update public.business_pedidos set estado = ''aceito'' where id = %L returning 1) select count(*)::text from d', :'pid'), '1', 'o dono aceita um pedido');
select pg_temp.espera(format('select public.lx_marcar_estado(%L) ->> ''estado''', :'pid'), 'aceito', 'o cliente vê que foi aceito');
select pg_temp.espera(format('select jsonb_array_length(public.lx_marcar_ver(%L) -> ''ocupados'')::text', :'vid'), '3', 'o aceito segue tomado até a agenda nova ser publicada');
update public.business_vitrines set dados = jsonb_set(dados, array['dias', (current_date + 3)::text], '[[600, 720], [840, 1080]]'::jsonb);
select pg_temp.espera(format('select jsonb_array_length(public.lx_marcar_ver(%L) -> ''ocupados'')::text', :'vid'), '2', 'publicada a agenda nova, o aceito sai da lista de pedidos (já está fora dos livres)');
update public.business_vitrines set ativo = false;
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 3, 960, 0, ''Duda'', ''11977770000'') ->> ''erro''', :'vid'), 'pausado', 'link pausado não recebe pedido');
reset role;
-- em massa: com o link ligado de novo, depois de 12 esperando o link para de receber
update public.business_vitrines set ativo = true, dados = jsonb_set(dados, '{dias}', (select jsonb_object_agg((current_date + g)::text, '[[480, 1200]]'::jsonb) from generate_series(4, 8) g));
delete from public.business_pedidos;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera(format('select count(*)::text from generate_series(0, 13) g where (public.lx_marcar_pedir(%L, current_date + 4 + g / 6, 480 + (g %% 6) * 60, 0, ''Robô '' || g, ''119'' || lpad(g::text, 8, ''0'')) ->> ''erro'') is null', :'vid'), '12', 'de 14 pedidos seguidos, só 12 entram');
select pg_temp.espera(format('select public.lx_marcar_pedir(%L, current_date + 8, 480, 0, ''Mais um'', ''11955550000'') ->> ''erro''', :'vid'), 'cheio', 'com 12 esperando, o link para de receber');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business_apagar_tudo()::text', '1', 'apagar tudo leva o link');
reset role;
select pg_temp.espera('select (select count(*) from public.business_vitrines)::text || (select count(*) from public.business_pedidos)::text', '00', 'nenhum link nem pedido sobrou');

-- 8. link de aprovação (migração 0033): quem tem o link responde uma vez; vencido, cancelado ou trocado não mostra preço nem aceita resposta
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_aprovacoes (id, ref, dados) values (''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'', ''t'', ''{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}'')', 'dono escolher o código do link');
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, dados, vence_em) values (''t'', ''{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}'', now() + interval ''9 years'')', 'dono mudar o prazo do link');
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, dados, resposta) values (''t'', ''{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}'', ''{1,1}'')', 'dono criar link já aprovado');
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, versao, dados) values (''t'', 1, ''{"linhas":[]}'')', 'link sem nenhum preço');
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, versao, dados) values (''t'', 1, ''{}'')', 'link sem a lista de preços');
insert into public.business_aprovacoes (ref, versao, dados) values ('t1', 1, '{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}');
insert into public.business_aprovacoes (ref, versao, dados) values ('t2', 1, '{"prof":"encanador","modo":"tudo","de":"Paulo","linhas":[["Visita",6000],["Conserto",18000]]}');
insert into public.business_aprovacoes (ref, versao, dados) values ('t3', 1, '{"prof":"encanador","modo":"tudo","de":"Paulo","linhas":[["Visita",6000],["Conserto",18000]]}');
insert into public.business_aprovacoes (ref, versao, dados) values ('t4', 1, '{"prof":"encanador","modo":"tudo","de":"Paulo","linhas":[["Visita",6000],["Conserto",18000]]}');
select id as a1 from public.business_aprovacoes where ref = 't1' and versao = 1 \gset
select id as a2 from public.business_aprovacoes where ref = 't2' and versao = 1 \gset
select id as a3 from public.business_aprovacoes where ref = 't3' and versao = 1 \gset
select id as a4 from public.business_aprovacoes where ref = 't4' and versao = 1 \gset
select pg_temp.espera('select bool_and(vence_em = criado_em + interval ''15 days'')::text from public.business_aprovacoes', 'true', 'o link vale 15 dias');
select pg_temp.espera_erro('update public.business_aprovacoes set resposta = ''{1,1}'', respondido_em = now()', 'dono responder no lugar do cliente');
select pg_temp.espera_erro('update public.business_aprovacoes set dados = ''{"prof":"encanador","modo":"tudo","de":"Paulo","linhas":[["Visita",6000],["Conserto",18000]]}''', 'dono mudar o preço de um link já mandado');
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera_erro('select count(*) from public.business_aprovacoes', 'visitante ler a tabela de aprovações');
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, versao, dados) values (''z'', 1, ''{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}'')', 'visitante criar link');
select pg_temp.espera('select coalesce(public.lx_aprovacao_ver(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'')::text, ''nada'')', 'nada', 'código errado não mostra nada');
select pg_temp.espera('select coalesce(public.lx_aprovacao_responder(''bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'', ''{1}'')::text, ''nada'')', 'nada', 'código errado não responde nada');
select pg_temp.espera(format('select public.lx_aprovacao_ver(%L) ->> ''estado''', :'a1'), 'aberto', 'com o link, o cliente vê os preços sem login');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, ''{1}'')', :'a1'), 'responder só uma das duas peças');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, ''{1,3}'')', :'a1'), 'resposta que não existe');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, ''{1,null}'')', :'a1'), 'peça sem resposta');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, ''{{1,2}}'')', :'a1'), 'resposta fora do formato');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, null)', :'a1'), 'resposta vazia');
select pg_temp.espera_erro(format('select public.lx_aprovacao_responder(%L, ''{1,2}'')', :'a2'), 'aprovar metade onde a resposta é uma só');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{1,2}'') ->> ''resposta''', :'a1'), '[1, 2]', 'o cliente aprova uma peça e recusa a outra');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{2,2}'', 1) ->> ''resposta''', :'a1'), '[1, 2]', 'a segunda resposta não troca a primeira');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{2,2}'', 2) ->> ''motivo''', :'a2'), '2', 'quem não quis pode dizer o motivo');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select count(*)::text from public.business_aprovacoes', '0', 'liberada não vê as aprovações do dono');
select pg_temp.espera('with d as (update public.business_aprovacoes set cancelado_em = now() returning 1) select count(*)::text from d', '0', 'liberada não cancela link do dono');
select pg_temp.espera('with d as (delete from public.business_aprovacoes returning 1) select count(*)::text from d', '0', 'liberada não apaga aprovação do dono');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera_erro('insert into public.business_aprovacoes (ref, versao, dados) values (''i'', 1, ''{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}'')', 'intruso criar link de aprovação');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('with d as (update public.business_aprovacoes set cancelado_em = now() where ref in (''t1'', ''t3'') returning 1) select count(*)::text from d', '1', 'o dono cancela o que está aberto; o respondido não muda');
insert into public.business_aprovacoes (ref, versao, dados) values ('t1', 2, '{"prof":"mecanico","modo":"peca","de":"Oficina","linhas":[["Amortecedor",52000],["Correia",32000]]}');
insert into public.business_aprovacoes (ref, versao, dados) values ('t4', 2, '{"prof":"encanador","modo":"tudo","de":"Paulo","linhas":[["Visita",6000],["Conserto",18000]]}');
reset role;
update public.business_aprovacoes set vence_em = now() - interval '1 second' where ref = 't4' and versao = 2;
select id as a5 from public.business_aprovacoes where ref = 't4' and versao = 2 \gset
select id as a6 from public.business_aprovacoes where ref = 't1' and versao = 2 \gset
reset role;
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.espera(format('select public.lx_aprovacao_ver(%L) ->> ''estado''', :'a3'), 'cancelado', 'o cliente fica sabendo: cancelado');
select pg_temp.espera(format('select (public.lx_aprovacao_ver(%L) -> ''dados'' ? ''linhas'')::text', :'a3'), 'false', 'cancelado não mostra preço');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{1,1}'') ->> ''estado''', :'a3'), 'cancelado', 'cancelado não aceita resposta');
select pg_temp.espera(format('select public.lx_aprovacao_ver(%L) ->> ''estado''', :'a4'), 'trocado', 'o cliente fica sabendo: trocado');
select pg_temp.espera(format('select (public.lx_aprovacao_ver(%L) -> ''dados'' ? ''linhas'')::text', :'a4'), 'false', 'trocado não mostra preço');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{1,1}'') ->> ''estado''', :'a4'), 'trocado', 'trocado não aceita resposta');
select pg_temp.espera(format('select public.lx_aprovacao_ver(%L) ->> ''estado''', :'a5'), 'vencido', 'o cliente fica sabendo: vencido');
select pg_temp.espera(format('select (public.lx_aprovacao_ver(%L) -> ''dados'' ? ''linhas'')::text', :'a5'), 'false', 'vencido não mostra preço');
select pg_temp.espera(format('select public.lx_aprovacao_responder(%L, ''{1,1}'') ->> ''estado''', :'a5'), 'vencido', 'vencido não aceita resposta');
select pg_temp.espera(format('select (public.lx_aprovacao_ver(%1$L) ->> ''estado'') || (public.lx_aprovacao_ver(%1$L) ->> ''novo'')', :'a1'), 'respondidotrue', 'preço novo: o aceite antigo continua guardado e avisa que há outro link');
select pg_temp.espera(format('select public.lx_aprovacao_ver(%L) ->> ''estado''', :'a6'), 'aberto', 'o link novo pede outra resposta');
reset role;
set role authenticated; select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"oauth"}]}', false);
select pg_temp.espera('select public.lx_business_apagar_tudo()::text', '6', 'apagar tudo leva os links de aprovação');
reset role;

\echo TODOS OS TESTES DE SEGURANÇA PASSARAM
