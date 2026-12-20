-- Lectnex PRO · migração 0023 · segunda pessoa no PRO, cada uma na sua área (20/12/2026).
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- O que muda
--   * pro_autorizados ganha "papel": 'dono' (o Antenor) ou 'membro' (outra pessoa autorizada).
--     Todo e-mail que já está na lista quando esta migração roda vira 'dono'; daqui em diante o padrão é 'membro'.
--   * Patrimônio, diário, sinais, tokens, preferências e painel JÁ eram separados por usuário (user_id = auth.uid()).
--     Esta migração fecha o que ainda era comum a qualquer e-mail autorizado:
--       - registro de acessos: o membro vê só os acessos dele; o dono continua vendo todos;
--       - Nota do site / frase da Abertura (texto público do site): só o dono escreve, edita e apaga;
--       - Lectnex AI: perguntas digitadas ficam na memória de quem perguntou (manchetes e pregões continuam comuns).
--
-- Para liberar a outra pessoa, DEPOIS de rodar esta migração (passo separado, só com o OK do dono):
--   insert into public.pro_autorizados (email, papel) values ('email-dela@gmail.com', 'membro') on conflict (email) do nothing;

-- ---------- papel de cada e-mail autorizado ----------
alter table public.pro_autorizados add column if not exists papel text not null default 'dono';
alter table public.pro_autorizados alter column papel set default 'membro';
alter table public.pro_autorizados drop constraint if exists pro_autorizados_papel_check;
alter table public.pro_autorizados add constraint pro_autorizados_papel_check check (papel in ('dono', 'membro'));

-- quem está pedindo é o dono? (autorizado + papel 'dono')
create or replace function public.lx_dono() returns boolean
language sql stable security definer set search_path = '' as $$
    select public.lx_autorizado()
       and exists (
            select 1
              from auth.users u
              join public.pro_autorizados a on a.email = lower(u.email)
             where u.id = auth.uid()
               and a.papel = 'dono')
$$;
revoke all on function public.lx_dono() from public, anon;
grant execute on function public.lx_dono() to authenticated;

-- papel de quem está logado, para a página decidir o que MOSTRAR ('dono', 'membro' ou null se não autorizado).
-- A proteção continua nas regras abaixo, no banco.
create or replace function public.lx_papel() returns text
language sql stable security definer set search_path = '' as $$
    select case when not public.lx_autorizado() then null
                when public.lx_dono() then 'dono'
                else 'membro' end
$$;
revoke all on function public.lx_papel() from public, anon;
grant execute on function public.lx_papel() to authenticated;

-- ---------- registro de acessos: cada um vê os seus; o dono vê todos ----------
drop policy if exists pro_acessos_ler on public.pro_acessos;
create policy pro_acessos_ler on public.pro_acessos for select to authenticated
    using ((select public.lx_autorizado()) and (user_id = (select auth.uid()) or (select public.lx_dono())));

-- ---------- Nota do site e frase da Abertura: só o dono (o público continua lendo o que está publicado) ----------
drop policy if exists site_notas_dono_ler on public.site_notas;
create policy site_notas_dono_ler on public.site_notas for select to authenticated using ((select public.lx_dono()));
drop policy if exists site_notas_dono_criar on public.site_notas;
create policy site_notas_dono_criar on public.site_notas for insert to authenticated with check ((select public.lx_dono()));
drop policy if exists site_notas_dono_mudar on public.site_notas;
create policy site_notas_dono_mudar on public.site_notas for update to authenticated
    using ((select public.lx_dono())) with check ((select public.lx_dono()));
drop policy if exists site_notas_dono_apagar on public.site_notas;
create policy site_notas_dono_apagar on public.site_notas for delete to authenticated using ((select public.lx_dono()));

-- ---------- Lectnex AI: pergunta digitada fica na memória de quem perguntou ----------
-- A função "gemini" não muda: ela continua mandando a chave (hash do texto); o banco guarda a pergunta como
-- "<id do usuário>:<chave>". Perguntas antigas, sem o prefixo, eram todas do dono e continuam visíveis só para ele.
create or replace function public.pro_ia_ler(p_chave text) returns table (resposta text, modelo text)
language sql security definer set search_path = public stable as $$
    select c.resposta, c.modelo
      from public.pro_ia_cache c
     where public.lx_autorizado()
       and (c.chave = auth.uid()::text || ':' || p_chave
            or (c.chave = p_chave and (c.tarefa <> 'pergunta' or public.lx_dono())))
     order by (c.chave = p_chave)   -- a resposta da própria pessoa vem primeiro
     limit 1;
$$;
create or replace function public.pro_ia_gravar(p_chave text, p_tarefa text, p_pergunta text, p_resposta text, p_modelo text) returns void
language plpgsql security definer set search_path = public as $$
declare k text := case when left(p_tarefa, 20) = 'pergunta' then auth.uid()::text || ':' || p_chave else p_chave end;
begin
    if not public.lx_autorizado() then raise exception 'não autorizado'; end if;
    insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta, modelo)
    values (k, left(p_tarefa, 20), left(p_pergunta, 2000), left(p_resposta, 8000), left(p_modelo, 80))
    on conflict (chave) do update set resposta = excluded.resposta, modelo = excluded.modelo, criado_em = now();
end $$;
revoke all on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text) from public, anon;
grant execute on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text) to authenticated;

-- ---------- diário: operação só pode ser ligada a um sinal da própria pessoa ----------
create or replace function public.lx_trade_checa_sinal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
    if new.sinal_id is not null and not exists (select 1 from public.pro_sinais s where s.id = new.sinal_id and s.user_id = new.user_id) then
        raise exception 'sinal inválido' using errcode = '42501';
    end if;
    return new;
end $$;
drop trigger if exists pro_trades_checa_sinal on public.pro_trades;
create trigger pro_trades_checa_sinal before insert or update on public.pro_trades for each row execute function public.lx_trade_checa_sinal();

insert into public.pro_migracoes (versao) values ('0023_segunda_conta') on conflict do nothing;
