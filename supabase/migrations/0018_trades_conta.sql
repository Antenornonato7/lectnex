-- Lectnex PRO · migração 0018 · Diário por conta (corretora × mesa proprietária/simulador)
-- conta: nome livre (ex.: "Santander", "Mesa Euroinvest"); ir: false = não entra no IR/DARF (mesa, simulador).
alter table public.pro_trades add column if not exists conta text check (conta is null or char_length(conta) between 1 and 40);
alter table public.pro_trades add column if not exists ir boolean not null default true;
grant select (ir) on public.pro_trades to service_role;   -- lembrete do DARF (resumo-mensal) ignora ir = false
insert into public.pro_migracoes (versao) values ('0018_trades_conta') on conflict do nothing;
