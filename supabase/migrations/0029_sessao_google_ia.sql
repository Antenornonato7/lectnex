-- Lectnex PRO · migração 0029 · só sessão aberta pelo Google + resumo do pregão protegido (26/12/2026).
-- É idempotente (pode rodar de novo sem quebrar). Não cria nem apaga dados.
-- Para desfazer: rodar supabase/desfazer/0029_desfazer.sql (as definições que estavam no ar antes desta migração).
--
-- 1. lx_autorizado: defesa em profundidade, continuação da 0002. Além da conta, confere a forma como a sessão foi aberta
--    (campo "amr" do login, assinado pelo Supabase): o PRO só tem o botão do Google, então só vale "oauth".
--      · renovar a sessão mantém "oauth"; o 2º fator do PRO soma "totp" sem tirar "oauth": os dois continuam entrando;
--      · sessão sem "amr" é recusada.
-- 2. Lectnex AI: resumo do pregão e leitura de manchete são comuns, e o dono é quem grava na memória comum. O que um membro gera
--    fica guardado para ele (chave com o id dele). A função "gemini" não muda.

create or replace function public.lx_autorizado() returns boolean
language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null
       and coalesce(auth.jwt() -> 'amr', '[]'::jsonb) @> '[{"method": "oauth"}]'::jsonb
       and exists (
            select 1
              from auth.users u
              join auth.identities i on i.user_id = u.id and i.provider = 'google'
              join public.pro_autorizados a on a.email = lower(i.identity_data ->> 'email')
             where u.id = auth.uid()
               and u.email_confirmed_at is not null
               and lower(u.email) = a.email
               and coalesce((i.identity_data ->> 'email_verified')::boolean, false))
       and (
            coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
            or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;
revoke all on function public.lx_autorizado() from public, anon;
grant execute on function public.lx_autorizado() to authenticated;

-- só o dono grava na memória comum; todo o resto vai com o id de quem gerou na frente da chave
create or replace function public.pro_ia_gravar(p_chave text, p_tarefa text, p_pergunta text, p_resposta text, p_modelo text) returns void
language plpgsql security definer set search_path = public as $$
declare k text := case when left(p_tarefa, 20) in ('pregao', 'manchete') and public.lx_dono() then p_chave else auth.uid()::text || ':' || p_chave end;
begin
    if not public.lx_autorizado() then raise exception 'não autorizado'; end if;
    insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta, modelo)
    values (k, left(p_tarefa, 20), left(p_pergunta, 2000), left(p_resposta, 8000), left(p_modelo, 80))
    on conflict (chave) do update set resposta = excluded.resposta, modelo = excluded.modelo, criado_em = now();
end $$;

-- Diário do mercado: os resumos comuns e, para o membro, também os que ele mesmo gerou (um por dia; o comum vem primeiro)
create or replace function public.pro_ia_pregoes(p_n integer default 30) returns table (dia date, resposta text, modelo text, criado_em timestamptz)
language sql security definer set search_path = public stable as $$
    select distinct on (1) right(c.chave, 10)::date, c.resposta, c.modelo, c.criado_em
      from public.pro_ia_cache c
     where public.lx_autorizado()
       and c.chave ~ '(^|:)pregao\|\d{4}-\d{2}-\d{2}$'
       and (c.chave like 'pregao|%' or c.chave like auth.uid()::text || ':pregao|%')
     order by 1 desc, (c.chave like 'pregao|%') desc
     limit least(greatest(coalesce(p_n, 30), 1), 120);
$$;

-- leitura: em pregão e manchete a resposta comum (do dono) vale antes da própria; em pergunta, a da própria pessoa
create or replace function public.pro_ia_ler(p_chave text) returns table (resposta text, modelo text)
language sql security definer set search_path = public stable as $$
    select c.resposta, c.modelo
      from public.pro_ia_cache c
     where public.lx_autorizado()
       and (c.chave = auth.uid()::text || ':' || p_chave
            or (c.chave = p_chave and (c.tarefa <> 'pergunta' or public.lx_dono())))
     order by case when c.tarefa = 'pergunta' then c.chave = p_chave else c.chave <> p_chave end
     limit 1;
$$;
revoke all on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text), public.pro_ia_pregoes(integer) from public, anon;
grant execute on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text), public.pro_ia_pregoes(integer) to authenticated;

insert into public.pro_migracoes (versao) values ('0029_sessao_google_ia') on conflict do nothing;
