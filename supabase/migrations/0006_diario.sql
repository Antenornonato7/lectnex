-- Lectnex PRO · migração 0006 · diário operacional (Trader PRO). Mesmas regras de segurança das outras tabelas:
-- só o dono autorizado (lx_autorizado) lê e grava, e só as próprias linhas. Histórico de alterações em pro_trades_historico.
create table if not exists public.pro_trades (
    id           uuid primary key default gen_random_uuid(),
    user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
    data         date not null,
    hora_entrada time,
    hora_saida   time,
    ativo        text not null check (char_length(ativo) between 1 and 20),
    multiplicador numeric(14, 6) not null check (multiplicador > 0),       -- R$ por ponto por contrato (WIN 0,20 · WDO 10)
    direcao      text not null check (direcao in ('compra', 'venda')),
    contratos    numeric(14, 4) not null check (contratos > 0),
    entrada      numeric(18, 6) not null,
    saida        numeric(18, 6) not null,
    stop         numeric(18, 6),
    alvo         numeric(18, 6),
    custos       numeric(14, 2) not null default 0 check (custos >= 0),
    estrategia   text check (char_length(estrategia) <= 60),
    regras_ok    boolean,
    nota         text check (char_length(nota) <= 2000),
    criado_em    timestamptz not null default now()
);
create index if not exists pro_trades_user_data on public.pro_trades (user_id, data desc);
alter table public.pro_trades enable row level security;
alter table public.pro_trades force row level security;
revoke all on public.pro_trades from anon, authenticated;
grant select, insert, update, delete on public.pro_trades to authenticated;
drop policy if exists pro_trades_dono on public.pro_trades;
create policy pro_trades_dono on public.pro_trades for all to authenticated
    using ((select public.lx_autorizado()) and user_id = (select auth.uid()))
    with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));

create table if not exists public.pro_trades_historico (
    id       bigserial primary key,
    user_id  uuid not null,
    trade_id uuid not null,
    acao     text not null check (acao in ('insert', 'update', 'delete')),
    antes    jsonb,
    depois   jsonb,
    quando   timestamptz not null default now()
);
alter table public.pro_trades_historico enable row level security;
alter table public.pro_trades_historico force row level security;
revoke all on public.pro_trades_historico from anon, authenticated;
grant select on public.pro_trades_historico to authenticated;
drop policy if exists pro_trades_historico_ler on public.pro_trades_historico;
create policy pro_trades_historico_ler on public.pro_trades_historico for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create or replace function public.lx_trades_historico() returns trigger language plpgsql security definer set search_path = '' as $$
begin
    insert into public.pro_trades_historico (user_id, trade_id, acao, antes, depois)
    values (coalesce(new.user_id, old.user_id), coalesce(new.id, old.id), lower(tg_op),
            case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
    return coalesce(new, old);
end $$;
revoke all on function public.lx_trades_historico() from public;
drop trigger if exists pro_trades_hist on public.pro_trades;
create trigger pro_trades_hist after insert or update or delete on public.pro_trades for each row execute function public.lx_trades_historico();
insert into public.pro_migracoes (versao) values ('0006_diario') on conflict do nothing;
