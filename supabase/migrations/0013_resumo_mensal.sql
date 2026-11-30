-- Lectnex PRO · migração 0013 · aviso mensal no celular (função "resumo-mensal"), agendado pelo próprio banco.
-- 1) Leitura mínima para a função (service_role): só as colunas usadas no aviso.
grant select (user_id, ativo_id, data, tipo, quantidade, preco, valor) on public.pro_movimentacoes to service_role;
grant select (id, user_id, codigo, moeda, rf_vencimento) on public.pro_ativos to service_role;
-- 2) Segredo do agendamento: o texto fica só no Vault; aqui guarda-se o hash SHA-256, que a função compara. Ninguém do app lê esta tabela.
create table if not exists public.pro_cron_segredo (id int primary key check (id = 1), hash text not null, criado_em timestamptz not null default now());
alter table public.pro_cron_segredo enable row level security;   -- sem políticas: nenhum usuário do app lê
revoke all on public.pro_cron_segredo from anon, authenticated;
grant select on public.pro_cron_segredo to service_role;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
do $$
declare t text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not exists (select 1 from vault.secrets where name = 'lx_cron_resumo') then
    perform vault.create_secret(t, 'lx_cron_resumo', 'segredo do agendamento do resumo mensal do Lectnex PRO');
    insert into public.pro_cron_segredo (id, hash) values (1, encode(extensions.digest(t, 'sha256'), 'hex'))
      on conflict (id) do update set hash = excluded.hash, criado_em = now();
  end if;
end $$;
-- 3) Todo dia 1º às 09h07 de Brasília (12h07 UTC)
select cron.unschedule('lx-resumo-mensal') where exists (select 1 from cron.job where jobname = 'lx-resumo-mensal');
select cron.schedule('lx-resumo-mensal', '7 12 1 * *', $cron$
  select net.http_post(
    url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56', 'x-lx-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'lx_cron_resumo')),
    body := '{}'::jsonb, timeout_milliseconds := 20000);
$cron$);
insert into public.pro_migracoes (versao) values ('0013_resumo_mensal') on conflict do nothing;
