-- Lectnex PRO · 0024: aviso no celular do dono quando uma pessoa convidada (papel 'membro') entra no PRO pela primeira vez.
-- Como funciona: um gatilho em pro_acessos percebe o primeiro acesso AUTORIZADO de um membro e chama a função
-- resumo-mensal (tipo 'novo_membro') pelo pg_net, com o mesmo segredo do Vault dos outros avisos (0013).
-- A função manda o push pelo OneSignal só para o(s) dono(s). O login dela nunca falha por causa do aviso:
-- qualquer erro aqui vira só um WARNING no log do banco.
-- Precisa da função resumo-mensal atualizada (com o tipo 'novo_membro'); sem ela, a chamada só volta sem enviar nada.

-- leitura mínima para a função (service_role): quem é dono/membro e quando cada um entrou (como na 0009 e na 0013,
-- neste projeto tabelas novas não dão leitura automática ao service_role)
grant select (email, papel) on public.pro_autorizados to service_role;
grant select (user_id, email, quando, autorizado) on public.pro_acessos to service_role;

create or replace function public.lx_aviso_novo_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if not new.autorizado or new.user_id is null then return new; end if;
    if not exists (select 1 from public.pro_autorizados a where a.email = lower(new.email) and a.papel = 'membro') then return new; end if;
    if exists (select 1 from public.pro_acessos p where p.user_id = new.user_id and p.autorizado and p.id <> new.id) then return new; end if;
    begin
        perform net.http_post(
            url := 'https://eydeezhmozolbjlwbrvv.supabase.co/functions/v1/resumo-mensal',
            headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56',
                                          'x-lx-cron', (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'lx_cron_resumo')),
            body := jsonb_build_object('tipo', 'novo_membro'));
    exception when others then
        raise warning 'aviso de novo membro não enviado: %', sqlerrm;
    end;
    return new;
end
$$;
revoke all on function public.lx_aviso_novo_membro() from public, anon, authenticated;

drop trigger if exists lx_aviso_novo_membro on public.pro_acessos;
create trigger lx_aviso_novo_membro after insert on public.pro_acessos
    for each row execute function public.lx_aviso_novo_membro();

insert into public.pro_migracoes (versao) values ('0024_aviso_novo_membro') on conflict do nothing;
