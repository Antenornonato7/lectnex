-- Lectnex Business · link de aprovação (mecânico, encanador, pintor, técnico e costureira).
-- O profissional manda os preços por um link; o cliente, sem cadastro, toca em "Aprovo" ou "Não quero".
-- Regras: o código do link é sorteado (uuid); mostra só aquele trabalho; vale 15 dias; o profissional pode cancelar antes;
-- o texto enviado não muda; preço novo = versão nova, com outro link, e a resposta antiga continua guardada.
-- A resposta só entra pela função do cliente, uma vez. Do cliente fica só o primeiro nome. Nada de telefone, foto ou documento dele.
-- Desfazer: supabase/desfazer/0033_desfazer.sql

create table if not exists public.business_aprovacoes (
    id            uuid primary key default gen_random_uuid(),                 -- o código do link
    user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
    ref           text not null check (length(ref) between 1 and 64),         -- o trabalho no app
    versao        integer not null default 1 check (versao between 1 and 99),
    dados         jsonb not null check (pg_column_size(dados) < 16384         -- o que o cliente vê; linhas = [[nome, centavos], …]
                      and case when jsonb_typeof(dados -> 'linhas') = 'array' then jsonb_array_length(dados -> 'linhas') between 1 and 30 else false end),
    resposta      smallint[],                                                 -- uma por linha: 1 aprovou, 2 não quis
    motivo        smallint check (motivo between 1 and 3),                    -- só quando não quis nada: 1 preço, 2 vai esperar, 3 já resolveu
    respondido_em timestamptz,
    cancelado_em  timestamptz,
    vence_em      timestamptz not null default now() + interval '15 days',
    criado_em     timestamptz not null default now(),
    unique (user_id, ref, versao)
);
alter table public.business_aprovacoes enable row level security;
alter table public.business_aprovacoes force row level security;
revoke all on public.business_aprovacoes from anon, authenticated;
grant select, delete on public.business_aprovacoes to authenticated;
grant insert (ref, versao, dados) on public.business_aprovacoes to authenticated;   -- quem cria não escreve a resposta nem o prazo
grant update (cancelado_em) on public.business_aprovacoes to authenticated;

drop policy if exists business_aprovacoes_ler on public.business_aprovacoes;
drop policy if exists business_aprovacoes_criar on public.business_aprovacoes;
drop policy if exists business_aprovacoes_cancelar on public.business_aprovacoes;
drop policy if exists business_aprovacoes_apagar on public.business_aprovacoes;
create policy business_aprovacoes_ler      on public.business_aprovacoes for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_aprovacoes_criar    on public.business_aprovacoes for insert to authenticated with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_aprovacoes_cancelar on public.business_aprovacoes for update to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()) and respondido_em is null)
                                                                                                     with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_aprovacoes_apagar   on public.business_aprovacoes for delete to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));

-- o que o cliente vê. Link vencido, cancelado ou trocado não mostra preço nem serviço: só de quem é, para ele poder pedir outro
create or replace function public.lx_aprovacao_ver(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select case when e.estado in ('aberto', 'respondido')
                then jsonb_build_object('estado', e.estado, 'dados', a.dados, 'versao', a.versao, 'vence_em', a.vence_em, 'resposta', to_jsonb(a.resposta), 'motivo', a.motivo, 'respondido_em', a.respondido_em, 'novo', e.novo)
                else jsonb_build_object('estado', e.estado, 'dados', jsonb_build_object('prof', a.dados -> 'prof', 'de', a.dados -> 'de', 'nome', a.dados -> 'nome', 'art', a.dados -> 'art', 'fone', a.dados -> 'fone')) end
      from public.business_aprovacoes a
      cross join lateral (select exists (select 1 from public.business_aprovacoes n where n.user_id = a.user_id and n.ref = a.ref and n.versao > a.versao) as novo) x
      cross join lateral (select x.novo, case when a.respondido_em is not null then 'respondido' when x.novo then 'trocado' when a.cancelado_em is not null then 'cancelado' when a.vence_em <= now() then 'vencido' else 'aberto' end as estado) e
     where a.id = p_id
$$;

-- a resposta: uma por linha, uma vez só, e só enquanto o link está aberto. Devolve como ficou.
create or replace function public.lx_aprovacao_responder(p_id uuid, p_resp integer[], p_motivo integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.business_aprovacoes;
begin
    select * into a from public.business_aprovacoes where id = p_id for update;
    if not found then return null; end if;
    if public.lx_aprovacao_ver(p_id) ->> 'estado' = 'aberto' then
        if p_resp is null or array_ndims(p_resp) is distinct from 1 or cardinality(p_resp) <> jsonb_array_length(a.dados -> 'linhas')
           or array_position(p_resp, null) is not null or not (p_resp <@ array[1, 2])
           or (a.dados ->> 'modo' = 'tudo' and 1 = any (p_resp) and 2 = any (p_resp)) then
            raise exception 'resposta inválida' using errcode = '22023';
        end if;
        update public.business_aprovacoes
           set resposta = p_resp::smallint[], motivo = case when 1 = any (p_resp) or p_motivo not between 1 and 3 then null else p_motivo end, respondido_em = now()
         where id = p_id;
    end if;
    return public.lx_aprovacao_ver(p_id);
end $$;
revoke all on function public.lx_aprovacao_ver(uuid), public.lx_aprovacao_responder(uuid, integer[], integer) from public;
grant execute on function public.lx_aprovacao_ver(uuid), public.lx_aprovacao_responder(uuid, integer[], integer) to anon, authenticated;

create or replace function public.lx_business_apagar_tudo() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; m integer := 0; k integer := 0; l integer := 0; a integer := 0;
begin
    if not public.lx_business() then raise exception 'não autorizado'; end if;
    delete from public.business_aprovacoes where user_id = auth.uid(); get diagnostics a = row_count;
    delete from public.business_vitrines where user_id = auth.uid(); get diagnostics l = row_count;
    delete from public.business_combinados where user_id = auth.uid(); get diagnostics k = row_count;
    delete from public.business_itens where user_id = auth.uid(); get diagnostics n = row_count;
    delete from public.business_dados where user_id = auth.uid(); get diagnostics m = row_count;
    return n + m + k + l + a;
end $$;
revoke all on function public.lx_business_apagar_tudo() from public, anon;
grant execute on function public.lx_business_apagar_tudo() to authenticated;

insert into public.pro_migracoes (versao) values ('0033_business_aprovacao') on conflict do nothing;
