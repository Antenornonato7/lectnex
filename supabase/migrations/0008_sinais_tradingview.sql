-- Lectnex PRO · migração 0008 · recepção de alertas do TradingView (webhook privado) para os indicadores Lectnex.
-- Segurança:
--  * o TradingView não manda cabeçalho de autenticação: o endereço do webhook leva um TOKEN aleatório (não é senha de nenhuma conta);
--    o banco guarda só o hash SHA-256 do token. Revogar = desativar a linha; o token antigo deixa de funcionar na hora.
--  * a página (dono autorizado) lê os próprios sinais e gerencia os próprios tokens; só a função "tradingview" (service role, no servidor)
--    grava sinais e falhas. Ninguém de fora lê nada.
--  * dedupe por (user_id, evento_id); falhas registradas para monitoramento, sem guardar o token.
create table if not exists public.pro_webhook_tokens (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
    nome        text not null default 'TradingView' check (char_length(nome) between 1 and 60),
    token_hash  text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
    final       text not null check (char_length(final) = 4),           -- 4 últimos caracteres, só para reconhecer na lista
    ativo       boolean not null default true,
    criado_em   timestamptz not null default now(),
    ultimo_uso  timestamptz
);
alter table public.pro_webhook_tokens enable row level security;
alter table public.pro_webhook_tokens force row level security;
revoke all on public.pro_webhook_tokens from anon, authenticated;
grant select, insert, delete on public.pro_webhook_tokens to authenticated;
grant update (ativo, nome) on public.pro_webhook_tokens to authenticated;
drop policy if exists pro_webhook_tokens_dono on public.pro_webhook_tokens;
create policy pro_webhook_tokens_dono on public.pro_webhook_tokens for all to authenticated
    using ((select public.lx_autorizado()) and user_id = (select auth.uid()))
    with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));

create table if not exists public.pro_sinais (
    id           uuid primary key default gen_random_uuid(),
    user_id      uuid not null references auth.users (id) on delete cascade,
    token_id     uuid references public.pro_webhook_tokens (id) on delete set null,
    evento_id    text not null check (char_length(evento_id) between 1 and 120),
    indicador    text not null check (indicador in ('ancora', 'smc', 'elefante', 'ancora_smc', 'outro')),
    versao       text check (char_length(versao) <= 30),
    ticker       text not null check (char_length(ticker) between 1 and 30),
    contrato     text check (char_length(contrato) <= 20),
    timeframe    text not null check (char_length(timeframe) between 1 and 10),
    tipo         text not null check (char_length(tipo) between 1 and 40),
    direcao      text not null check (direcao in ('compra', 'venda', 'neutro')),
    preco        numeric(18, 6),
    stop         numeric(18, 6),
    alvo         numeric(18, 6),
    confirmado   boolean not null default true,      -- false = alerta de barra ainda aberta (pode repintar)
    atrasado     boolean not null default false,     -- chegou muito depois do fechamento da barra
    barra_em     timestamptz not null,
    enviado_em   timestamptz not null,
    recebido_em  timestamptz not null default now(),
    bruto        jsonb not null,
    unique (user_id, evento_id)
);
create index if not exists pro_sinais_user_recebido on public.pro_sinais (user_id, recebido_em desc);
alter table public.pro_sinais enable row level security;
alter table public.pro_sinais force row level security;
revoke all on public.pro_sinais from anon, authenticated;
grant select, delete on public.pro_sinais to authenticated;
drop policy if exists pro_sinais_ler on public.pro_sinais;
create policy pro_sinais_ler on public.pro_sinais for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));
drop policy if exists pro_sinais_apagar on public.pro_sinais;
create policy pro_sinais_apagar on public.pro_sinais for delete to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));

create table if not exists public.pro_webhook_falhas (
    id        bigserial primary key,
    user_id   uuid references auth.users (id) on delete cascade,  -- nulo quando o token não existe
    quando    timestamptz not null default now(),
    motivo    text not null check (char_length(motivo) <= 200),
    ip        text check (char_length(ip) <= 60)
);
create index if not exists pro_webhook_falhas_quando on public.pro_webhook_falhas (quando desc);
alter table public.pro_webhook_falhas enable row level security;
alter table public.pro_webhook_falhas force row level security;
revoke all on public.pro_webhook_falhas from anon, authenticated;
grant select on public.pro_webhook_falhas to authenticated;
drop policy if exists pro_webhook_falhas_ler on public.pro_webhook_falhas;
create policy pro_webhook_falhas_ler on public.pro_webhook_falhas for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));

insert into public.pro_migracoes (versao) values ('0008_sinais_tradingview') on conflict do nothing;
