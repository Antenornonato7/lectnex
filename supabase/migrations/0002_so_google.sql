-- Lectnex PRO · migração 0002 · defesa em profundidade: o e-mail autorizado só vale se vier de uma identidade
-- Google com e-mail verificado pelo Google (mesmo que alguém religue outro método de login no painel por engano).
create or replace function public.lx_autorizado() returns boolean
language sql stable security definer set search_path = '' as $$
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
$$;
revoke all on function public.lx_autorizado() from public, anon;
grant execute on function public.lx_autorizado() to authenticated;
insert into public.pro_migracoes (versao) values ('0002_so_google') on conflict do nothing;
