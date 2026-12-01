-- Lectnex PRO · migração 0016 · lembrete do DARF 6015 (swing trade + day trade do mês anterior):
-- 5 dias úteis antes do vencimento e no dia do vencimento, 09h17 de Brasília (12h17 UTC), seg–sex.
-- Leitura mínima a mais para a função (service_role): taxas das movimentações, classe dos ativos e o Diário de trades.
grant select (taxas) on public.pro_movimentacoes to service_role;
grant select (classe) on public.pro_ativos to service_role;
grant select (user_id, data, direcao, entrada, saida, multiplicador, contratos, custos) on public.pro_trades to service_role;
select cron.unschedule('lx-lembrete-darf') where exists (select 1 from cron.job where jobname = 'lx-lembrete-darf');
select cron.schedule('lx-lembrete-darf', '17 12 * * 1-5', $cron$
  select net.http_post(
    url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56', 'x-lx-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'lx_cron_resumo')),
    body := '{"tipo":"darf"}'::jsonb, timeout_milliseconds := 20000);
$cron$);
insert into public.pro_migracoes (versao) values ('0016_lembrete_darf') on conflict do nothing;
