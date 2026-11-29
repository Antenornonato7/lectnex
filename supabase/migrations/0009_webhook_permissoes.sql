-- Lectnex PRO · migração 0009 · permissões mínimas da função "tradingview" (papel service_role, só no servidor).
-- Neste projeto, tabelas novas não dão leitura/escrita automática ao service_role: sem isto a função não grava sinais nem recusas.
grant select, update (ultimo_uso) on public.pro_webhook_tokens to service_role;
grant select, insert on public.pro_sinais to service_role;
grant insert on public.pro_webhook_falhas to service_role;
grant usage on sequence public.pro_webhook_falhas_id_seq to service_role;
grant select (user_id, prefs) on public.pro_config to service_role;   -- preferências do aviso no celular
insert into public.pro_migracoes (versao) values ('0009_webhook_permissoes') on conflict do nothing;
