-- Lectnex PRO · Nota do Antenor e frase da Abertura, escritas no PRO e mostradas no site (18/12/2026).
-- Cole no Supabase › SQL Editor e rode uma vez. É idempotente (pode rodar de novo sem quebrar).
--
-- Quem pode o quê:
--   · qualquer pessoa (o site, com a chave pública "publishable") LÊ só o que está publicado;
--   · só o e-mail autorizado do PRO (public.lx_autorizado(), de 0001_fundacao.sql) escreve, edita, tira do ar e apaga.
-- Nada de dado privado aqui: é texto feito para ser público.

create table if not exists public.site_notas (
    id            uuid primary key default gen_random_uuid(),
    tipo          text not null check (tipo in ('nota', 'abertura')),
    data          date not null default ((now() at time zone 'America/Sao_Paulo')::date),
    hora          text check (hora is null or hora ~ '^\d{1,2}h(\d{2})?$'),
    texto         text not null check (char_length(texto) between 3 and 600),
    publicada     boolean not null default true,
    criado_em     timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    user_id       uuid default auth.uid()
);
create index if not exists site_notas_tipo_data on public.site_notas (tipo, data desc, criado_em desc);

alter table public.site_notas enable row level security;

drop policy if exists site_notas_publico on public.site_notas;
create policy site_notas_publico on public.site_notas for select to anon, authenticated using (publicada);

drop policy if exists site_notas_dono_ler on public.site_notas;
create policy site_notas_dono_ler on public.site_notas for select to authenticated using ((select public.lx_autorizado()));

drop policy if exists site_notas_dono_criar on public.site_notas;
create policy site_notas_dono_criar on public.site_notas for insert to authenticated with check ((select public.lx_autorizado()));

drop policy if exists site_notas_dono_mudar on public.site_notas;
create policy site_notas_dono_mudar on public.site_notas for update to authenticated
    using ((select public.lx_autorizado())) with check ((select public.lx_autorizado()));

drop policy if exists site_notas_dono_apagar on public.site_notas;
create policy site_notas_dono_apagar on public.site_notas for delete to authenticated using ((select public.lx_autorizado()));

revoke all on public.site_notas from anon, authenticated;
grant select on public.site_notas to anon;
grant select, insert, update, delete on public.site_notas to authenticated;

-- "atualizado_em" acompanha cada edição
create or replace function public.site_notas_tocar() returns trigger language plpgsql set search_path = public as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists site_notas_tocar on public.site_notas;
create trigger site_notas_tocar before update on public.site_notas for each row execute function public.site_notas_tocar();
