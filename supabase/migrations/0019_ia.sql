-- Lectnex PRO · Assistente (Gemini, plano gratuito): memória de respostas e contador diário.
-- Só a função "gemini" (chave de serviço) lê e escreve; o navegador não tem acesso direto (RLS ligado, sem políticas, sem grants).
create table if not exists public.pro_ia_cache (
    chave text primary key,
    tarefa text not null,
    pergunta text not null,
    resposta text not null,
    modelo text,
    criado_em timestamptz not null default now()
);
create table if not exists public.pro_ia_uso (
    dia date primary key,
    n integer not null default 0,
    cache integer not null default 0
);
alter table public.pro_ia_cache enable row level security;
alter table public.pro_ia_uso enable row level security;
revoke all on public.pro_ia_cache, public.pro_ia_uso from anon, authenticated;
-- soma atômica do uso do dia (chamada pela função com a chave de serviço)
create or replace function public.pro_ia_conta(p_cache boolean) returns integer language sql security definer set search_path = public as $$
    insert into public.pro_ia_uso (dia, n, cache) values ((now() at time zone 'America/Sao_Paulo')::date, case when p_cache then 0 else 1 end, case when p_cache then 1 else 0 end)
    on conflict (dia) do update set n = pro_ia_uso.n + excluded.n, cache = pro_ia_uso.cache + excluded.cache
    returning n;
$$;
revoke all on function public.pro_ia_conta(boolean) from public, anon, authenticated;
