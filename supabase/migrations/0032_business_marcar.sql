-- Lectnex Business · link de marcação: o cliente escolhe um horário livre e pede; o profissional aceita ou não.
-- PRÉVIA: esta migração ainda NÃO foi aplicada no banco. Só entra com o OK do Antenor.
--
-- O que quem tem o link consegue (sem login), sempre por função, nunca lendo tabela:
--   lx_marcar_ver     a vitrine que o profissional publicou (nome dele, serviços, preço, buracos livres) e os horários
--                     que já têm pedido esperando. Nenhum nome, telefone ou serviço de outro cliente.
--   lx_marcar_pedir   pede um horário que esteja livre na vitrine. O serviço, o tempo e o preço saem da vitrine, não do
--                     que o visitante manda; dele entram só o nome e o WhatsApp.
--   lx_marcar_estado  quem tem o código do próprio pedido vê se foi aceito.
-- Contra pedido falso ou em massa: no máximo 12 pedidos esperando por link, 20 por hora e 2 por telefone; pedido sem
-- resposta solta o horário em 24 horas; o profissional pausa ou troca o link com um toque.
-- Contra dois clientes no mesmo horário: os pedidos de um link entram um de cada vez (trava) e o segundo é recusado.

create table if not exists public.business_vitrines (
    id            uuid primary key default gen_random_uuid(),                 -- o código do link
    user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
    prof          text not null check (prof ~ '^[a-z_]{1,24}$'),
    dados         jsonb not null check (pg_column_size(dados) < 16384),       -- só o que o cliente pode ver
    ativo         boolean not null default true,
    atualizado_em timestamptz not null default now(),
    criado_em     timestamptz not null default now(),
    unique (user_id, prof)
);
alter table public.business_vitrines enable row level security;
alter table public.business_vitrines force row level security;
revoke all on public.business_vitrines from anon, authenticated;
grant select, delete on public.business_vitrines to authenticated;
grant insert (prof, dados) on public.business_vitrines to authenticated;
grant update (dados, ativo) on public.business_vitrines to authenticated;

drop policy if exists business_vitrines_ler on public.business_vitrines;
drop policy if exists business_vitrines_criar on public.business_vitrines;
drop policy if exists business_vitrines_mudar on public.business_vitrines;
drop policy if exists business_vitrines_apagar on public.business_vitrines;
create policy business_vitrines_ler    on public.business_vitrines for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_vitrines_criar  on public.business_vitrines for insert to authenticated with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_vitrines_mudar  on public.business_vitrines for update to authenticated using ((select public.lx_business()) and user_id = (select auth.uid())) with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_vitrines_apagar on public.business_vitrines for delete to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));

create table if not exists public.business_pedidos (
    id          uuid primary key default gen_random_uuid(),                   -- o código que o cliente guarda para ver a resposta
    vitrine     uuid not null references public.business_vitrines (id) on delete cascade,
    user_id     uuid not null references auth.users (id) on delete cascade,
    dia         date not null,
    ini         smallint not null check (ini between 0 and 1439),             -- minutos desde a meia-noite
    min         smallint not null check (min between 15 and 720),
    servico     text not null check (length(servico) between 1 and 80),
    valor       integer not null default 0 check (valor between 0 and 99999999),
    nome        text not null check (length(nome) between 2 and 60),
    tel         text not null check (tel ~ '^[0-9]{10,11}$'),
    estado      text not null default 'pedido' check (estado in ('pedido', 'aceito', 'recusado')),
    criado_em   timestamptz not null default now(),
    decidido_em timestamptz
);
create index if not exists business_pedidos_vitrine on public.business_pedidos (vitrine, dia);
create index if not exists business_pedidos_user on public.business_pedidos (user_id);
alter table public.business_pedidos enable row level security;
alter table public.business_pedidos force row level security;
revoke all on public.business_pedidos from anon, authenticated;
grant select, delete on public.business_pedidos to authenticated;
grant update (estado) on public.business_pedidos to authenticated;            -- ninguém cria pedido direto na tabela: só pela função

drop policy if exists business_pedidos_ler on public.business_pedidos;
drop policy if exists business_pedidos_mudar on public.business_pedidos;
drop policy if exists business_pedidos_apagar on public.business_pedidos;
create policy business_pedidos_ler    on public.business_pedidos for select to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_pedidos_mudar  on public.business_pedidos for update to authenticated using ((select public.lx_business()) and user_id = (select auth.uid())) with check ((select public.lx_business()) and user_id = (select auth.uid()));
create policy business_pedidos_apagar on public.business_pedidos for delete to authenticated using ((select public.lx_business()) and user_id = (select auth.uid()));

-- as datas de controle são do relógio do banco, não do aparelho de quem grava
create or replace function public.lx_marcar_carimbo() returns trigger
language plpgsql set search_path = '' as $$
begin
    if tg_table_name = 'business_vitrines' then new.atualizado_em := now(); else new.decidido_em := now(); end if;
    return new;
end $$;
drop trigger if exists business_vitrines_carimbo on public.business_vitrines;
create trigger business_vitrines_carimbo before update on public.business_vitrines for each row execute function public.lx_marcar_carimbo();
drop trigger if exists business_pedidos_carimbo on public.business_pedidos;
create trigger business_pedidos_carimbo before update on public.business_pedidos for each row execute function public.lx_marcar_carimbo();
revoke all on function public.lx_marcar_carimbo() from public, anon, authenticated;

