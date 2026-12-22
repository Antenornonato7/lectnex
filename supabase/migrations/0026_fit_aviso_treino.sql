-- Lectnex PRO · migração 0026 · aviso do treino no celular (Lectnex Fit), 22/12/2026.
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente.
-- Precisa da função resumo-mensal atualizada (com o tipo 'treino'); sem ela, a chamada só volta sem enviar nada.
--
-- O que muda
--   * A função resumo-mensal (service_role) passa a ler, do Fit, só a configuração/rotina (fit_dados) e a data dos treinos (fit_sessoes).
--     Ninguém do app ganha acesso novo: as regras de cada pessoa só com as próprias linhas (0025) continuam iguais.
--   * A cada 15 minutos o banco confere se alguém ligou o aviso; só nesse caso chama a função, que decide quem está no horário.

grant select (user_id, dados) on public.fit_dados to service_role;
grant select (user_id, dados, apagado) on public.fit_sessoes to service_role;

create or replace function public.lx_fit_aviso_cron() returns void
language plpgsql security definer set search_path = '' as $$
begin
    if not exists (select 1 from public.fit_dados d where d.dados -> 'aviso' ->> 'on' = 'true') then return; end if;
    perform net.http_post(
        url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
        headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56',
                                      'x-lx-cron', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'lx_cron_resumo')),
        body := jsonb_build_object('tipo', 'treino'),
        timeout_milliseconds := 20000);
exception when others then
    raise warning 'aviso do treino não chamado: %', sqlerrm;
end $$;
revoke all on function public.lx_fit_aviso_cron() from public, anon, authenticated;

select cron.unschedule('lx-fit-aviso') where exists (select 1 from cron.job where jobname = 'lx-fit-aviso');
select cron.schedule('lx-fit-aviso', '*/15 * * * *', $cron$ select public.lx_fit_aviso_cron(); $cron$);

insert into public.pro_migracoes (versao) values ('0026_fit_aviso_treino') on conflict do nothing;
