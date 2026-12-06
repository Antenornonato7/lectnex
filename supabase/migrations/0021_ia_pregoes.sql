-- Lectnex PRO · Diário do mercado: lista os resumos "Por que o mercado mexeu" já guardados (um por pregão).
create or replace function public.pro_ia_pregoes(p_n integer default 30) returns table (dia date, resposta text, modelo text, criado_em timestamptz)
language sql security definer set search_path = public stable as $$
    select substring(c.chave from 8)::date, c.resposta, c.modelo, c.criado_em
    from public.pro_ia_cache c
    where c.chave ~ '^pregao\|\d{4}-\d{2}-\d{2}$' and public.lx_autorizado()
    order by 1 desc limit least(greatest(coalesce(p_n, 30), 1), 120);
$$;
revoke all on function public.pro_ia_pregoes(integer) from public, anon;
grant execute on function public.pro_ia_pregoes(integer) to authenticated;
