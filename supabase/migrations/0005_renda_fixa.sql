-- Lectnex PRO · migração 0005 · dados de renda fixa no cadastro do ativo (preenchidos pelo próprio usuário).
alter table public.pro_ativos add column if not exists rf_vencimento date;
alter table public.pro_ativos add column if not exists rf_indexador  text check (rf_indexador in ('pre', 'cdi', 'ipca', 'selic', 'outro'));
alter table public.pro_ativos add column if not exists rf_taxa       numeric(10, 4) check (rf_taxa is null or rf_taxa between 0 and 1000);  -- % a.a. (pré e IPCA+), % do CDI, ou spread sobre a Selic
alter table public.pro_ativos add column if not exists rf_emissor    text check (char_length(rf_emissor) <= 80);
alter table public.pro_ativos add column if not exists rf_liquidez   text check (rf_liquidez in ('diaria', 'vencimento', 'carencia'));
alter table public.pro_ativos add column if not exists rf_carencia   date;
alter table public.pro_ativos add column if not exists rf_fgc        boolean;
insert into public.pro_migracoes (versao) values ('0005_renda_fixa') on conflict do nothing;
