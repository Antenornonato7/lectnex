-- Desfaz a migração 0032 (link de marcação do Lectnex Business). Apaga os links e os pedidos que chegaram por eles.
drop function if exists public.lx_marcar_estado(uuid);
drop function if exists public.lx_marcar_pedir(uuid, date, integer, integer, text, text);
drop function if exists public.lx_marcar_ver(uuid);
drop table if exists public.business_pedidos;
drop table if exists public.business_vitrines;
drop function if exists public.lx_marcar_carimbo();
delete from public.pro_migracoes where versao = '0032_business_marcar';
-- e rode de novo a 0031 para a função lx_business_apagar_tudo voltar a ser a de antes.
