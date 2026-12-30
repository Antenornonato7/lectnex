-- Lectnex PRO · desfaz a migração 0030 (Lectnex Business).
-- Só rodar para voltar atrás (Supabase › SQL Editor). ATENÇÃO: apaga os dados do Business guardados na conta.
-- Antes de rodar, baixe os dados pelo próprio Business (Ajustes › Baixar todos os meus dados).
drop function if exists public.lx_business_apagar_tudo();
drop table if exists public.business_itens;
drop table if exists public.business_dados;
drop function if exists public.lx_business_carimbo();
drop function if exists public.lx_business();
drop table if exists public.business_liberados;
delete from public.pro_migracoes where versao = '0030_business';
