-- Lectnex PRO · migração 0030 · Lectnex Business (30/12/2026).
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- O que muda
--   * Quem usa o Business: só o dono do PRO. Os outros membros do PRO NÃO entram.
--     Para liberar mais alguém no futuro, o dono grava o e-mail em business_liberados pelo painel do Supabase
--     (a pessoa também precisa estar em pro_autorizados). O app não lê nem escreve nessa lista.
--   * business_dados: uma linha por pessoa com as preferências (profissões escolhidas, metas, ajustes).
--   * business_itens: uma linha por registro (lançamento, cliente, serviço, combinado...). O campo "tipo" diz o que é.
--     Apagar um registro marca "apagado" e esvazia os dados (assim o outro aparelho também apaga).
--   * Cada pessoa lê e grava SÓ as próprias linhas. A hora de atualização é sempre a do servidor.
--   * lx_business_apagar_tudo(): a pessoa apaga de verdade tudo o que é dela no Business.
--   * Nada aqui guarda senha, número de documento ou dado de saúde: isso é regra do app, conferida na revisão de cada entrega.

-- ---------- quem mais pode usar (vazio = só o dono) ----------
create table if not exists public.business_liberados (
    email     text primary key check (email = lower(email)),
    criado_em timestamptz not null default now()
);
alter table public.business_liberados enable row level security;
alter table public.business_liberados force row level security;
revoke all on public.business_liberados from anon, authenticated;

create or replace function public.lx_business() returns boolean
language sql stable security definer set search_path = '' as $$
    select public.lx_autorizado()
       and (public.lx_dono()
            or exists (
                select 1
                  from auth.users u
                  join public.business_liberados b on b.email = lower(u.email)
                 where u.id = auth.uid()))
$$;
revoke all on function public.lx_business() from public, anon;
grant execute on function public.lx_business() to authenticated;

-- ---------- dados ----------
create table if not exists public.business_dados (
    user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    dados         jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 262144),
    atualizado_em timestamptz not null default now()
);
create table if not exists public.business_itens (
    user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
    id            text not null check (length(id) between 1 and 64),
    tipo          text not null check (tipo ~ '^[a-z_]{1,24}$'),
    dados         jsonb check (dados is null or pg_column_size(dados) < 65536),
    apagado       boolean not null default false,
    atualizado_em timestamptz not null default now(),
    primary key (user_id, id)
);
create index if not exists business_itens_pessoa_atualizado on public.business_itens (user_id, atualizado_em);

-- hora do servidor em toda gravação
create or replace function public.lx_business_carimbo() returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;
revoke all on function public.lx_business_carimbo() from public, anon, authenticated;   -- função de gatilho: ninguém a chama pela API (mesmo padrão da 0028)
drop trigger if exists business_dados_carimbo on public.business_dados;
create trigger business_dados_carimbo before insert or update on public.business_dados for each row execute function public.lx_business_carimbo();
drop trigger if exists business_itens_carimbo on public.business_itens;
create trigger business_itens_carimbo before insert or update on public.business_itens for each row execute function public.lx_business_carimbo();

-- cada pessoa só com as próprias linhas, e só quem pode usar o Business
alter table public.business_dados enable row level security;
alter table public.business_dados force row level security;
alter table public.business_itens enable row level security;
alter table public.business_itens force row level security;
revoke all on public.business_dados, public.business_itens from anon, authenticated;
grant select, insert, update on public.business_dados, public.business_itens to authenticated;

drop policy if exists business_dados_ler on public.business_dados;
drop policy if exists business_dados_criar on public.business_dados;
drop policy if exists business_dados_mudar on public.business_dados;
create policy business_dados_ler   on public.business_dados for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_dados_criar on public.business_dados for insert to authenticated with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_dados_mudar on public.business_dados for update to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()))
                                                                                      with check ((select public.lx_business()) and user_id = (select auth.uid()));
drop policy if exists business_itens_ler on public.business_itens;
drop policy if exists business_itens_criar on public.business_itens;
drop policy if exists business_itens_mudar on public.business_itens;
create policy business_itens_ler   on public.business_itens for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_itens_criar on public.business_itens for insert to authenticated with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_itens_mudar on public.business_itens for update to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()))
                                                                                      with check ((select public.lx_business()) and user_id = (select auth.uid()));

-- apagar tudo o que é meu (botão "Apagar todos os meus dados"): apaga de verdade, só as linhas de quem chama
create or replace function public.lx_business_apagar_tudo() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; m integer := 0;
begin
    if not public.lx_business() then raise exception 'não autorizado'; end if;
    delete from public.business_itens where user_id = auth.uid(); get diagnostics n = row_count;
    delete from public.business_dados where user_id = auth.uid(); get diagnostics m = row_count;
    return n + m;
end $$;
revoke all on function public.lx_business_apagar_tudo() from public, anon;
grant execute on function public.lx_business_apagar_tudo() to authenticated;

insert into public.pro_migracoes (versao) values ('0030_business') on conflict do nothing;
