-- Lectnex PRO · migração 0031 · Lectnex Business, combinado com aceite (30/12/2026).
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- O que muda
--   * business_combinados: cada linha é UMA versão de um combinado que o profissional mandou para o cliente.
--     O "id" (sorteado, 122 bits) é o segredo do link. O texto do combinado não muda depois de criado:
--     mudar o combinado (um extra, por exemplo) cria outra versão, com outro link, que pede novo aceite.
--   * O profissional lê, cria e apaga SÓ as próprias linhas, e só se pode usar o Business. Ninguém edita.
--   * O cliente não tem cadastro. Com o link, ele chama duas funções:
--       lx_combinado_ver(id)            devolve o texto daquele combinado, se já foi aceito e se existe versão mais nova;
--       lx_combinado_aceitar(id, nome)  grava a data e o nome de quem aceitou, uma vez só.
--     Sem o id certo, as duas devolvem vazio. A tabela em si continua fechada para quem não tem login.
--   * Guarda do cliente: só o nome que ele digitar ao aceitar. Nada de documento.

create table if not exists public.business_combinados (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
    ref        text not null check (length(ref) between 1 and 64),           -- o registro do combinado no app
    versao     integer not null default 1 check (versao between 1 and 99),
    dados      jsonb not null check (pg_column_size(dados) < 16384),          -- o que o cliente vê
    aceito_em  timestamptz,
    aceito_por text check (aceito_por is null or length(aceito_por) between 2 and 60),
    criado_em  timestamptz not null default now(),
    unique (user_id, ref, versao)
);
alter table public.business_combinados enable row level security;
alter table public.business_combinados force row level security;
revoke all on public.business_combinados from anon, authenticated;
grant select, delete on public.business_combinados to authenticated;
grant insert (ref, versao, dados) on public.business_combinados to authenticated;   -- o aceite não pode ser escrito por quem cria

drop policy if exists business_combinados_ler on public.business_combinados;
drop policy if exists business_combinados_criar on public.business_combinados;
drop policy if exists business_combinados_apagar on public.business_combinados;
create policy business_combinados_ler    on public.business_combinados for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_combinados_criar  on public.business_combinados for insert to authenticated with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_combinados_apagar on public.business_combinados for delete to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));

-- o cliente, com o link
create or replace function public.lx_combinado_ver(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('dados', c.dados, 'versao', c.versao, 'aceito_em', c.aceito_em, 'aceito_por', c.aceito_por,
               'atual', not exists (select 1 from public.business_combinados n where n.user_id = c.user_id and n.ref = c.ref and n.versao > c.versao))
      from public.business_combinados c where c.id = p_id
$$;
create or replace function public.lx_combinado_aceitar(p_id uuid, p_nome text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare nome text := left(btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g')), 60); r jsonb;
begin
    if length(nome) < 2 then raise exception 'diga o seu nome' using errcode = '22023'; end if;
    update public.business_combinados set aceito_em = now(), aceito_por = nome where id = p_id and aceito_em is null;   -- só o primeiro aceite vale
    select jsonb_build_object('aceito_em', c.aceito_em, 'aceito_por', c.aceito_por) into r from public.business_combinados c where c.id = p_id;
    return r;
end $$;
revoke all on function public.lx_combinado_ver(uuid), public.lx_combinado_aceitar(uuid, text) from public;
grant execute on function public.lx_combinado_ver(uuid), public.lx_combinado_aceitar(uuid, text) to anon, authenticated;

-- "apagar todos os meus dados" passa a levar também os combinados enviados (mesma função da 0030, com uma linha a mais)
create or replace function public.lx_business_apagar_tudo() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; m integer := 0; k integer := 0;
begin
    if not public.lx_business() then raise exception 'não autorizado'; end if;
    delete from public.business_combinados where user_id = auth.uid(); get diagnostics k = row_count;
    delete from public.business_itens where user_id = auth.uid(); get diagnostics n = row_count;
    delete from public.business_dados where user_id = auth.uid(); get diagnostics m = row_count;
    return n + m + k;
end $$;
revoke all on function public.lx_business_apagar_tudo() from public, anon;
grant execute on function public.lx_business_apagar_tudo() to authenticated;

insert into public.pro_migracoes (versao) values ('0031_business_combinados') on conflict do nothing;
