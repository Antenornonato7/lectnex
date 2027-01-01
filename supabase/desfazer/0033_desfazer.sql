-- Desfaz a migração 0033 (link de aprovação do Lectnex Business). Apaga os links e as respostas dos clientes.
drop function if exists public.lx_aprovacao_responder(uuid, integer[], integer);
drop function if exists public.lx_aprovacao_ver(uuid);
drop table if exists public.business_aprovacoes;
delete from public.pro_migracoes where versao = '0033_business_aprovacao';
-- e rode de novo a 0032 para a função lx_business_apagar_tudo voltar a ser a de antes.