-- o que o visitante vê: a vitrine e os horários tomados por pedidos (dia, começo e minutos; sem nome de ninguém)
create or replace function public.lx_marcar_ver(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('dados', v.dados, 'ativo', v.ativo, 'atualizado_em', v.atualizado_em,
               'ocupados', coalesce((select jsonb_agg(jsonb_build_array(p.dia, p.ini, p.min)) from public.business_pedidos p
                    where p.vitrine = v.id and p.dia >= (now() at time zone 'America/Sao_Paulo')::date
                      and ((p.estado = 'pedido' and p.criado_em > now() - interval '24 hours') or (p.estado = 'aceito' and p.decidido_em > v.atualizado_em))), '[]'::jsonb))
      from public.business_vitrines v where v.id = p_id
$$;

create or replace function public.lx_marcar_pedir(p_id uuid, p_dia date, p_ini integer, p_srv integer, p_nome text, p_tel text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
    v public.business_vitrines; s jsonb; dur integer; passo integer; novo uuid;
    v_nome text := left(btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g')), 60);
    v_tel text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
    agora timestamp := now() at time zone 'America/Sao_Paulo';
begin
    if length(v_nome) < 2 or v_tel !~ '^[0-9]{10,11}$' or p_dia is null or p_ini is null or p_srv is null or p_srv < 0 then return jsonb_build_object('erro', 'dados'); end if;
    perform pg_advisory_xact_lock(hashtextextended(p_id::text, 0));            -- os pedidos de um mesmo link entram um de cada vez
    select * into v from public.business_vitrines where id = p_id;
    if not found then return null; end if;
    if not v.ativo then return jsonb_build_object('erro', 'pausado'); end if;
    s := v.dados -> 'srv' -> p_srv;
    if s is null or jsonb_typeof(s) <> 'array' then return jsonb_build_object('erro', 'dados'); end if;
    dur := (s ->> 1)::integer; passo := greatest(5, coalesce((v.dados ->> 'passo')::integer, 30));
    -- precisa caber em um buraco livre da vitrine, no passo certo e com a antecedência que o profissional pediu
    if dur is null or dur < 15 or dur > 720 or p_ini < 0 or p_ini + dur > 1440
       or ((v.dados ->> 'modo') is distinct from 'dia' and p_ini % passo <> 0)
       or (p_dia + make_interval(mins => p_ini)) < agora + make_interval(mins => coalesce((v.dados ->> 'antes')::integer, 0))
       or not exists (select 1 from jsonb_array_elements(coalesce(v.dados -> 'dias' -> p_dia::text, '[]'::jsonb)) b where (b ->> 0)::integer <= p_ini and p_ini + dur <= (b ->> 1)::integer)
    then return jsonb_build_object('erro', 'fora'); end if;
    delete from public.business_pedidos p where p.vitrine = v.id and p.dia < agora::date - 30;   -- pedido velho não fica guardado
    if (select count(*) from public.business_pedidos p where p.vitrine = v.id and p.estado = 'pedido' and p.criado_em > now() - interval '24 hours') >= 12
       or (select count(*) from public.business_pedidos p where p.vitrine = v.id and p.criado_em > now() - interval '1 hour') >= 20
    then return jsonb_build_object('erro', 'cheio'); end if;
    if (select count(*) from public.business_pedidos p where p.vitrine = v.id and p.tel = v_tel and p.estado = 'pedido' and p.criado_em > now() - interval '24 hours') >= 2
    then return jsonb_build_object('erro', 'repetido'); end if;
    if exists (select 1 from public.business_pedidos p where p.vitrine = v.id and p.dia = p_dia and p.ini < p_ini + dur and p_ini < p.ini + p.min
                 and ((p.estado = 'pedido' and p.criado_em > now() - interval '24 hours') or (p.estado = 'aceito' and p.decidido_em > v.atualizado_em)))
    then return jsonb_build_object('erro', 'ocupado'); end if;
    insert into public.business_pedidos (vitrine, user_id, dia, ini, min, servico, valor, nome, tel)
        values (v.id, v.user_id, p_dia, p_ini, dur, left(s ->> 0, 80), least(greatest(coalesce((s ->> 2)::integer, 0), 0), 99999999), v_nome, v_tel) returning id into novo;
    return jsonb_build_object('id', novo, 'estado', 'pedido', 'dia', p_dia, 'ini', p_ini, 'min', dur, 'servico', left(s ->> 0, 80), 'nome', v_nome);
end $$;

create or replace function public.lx_marcar_estado(p_pedido uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
    select jsonb_build_object('id', p.id, 'estado', p.estado, 'dia', p.dia, 'ini', p.ini, 'min', p.min, 'servico', p.servico, 'nome', p.nome)
      from public.business_pedidos p where p.id = p_pedido
$$;
revoke all on function public.lx_marcar_ver(uuid), public.lx_marcar_pedir(uuid, date, integer, integer, text, text), public.lx_marcar_estado(uuid) from public;
grant execute on function public.lx_marcar_ver(uuid), public.lx_marcar_pedir(uuid, date, integer, integer, text, text), public.lx_marcar_estado(uuid) to anon, authenticated;

-- apagar tudo leva também o link e os pedidos (os pedidos saem junto com a vitrine)
create or replace function public.lx_business_apagar_tudo() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; m integer := 0; k integer := 0; l integer := 0;
begin
    if not public.lx_business() then raise exception 'não autorizado'; end if;
    delete from public.business_vitrines where user_id = auth.uid(); get diagnostics l = row_count;
    delete from public.business_combinados where user_id = auth.uid(); get diagnostics k = row_count;
    delete from public.business_itens where user_id = auth.uid(); get diagnostics n = row_count;
    delete from public.business_dados where user_id = auth.uid(); get diagnostics m = row_count;
    return n + m + k + l;
end $$;
revoke all on function public.lx_business_apagar_tudo() from public, anon;
grant execute on function public.lx_business_apagar_tudo() to authenticated;

insert into public.pro_migracoes (versao) values ('0032_business_marcar') on conflict do nothing;
