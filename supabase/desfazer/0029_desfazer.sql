-- Lectnex PRO · desfaz a migração 0029: devolve as 4 funções exatamente como estavam no ar em 26/12/2026, antes dela.
-- Só rodar para voltar atrás (Supabase › SQL Editor). Não apaga dados: o que um membro gerou na 0029 fica guardado com o id dele.
CREATE OR REPLACE FUNCTION public.lx_autorizado()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select auth.uid() is not null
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
$function$;
CREATE OR REPLACE FUNCTION public.pro_ia_gravar(p_chave text, p_tarefa text, p_pergunta text, p_resposta text, p_modelo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text := case when left(p_tarefa, 20) = 'pergunta' then auth.uid()::text || ':' || p_chave else p_chave end;
begin
if not public.lx_autorizado() then raise exception 'não autorizado'; end if;
insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta, modelo) values (k, left(p_tarefa, 20), left(p_pergunta, 2000), left(p_resposta, 8000), left(p_modelo, 80)) on conflict (chave) do update set resposta = excluded.resposta, modelo = excluded.modelo, criado_em = now();
end $function$;
CREATE OR REPLACE FUNCTION public.pro_ia_ler(p_chave text)
 RETURNS TABLE(resposta text, modelo text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
select c.resposta, c.modelo from public.pro_ia_cache c where public.lx_autorizado() and (c.chave = auth.uid()::text || ':' || p_chave or (c.chave = p_chave and (c.tarefa <> 'pergunta' or public.lx_dono()))) order by (c.chave = p_chave) limit 1;
$function$;
CREATE OR REPLACE FUNCTION public.pro_ia_pregoes(p_n integer DEFAULT 30)
 RETURNS TABLE(dia date, resposta text, modelo text, criado_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select substring(c.chave from 8)::date, c.resposta, c.modelo, c.criado_em
    from public.pro_ia_cache c
    where c.chave ~ '^pregao\|\d{4}-\d{2}-\d{2}$' and public.lx_autorizado()
    order by 1 desc limit least(greatest(coalesce(p_n, 30), 1), 120);
$function$;
delete from public.pro_migracoes where versao = '0029_sessao_google_ia';
