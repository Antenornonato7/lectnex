-- =====================================================================================================
-- Lectnex PRO · Fase 1 (fundação) · migração 0001
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- Modelo de segurança
--   * Quem pode entrar: só e-mails da tabela pro_autorizados (gravada pelo dono no painel do Supabase;
--     ninguém a lê nem escreve pela API).
--   * A checagem acontece NO BANCO (Row Level Security) em toda tabela privada: esconder a página não é a proteção.
--   * E-mail precisa estar confirmado (no login Google, o Google confirma).
--   * Se o dono ativar o 2º fator (TOTP), toda leitura/escrita passa a exigir a sessão com 2º fator (aal2).
--   * O visitante anônimo (chave pública) não lê nada; só pode chamar lx_ping (usado pelo robô que evita a pausa do
--     plano gratuito) e não recebe dado nenhum.
-- =====================================================================================================

-- ---------- lista de autorizados (só o painel do Supabase mexe) ----------
create table if not exists public.pro_autorizados (
    email     text primary key check (email = lower(email) and position('@' in email) > 1),
    criado_em timestamptz not null default now()
);
alter table public.pro_autorizados enable row level security;
alter table public.pro_autorizados force row level security;
revoke all on public.pro_autorizados from anon, authenticated;

-- ---------- quem está pedindo é autorizado? ----------
create or replace function public.lx_autorizado() returns boolean
language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null
       and exists (
            select 1
              from auth.users u
              join public.pro_autorizados a on a.email = lower(u.email)
             where u.id = auth.uid()
               and u.email_confirmed_at is not null)
       and (
            coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
            or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;
revoke all on function public.lx_autorizado() from public, anon;
grant execute on function public.lx_autorizado() to authenticated;

-- ---------- registro de acessos (tentativas autorizadas e negadas) ----------
create table if not exists public.pro_acessos (
    id         bigint generated always as identity primary key,
    quando     timestamptz not null default now(),
    user_id    uuid,
    email      text,
    autorizado boolean not null,
    evento     text not null check (char_length(evento) <= 40),
    navegador  text check (char_length(navegador) <= 300)
);
create index if not exists pro_acessos_quando on public.pro_acessos (quando desc);
create index if not exists pro_acessos_user on public.pro_acessos (user_id, quando desc);
alter table public.pro_acessos enable row level security;
alter table public.pro_acessos force row level security;
revoke all on public.pro_acessos from anon, authenticated;
grant select on public.pro_acessos to authenticated;
drop policy if exists pro_acessos_ler on public.pro_acessos;
create policy pro_acessos_ler on public.pro_acessos for select to authenticated using ((select public.lx_autorizado()));

-- grava um evento de acesso (login, negado, logout…). Limite: 20 eventos por minuto por usuário.
-- Devolve se o usuário é autorizado, para a página decidir o que mostrar (a proteção dos dados continua no RLS).
create or replace function public.lx_registrar_acesso(p_evento text, p_navegador text default null) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
    ok    boolean := public.lx_autorizado();
    n     integer;
    mail  text;
begin
    if auth.uid() is null then
        raise exception 'sessão inválida' using errcode = '28000';
    end if;
    select count(*) into n from public.pro_acessos where user_id = auth.uid() and quando > now() - interval '1 minute';
    if n >= 20 then
        raise exception 'muitas requisições; tente em um minuto' using errcode = '54000';
    end if;
    select lower(u.email) into mail from auth.users u where u.id = auth.uid();
    insert into public.pro_acessos (user_id, email, autorizado, evento, navegador)
    values (auth.uid(), mail, ok, left(coalesce(p_evento, '?'), 40), left(p_navegador, 300));
    return ok;
end
$$;
revoke all on function public.lx_registrar_acesso(text, text) from public, anon;
grant execute on function public.lx_registrar_acesso(text, text) to authenticated;

-- ---------- preferências do terminal (widgets, menu recolhido, modo privacidade…) ----------
create table if not exists public.pro_config (
    user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    prefs         jsonb not null default '{}'::jsonb check (pg_column_size(prefs) < 65536),
    atualizado_em timestamptz not null default now()
);
alter table public.pro_config enable row level security;
alter table public.pro_config force row level security;
revoke all on public.pro_config from anon, authenticated;
grant select, insert, update on public.pro_config to authenticated;
drop policy if exists pro_config_ler on public.pro_config;
drop policy if exists pro_config_criar on public.pro_config;
drop policy if exists pro_config_mudar on public.pro_config;
create policy pro_config_ler   on public.pro_config for select to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy pro_config_criar on public.pro_config for insert to authenticated with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));
create policy pro_config_mudar on public.pro_config for update to authenticated using ((select public.lx_autorizado()) and user_id = (select auth.uid()))
                                                                                with check ((select public.lx_autorizado()) and user_id = (select auth.uid()));

-- ---------- ping do robô (evita a pausa do plano gratuito; não devolve dado nenhum) ----------
create or replace function public.lx_ping() returns text
language sql stable security definer set search_path = '' as $$ select 'ok'::text $$;
revoke all on function public.lx_ping() from public;
grant execute on function public.lx_ping() to anon, authenticated;

-- ---------- versão do esquema (para as próximas migrações) ----------
create table if not exists public.pro_migracoes (versao text primary key, aplicada_em timestamptz not null default now());
alter table public.pro_migracoes enable row level security;
revoke all on public.pro_migracoes from anon, authenticated;
insert into public.pro_migracoes (versao) values ('0001_fundacao') on conflict do nothing;
