-- =====================================================================================================
-- Lectnex PRO · migração 0003 · Fase 2 (patrimônio): carteiras, ativos, movimentações e histórico de alterações.
-- As POSIÇÕES não são gravadas: são sempre recalculadas a partir das movimentações (pro/calc.js), para nunca
-- divergirem. Valores em numeric (precisão decimal exata, sem erro de ponto flutuante).
-- Toda tabela: RLS com lx_autorizado() + dono da linha = usuário logado.
-- =====================================================================================================

-- ---------- carteiras (ex.: "Toro · ações", "Inter · renda fixa", "Avenue · EUA") ----------
create table if not exists public.pro_carteiras (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
    nome        text not null check (char_length(nome) between 1 and 60),
    instituicao text check (char_length(instituicao) <= 60),
    moeda       text not null default 'BRL' check (moeda in ('BRL', 'USD')),
    criado_em   timestamptz not null default now(),
    unique (user_id, nome)
);

-- ---------- ativos (cadastro do próprio usuário; nada vem de base de terceiros) ----------
create table if not exists public.pro_ativos (
    id        uuid primary key default gen_random_uuid(),
    user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
    codigo    text not null check (char_length(codigo) between 1 and 40),        -- ticker (PETR4, IVVB11, AAPL) ou nome curto (CDB Inter 2028)
    nome      text check (char_length(nome) <= 120),
    classe    text not null check (classe in ('acao', 'fii', 'etf', 'bdr', 'tesouro', 'cdb', 'lci_lca', 'debenture', 'previdencia',
                                              'acao_us', 'etf_us', 'reit', 'cripto', 'caixa', 'outro')),
    moeda     text not null default 'BRL' check (moeda in ('BRL', 'USD')),
    setor     text check (char_length(setor) <= 60),
    pais      text not null default 'BR' check (char_length(pais) = 2),
    criado_em timestamptz not null default now(),
    unique (user_id, codigo)
);

-- ---------- movimentações ----------
create table if not exists public.pro_movimentacoes (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
    carteira_id uuid not null references public.pro_carteiras (id) on delete restrict,
    ativo_id    uuid not null references public.pro_ativos (id) on delete restrict,
    data        date not null check (data between '1990-01-01' and current_date + 400),
    tipo        text not null check (tipo in ('compra', 'venda', 'dividendo', 'jcp', 'rendimento', 'amortizacao',
                                              'desdobramento', 'grupamento', 'bonificacao', 'taxa', 'imposto',
                                              'transferencia_entrada', 'transferencia_saida', 'saldo_inicial')),
    quantidade  numeric(28, 10) check (quantidade is null or quantidade >= 0),
    preco       numeric(28, 10) check (preco is null or preco >= 0),         -- preço unitário (compra/venda/saldo inicial/bonificação)
    valor       numeric(20, 2) check (valor is null or valor >= 0),          -- valor em dinheiro (proventos, taxas, impostos)
    taxas       numeric(20, 2) not null default 0 check (taxas >= 0),        -- corretagem/emolumentos da operação
    fator       numeric(20, 10) check (fator is null or fator > 0),          -- desdobramento/grupamento (ex.: 2 = 1 vira 2)
    observacao  text check (char_length(observacao) <= 300),
    origem      text not null default 'manual' check (origem in ('manual', 'importacao')),
    importacao  uuid,                                                         -- lote de importação (para desfazer)
    assinatura  text not null,                                                -- impressão digital para bloquear duplicidade
    criado_em   timestamptz not null default now(),
    alterado_em timestamptz not null default now(),
    unique (user_id, assinatura)
);
create index if not exists pro_mov_user_data on public.pro_movimentacoes (user_id, data);
create index if not exists pro_mov_ativo on public.pro_movimentacoes (ativo_id);

-- assinatura = mesma carteira + ativo + data + tipo + quantidade + preço + valor → duplicidade é recusada pelo banco
create or replace function public.lx_mov_assinar() returns trigger language plpgsql set search_path = '' as $$
begin
    new.assinatura := md5(concat_ws('|', new.carteira_id, new.ativo_id, new.data, new.tipo,
                          coalesce(new.quantidade, 0)::text, coalesce(new.preco, 0)::text, coalesce(new.valor, 0)::text,
                          coalesce(new.fator, 0)::text, coalesce(new.observacao, '')));
    new.alterado_em := now();
    return new;
end $$;
drop trigger if exists pro_mov_assinar on public.pro_movimentacoes;
create trigger pro_mov_assinar before insert or update on public.pro_movimentacoes for each row execute function public.lx_mov_assinar();

-- ---------- histórico de alterações (quem mudou o quê e quando; só leitura pela API) ----------
create table if not exists public.pro_mov_historico (
    id        bigint generated always as identity primary key,
    user_id   uuid not null,
    mov_id    uuid not null,
    acao      text not null check (acao in ('insert', 'update', 'delete')),
    antes     jsonb,
    depois    jsonb,
    quando    timestamptz not null default now()
);
create index if not exists pro_mov_hist_user on public.pro_mov_historico (user_id, quando desc);
create or replace function public.lx_mov_historico() returns trigger language plpgsql security definer set search_path = '' as $$
begin
    insert into public.pro_mov_historico (user_id, mov_id, acao, antes, depois)
    values (coalesce(new.user_id, old.user_id), coalesce(new.id, old.id), lower(tg_op),
            case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
    return coalesce(new, old);
end $$;
drop trigger if exists pro_mov_hist on public.pro_movimentacoes;
create trigger pro_mov_hist after insert or update or delete on public.pro_movimentacoes for each row execute function public.lx_mov_historico();

-- ---------- regras de acesso ----------
do $$
declare t text;
begin
    foreach t in array array['pro_carteiras', 'pro_ativos', 'pro_movimentacoes'] loop
        execute format('alter table public.%I enable row level security', t);
        execute format('alter table public.%I force row level security', t);
        execute format('revoke all on public.%I from anon, authenticated', t);
        execute format('grant select, insert, update, delete on public.%I to authenticated', t);
        execute format('drop policy if exists %I on public.%I', t || '_dono', t);
        execute format('create policy %I on public.%I for all to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid())) with check ((select public.lx_autorizado()) and user_id = (select auth.uid()))', t || '_dono', t);
    end loop;
end $$;
alter table public.pro_mov_historico enable row level security;
alter table public.pro_mov_historico force row level security;
revoke all on public.pro_mov_historico from anon, authenticated;
grant select on public.pro_mov_historico to authenticated;
drop policy if exists pro_mov_historico_ler on public.pro_mov_historico;
create policy pro_mov_historico_ler on public.pro_mov_historico for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));

-- carteira e ativo de uma movimentação precisam ser do mesmo dono (não dá para apontar para a linha de outro usuário)
create or replace function public.lx_mov_checa_dono() returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if not exists (select 1 from public.pro_carteiras c where c.id = new.carteira_id and c.user_id = new.user_id)
       or not exists (select 1 from public.pro_ativos a where a.id = new.ativo_id and a.user_id = new.user_id) then
        raise exception 'carteira ou ativo inválido' using errcode = '42501';
    end if;
    return new;
end $$;
drop trigger if exists pro_mov_checa_dono on public.pro_movimentacoes;
create trigger pro_mov_checa_dono before insert or update on public.pro_movimentacoes for each row execute function public.lx_mov_checa_dono();

insert into public.pro_migracoes (versao) values ('0003_patrimonio') on conflict do nothing;
