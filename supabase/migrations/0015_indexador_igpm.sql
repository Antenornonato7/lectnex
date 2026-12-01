-- Lectnex PRO · migração 0015 · renda fixa atrelada ao IGP-M (IGP-M + taxa), corrigida pelo IGP-M mensal (SGS 189).
alter table public.pro_ativos drop constraint if exists pro_ativos_rf_indexador_check;
alter table public.pro_ativos add constraint pro_ativos_rf_indexador_check check (rf_indexador in ('pre', 'cdi', 'ipca', 'igpm', 'selic', 'outro'));
insert into public.pro_migracoes (versao) values ('0015_indexador_igpm') on conflict do nothing;
