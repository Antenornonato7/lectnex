-- Teste da migração 0029: sessão do Google (campo "amr" do login) e memória do Lectnex AI separada por pessoa.
-- Rodado por: bash tests/pro/rls.sh tests/pro/rls_sessao_google.sql. Qualquer falha aborta com erro.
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
\i supabase/migrations/0025_fit_sincronizar.sql
\i supabase/migrations/0028_fecha_funcoes_internas.sql
create function pg_temp.sou(quem text, metodos text, aal text default 'aal1') returns void language sql as $$
    select set_config('request.jwt.claims', jsonb_strip_nulls(jsonb_build_object('role', 'authenticated', 'aal', aal,
        'sub', case quem when 'dono' then '11111111-1111-1111-1111-111111111111' when 'ela' then '55555555-5555-5555-5555-555555555555' else '22222222-2222-2222-2222-222222222222' end,
        'amr', (select jsonb_agg(jsonb_build_object('method', m, 'timestamp', 1798250000)) from unnest(string_to_array(metodos, ',')) m)))::text, false) $$;
grant execute on function pg_temp.sou(text, text, text) to authenticated;
insert into auth.users values ('22222222-2222-2222-2222-222222222222', 'intruso@gmail.com', now());
insert into auth.identities values ('22222222-2222-2222-2222-222222222222', 'google', '{"email":"intruso@gmail.com","email_verified":true}');

-- 0. o que o dono já tem guardado antes da 0029 continua valendo depois dela
set role authenticated;
select pg_temp.sou('dono', 'oauth');
select public.pro_ia_gravar('pregao|2026-12-23', 'pregao', 'x', 'resumo verdadeiro', 'g');
select public.pro_ia_gravar('h-manchete', 'manchete', 'x', 'leitura verdadeira', 'g');
select public.pro_ia_gravar('h-pergunta', 'pergunta', 'x', 'resposta do dono', 'g');
reset role;
insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta) values ('h-antiga', 'pergunta', 'x', 'pergunta antiga do dono');

\i supabase/migrations/0029_sessao_google_ia.sql
\i supabase/migrations/0029_sessao_google_ia.sql
select pg_temp.espera($q$select count(*)::text from public.pro_migracoes where versao = '0029_sessao_google_ia'$q$, '1', 'migração registrada uma vez');
set role authenticated;

-- 1. como a sessão foi aberta
select pg_temp.sou('dono', 'oauth'); select pg_temp.espera('select public.lx_papel()', 'dono', 'dono pelo Google');
select pg_temp.sou('ela', 'oauth'); select pg_temp.espera('select public.lx_papel()', 'membro', 'membro pelo Google');
select pg_temp.sou('dono', 'oauth,token_refresh'); select pg_temp.espera('select public.lx_papel()', 'dono', 'dono com sessão renovada');
do $$ declare m text; begin
    foreach m in array array['otp', 'magiclink', 'password', 'recovery', 'email/signup', 'invite', 'anonymous', 'token_refresh', 'totp', 'sso/saml', 'web3', 'oauth_provider/authorization_code'] loop
        perform pg_temp.sou('dono', m); perform pg_temp.espera('select coalesce(public.lx_papel(), ''nenhum'')', 'nenhum', 'dono com sessão por ' || m);
        perform pg_temp.sou('dono', m, 'aal2'); perform pg_temp.espera('select public.lx_autorizado()::text', 'false', 'idem com aal2, ' || m);
    end loop; end $$;
select pg_temp.sou('dono', null); select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'sessão sem amr');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":"oauth"}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'amr em formato estranho não abre');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1","amr":[{"method":"otp"}],"user_metadata":{"amr":[{"method":"oauth"}],"papel":"dono"}}', false);
select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'amr falso nos dados do usuário');
select pg_temp.sou('intruso', 'oauth'); select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'Google de quem não está na lista');
-- sessão por código não lê, não grava e fica registrada como negada
select pg_temp.sou('dono', 'otp'); select pg_temp.espera('select public.lx_registrar_acesso(''login'')::text', 'false', 'sessão por código pede para entrar');
select pg_temp.espera('select count(*)::text from public.pro_ia_pregoes(10)', '0', 'sessão por código lê o Diário do mercado');
select pg_temp.espera_erro($q$insert into public.pro_carteiras (nome) values ('x')$q$, 'sessão por código grava carteira');
select pg_temp.espera_erro($q$insert into public.fit_dados (dados) values ('{}')$q$, 'sessão por código grava no Fit');
select pg_temp.espera_erro($q$select public.pro_ia_gravar('pregao|2026-12-23', 'pregao', 'x', 'y', 'g')$q$, 'sessão por código grava na IA');
select pg_temp.sou('dono', 'oauth'); select pg_temp.espera('select count(*)::text from public.pro_acessos where not autorizado', '1', 'dono vê a tentativa negada');

