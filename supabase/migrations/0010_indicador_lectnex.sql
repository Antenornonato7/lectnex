-- Lectnex PRO · migração 0010 · um indicador só: LECTNEX PRO 3.6 (SMC + Âncora + Elefante num script).
-- Os nomes antigos (ancora, smc, elefante, ancora_smc) saem da lista; não havia nenhum sinal gravado com eles.
delete from public.pro_sinais where indicador in ('ancora', 'smc', 'elefante', 'ancora_smc');
alter table public.pro_sinais drop constraint if exists pro_sinais_indicador_check;
alter table public.pro_sinais add constraint pro_sinais_indicador_check check (indicador in ('lectnex', 'outro'));
insert into public.pro_migracoes (versao) values ('0010_indicador_lectnex') on conflict do nothing;
