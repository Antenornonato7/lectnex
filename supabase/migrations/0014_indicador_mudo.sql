-- Lectnex PRO · migração 0014 · aviso de "indicador mudo": dia de pregão, 10h07 de Brasília (13h07 UTC), seg–sex.
-- Mesma função e mesmo segredo do resumo mensal (0013), com {"tipo": "indicador"} no corpo.
select cron.unschedule('lx-indicador-mudo') where exists (select 1 from cron.job where jobname = 'lx-indicador-mudo');
select cron.schedule('lx-indicador-mudo', '7 13 * * 1-5', $cron$
  select net.http_post(
    url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56', 'x-lx-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'lx_cron_resumo')),
    body := '{"tipo":"indicador"}'::jsonb, timeout_milliseconds := 20000);
$cron$);
insert into public.pro_migracoes (versao) values ('0014_indicador_mudo') on conflict do nothing;
