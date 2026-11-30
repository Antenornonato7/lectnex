-- Lectnex PRO · migração 0011 · Painel LECTNEX ao vivo e Diário automático.
-- pro_lectnex_estados: o próprio indicador (3.6.2) manda, a cada candle de 9 min fechado, o conteúdo do painel dele (níveis, estado, saúde).
--   Só a função "tradingview" (service_role) grava; o dono lê. A função apaga estados com mais de 5 dias.
-- pro_trades.sinal_id: liga a operação do diário à entrada do LECTNEX que a originou (Diário automático: confirmar com um toque).
create table if not exists public.pro_lectnex_estados (
    id          bigserial primary key,
    user_id     uuid not null references auth.users (id) on delete cascade,
    evento_id   text not null check (char_length(evento_id) between 1 and 120),
    barra_em    timestamptz not null,
    recebido_em timestamptz not null default now(),
    dados       jsonb not null,
    unique (user_id, evento_id)
);
create index if not exists pro_lectnex_estados_user_barra on public.pro_lectnex_estados (user_id, barra_em desc);
alter table public.pro_lectnex_estados enable row level security;
alter table public.pro_lectnex_estados force row level security;
revoke all on public.pro_lectnex_estados from anon, authenticated;
grant select on public.pro_lectnex_estados to authenticated;
grant select, insert, delete on public.pro_lectnex_estados to service_role;
grant usage on sequence public.pro_lectnex_estados_id_seq to service_role;
drop policy if exists pro_lectnex_estados_ler on public.pro_lectnex_estados;
create policy pro_lectnex_estados_ler on public.pro_lectnex_estados for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));

alter table public.pro_trades add column if not exists sinal_id uuid references public.pro_sinais (id) on delete set null;
create unique index if not exists pro_trades_sinal_unico on public.pro_trades (user_id, sinal_id) where sinal_id is not null;
insert into public.pro_migracoes (versao) values ('0011_painel_lectnex') on conflict do nothing;
