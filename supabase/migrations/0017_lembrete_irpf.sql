-- Lectnex PRO · migração 0017 · lembrete da declaração anual do IR (push):
-- 16/03 (temporada aberta) e 15/05 (reta final), 09h07 de Brasília (12h07 UTC). Texto em resumo-mensal (tipo 'irpf').
select cron.unschedule(jobname) from cron.job where jobname in ('lx-lembrete-irpf-mar', 'lx-lembrete-irpf-mai');
select cron.schedule('lx-lembrete-irpf-mar', '7 12 16 3 *', $cron$
  select net.http_post(
    url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56', 'x-lx-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'lx_cron_resumo')),
    body := '{"tipo":"irpf"}'::jsonb, timeout_milliseconds := 20000);
$cron$);
select cron.schedule('lx-lembrete-irpf-mai', '7 12 15 5 *', $cron$
  select net.http_post(
    url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56', 'x-lx-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'lx_cron_resumo')),
    body := '{"tipo":"irpf"}'::jsonb, timeout_milliseconds := 20000);
$cron$);
insert into public.pro_migracoes (versao) values ('0017_lembrete_irpf') on conflict do nothing;
