-- Lectnex PRO · Assistente: memória e contador por funções do banco, chamadas com o login do próprio usuário.
-- Cada função confere lx_autorizado() (só o dono do PRO); as tabelas continuam fechadas para acesso direto.
create or replace function public.pro_ia_ler(p_chave text) returns table (resposta text, modelo text)
language sql security definer set search_path = public stable as $$
    select c.resposta, c.modelo from public.pro_ia_cache c where c.chave = p_chave and public.lx_autorizado();
$$;
create or replace function public.pro_ia_gravar(p_chave text, p_tarefa text, p_pergunta text, p_resposta text, p_modelo text) returns void
language plpgsql security definer set search_path = public as $$
begin
    if not public.lx_autorizado() then raise exception 'não autorizado'; end if;
    insert into public.pro_ia_cache (chave, tarefa, pergunta, resposta, modelo)
    values (p_chave, left(p_tarefa, 20), left(p_pergunta, 2000), left(p_resposta, 8000), left(p_modelo, 80))
    on conflict (chave) do update set resposta = excluded.resposta, modelo = excluded.modelo, criado_em = now();
end $$;
create or replace function public.pro_ia_status() returns table (n integer, cache integer)
language sql security definer set search_path = public stable as $$
    select u.n, u.cache from public.pro_ia_uso u where u.dia = (now() at time zone 'America/Sao_Paulo')::date and public.lx_autorizado();
$$;
create or replace function public.pro_ia_somar(p_cache boolean) returns integer
language plpgsql security definer set search_path = public as $$
declare r integer;
begin
    if not public.lx_autorizado() then raise exception 'não autorizado'; end if;
    insert into public.pro_ia_uso (dia, n, cache) values ((now() at time zone 'America/Sao_Paulo')::date, case when p_cache then 0 else 1 end, case when p_cache then 1 else 0 end)
    on conflict (dia) do update set n = pro_ia_uso.n + excluded.n, cache = pro_ia_uso.cache + excluded.cache
    returning n into r;
    return r;
end $$;
revoke all on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text), public.pro_ia_status(), public.pro_ia_somar(boolean) from public, anon;
grant execute on function public.pro_ia_ler(text), public.pro_ia_gravar(text, text, text, text, text), public.pro_ia_status(), public.pro_ia_somar(boolean) to authenticated;
