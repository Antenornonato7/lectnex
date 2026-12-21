-- Lectnex PRO · migração 0025 · Lectnex Fit sincronizado na conta (21/12/2026).
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- O que muda
--   * fit_dados: uma linha por pessoa com a rotina, o perfil, os exercícios criados e as preferências do Fit.
--   * fit_sessoes: uma linha por treino feito. Apagar um treino marca "apagado" (assim o outro aparelho também apaga).
--   * Cada pessoa autorizada (dono ou membro) lê e grava SÓ as próprias linhas (user_id = auth.uid()).
--     Ninguém apaga linha pelo app; quem não está autorizado e o visitante anônimo não alcançam nada.
--   * A hora de atualização é sempre a do servidor (o aparelho não consegue mandar uma hora falsa).

create table if not exists public.fit_dados (
    user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    dados         jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 262144),
    atualizado_em timestamptz not null default now()
);
create table if not exists public.fit_sessoes (
    user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
    id            text not null check (length(id) between 1 and 64),
    dados         jsonb check (dados is null or pg_column_size(dados) < 65536),
    apagado       boolean not null default false,
    atualizado_em timestamptz not null default now(),
    primary key (user_id, id)
);
create index if not exists fit_sessoes_pessoa_atualizado on public.fit_sessoes (user_id, atualizado_em);

-- hora do servidor em toda gravação
create or replace function public.lx_fit_carimbo() returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists fit_dados_carimbo on public.fit_dados;
create trigger fit_dados_carimbo before insert or update on public.fit_dados for each row execute function public.lx_fit_carimbo();
drop trigger if exists fit_sessoes_carimbo on public.fit_sessoes;
create trigger fit_sessoes_carimbo before insert or update on public.fit_sessoes for each row execute function public.lx_fit_carimbo();

-- cada pessoa só com as próprias linhas
alter table public.fit_dados enable row level security;
alter table public.fit_dados force row level security;
alter table public.fit_sessoes enable row level security;
alter table public.fit_sessoes force row level security;
revoke all on public.fit_dados, public.fit_sessoes from anon, authenticated;
grant select, insert, update on public.fit_dados, public.fit_sessoes to authenticated;

drop policy if exists fit_dados_ler on public.fit_dados;
drop policy if exists fit_dados_criar on public.fit_dados;
drop policy if exists fit_dados_mudar on public.fit_dados;
create policy fit_dados_ler   on public.fit_dados for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy fit_dados_criar on public.fit_dados for insert to authenticated with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy fit_dados_mudar on public.fit_dados for update to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()))
                                                                            with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));
drop policy if exists fit_sessoes_ler on public.fit_sessoes;
drop policy if exists fit_sessoes_criar on public.fit_sessoes;
drop policy if exists fit_sessoes_mudar on public.fit_sessoes;
create policy fit_sessoes_ler   on public.fit_sessoes for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy fit_sessoes_criar on public.fit_sessoes for insert to authenticated with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy fit_sessoes_mudar on public.fit_sessoes for update to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()))
                                                                                with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));

insert into public.pro_migracoes (versao) values ('0025_fit_sincronizar') on conflict do nothing;