-- 2. PRO e Fit continuam gravando com a sessão do Google
insert into public.pro_carteiras (nome) values ('Demo'); select pg_temp.espera('select count(*)::text from public.pro_carteiras', '1', 'dono grava carteira');
insert into public.fit_dados (dados) values ('{}'); select pg_temp.espera('select count(*)::text from public.fit_dados', '1', 'dono grava no Fit');
select pg_temp.sou('ela', 'oauth'); insert into public.fit_dados (dados) values ('{}'); select pg_temp.espera('select count(*)::text from public.fit_dados', '1', 'membro grava no Fit e vê só o dela');

-- 3. resumo do pregão e manchete: membro não troca o que o dono vê
select public.pro_ia_gravar('pregao|2026-12-23', 'pregao', 'x', 'resumo falso', 'g');
select public.pro_ia_gravar('pregao|2026-12-28', 'pregao', 'x', 'resumo plantado antes', 'g');
select public.pro_ia_gravar('pregao|2026-99-99', 'manchete', 'x', 'data inválida', 'g');
select public.pro_ia_gravar('h-manchete', 'manchete', 'x', 'leitura falsa', 'g');
select public.pro_ia_gravar('h-manchete', 'qualquer', 'x', 'leitura falsa', 'g');
select public.pro_ia_gravar('11111111-1111-1111-1111-111111111111:h-pergunta', 'pregao', 'x', 'resposta falsa', 'g');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('pregao|2026-12-23')$q$, 'resumo verdadeiro', 'membro lê o resumo comum');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('pregao|2026-12-28')$q$, 'resumo plantado antes', 'membro lê o que ele mesmo gerou');
select pg_temp.espera($q$select count(*)::text from public.pro_ia_ler('h-pergunta')$q$, '0', 'membro lê pergunta do dono');
select pg_temp.sou('dono', 'oauth');
select pg_temp.espera($q$select string_agg(dia || '=' || resposta, ',') from public.pro_ia_pregoes(10)$q$, '2026-12-23=resumo verdadeiro', 'Diário do mercado do dono');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('pregao|2026-12-23')$q$, 'resumo verdadeiro', 'resumo que o dono lê');
select pg_temp.espera($q$select count(*)::text from public.pro_ia_ler('pregao|2026-12-28')$q$, '0', 'resumo plantado chega ao dono');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('h-manchete')$q$, 'leitura verdadeira', 'manchete que o dono lê');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('h-pergunta')$q$, 'resposta do dono', 'pergunta que o dono lê');
select pg_temp.espera($q$select resposta from public.pro_ia_ler('h-antiga')$q$, 'pergunta antiga do dono', 'pergunta antiga que o dono lê');
select public.pro_ia_gravar('pregao|2026-12-28', 'pregao', 'x', 'resumo do dono', 'g');
select pg_temp.sou('ela', 'oauth');
reset role; delete from public.pro_ia_cache where chave like '%2026-99-99'; set role authenticated;
select pg_temp.espera($q$select string_agg(dia || '=' || resposta, ',') from public.pro_ia_pregoes(10)$q$, '2026-12-28=resumo do dono,2026-12-23=resumo verdadeiro', 'Diário do membro: um por dia, o do dono vale');
select pg_temp.espera($q$select count(*)::text from public.pro_ia_pregoes(1)$q$, '1', 'limite de dias respeitado');
reset role;

-- 4. 2º fator do PRO: com o fator ativo, pede o código; Google + código entra; código do autenticador sem Google não
insert into auth.mfa_factors (user_id, status) values ('11111111-1111-1111-1111-111111111111', 'verified');
set role authenticated;
select pg_temp.sou('dono', 'oauth'); select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'com 2º fator ativo, só Google');
select pg_temp.sou('dono', 'totp,oauth', 'aal2'); select pg_temp.espera('select public.lx_papel()', 'dono', 'Google + 2º fator');
select pg_temp.sou('dono', 'totp,otp', 'aal2'); select pg_temp.espera('select public.lx_autorizado()::text', 'false', 'código de e-mail + 2º fator');
reset role; delete from auth.mfa_factors;
set role anon; select pg_temp.espera_erro('select public.lx_autorizado()', 'visitante chama lx_autorizado'); select pg_temp.espera_erro($q$select public.pro_ia_gravar('a', 'pregao', 'x', 'y', 'g')$q$, 'visitante grava na IA'); reset role;

-- 5. o desfazer devolve o comportamento de antes e a 0029 pode voltar depois
\i supabase/desfazer/0029_desfazer.sql
set role authenticated; select pg_temp.sou('dono', null); select pg_temp.espera('select public.lx_papel()', 'dono', 'depois de desfazer, como era antes'); reset role;
\i supabase/migrations/0029_sessao_google_ia.sql
set role authenticated; select pg_temp.sou('dono', null); select pg_temp.espera('select public.lx_autorizado()::text', 'false', '0029 aplicada de novo'); reset role;
do $$ begin raise notice 'TODOS OS TESTES DA SESSÃO DO GOOGLE E DO RESUMO PASSARAM'; end $$;
