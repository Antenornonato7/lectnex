-- Desfaz a migração 0031 (combinado com aceite do Lectnex Business). Apaga os combinados enviados e os aceites.
drop function if exists public.lx_combinado_aceitar(uuid, text);
drop function if exists public.lx_combinado_ver(uuid);
drop table if exists public.business_combinados;
delete from public.pro_migracoes where versao = '0031_business_combinados';
-- e rode de novo a 0030 para a função lx_business_apagar_tudo voltar a ser a de antes.
