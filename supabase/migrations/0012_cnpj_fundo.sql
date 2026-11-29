-- Lectnex PRO · migração 0012 · CNPJ do fundo (previdência PGBL/VGBL) para atualizar o valor pela cota diária da CVM.
alter table public.pro_ativos add column if not exists cnpj_fundo text check (cnpj_fundo ~ '^[0-9]{14}$');
insert into public.pro_migracoes (versao) values ('0012_cnpj_fundo') on conflict do nothing;
