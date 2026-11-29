-- Lectnex PRO · migração 0007 · mais classes de renda fixa: CRI/CRA, LC, poupança e fundos de renda fixa.
alter table public.pro_ativos drop constraint if exists pro_ativos_classe_check;
alter table public.pro_ativos add constraint pro_ativos_classe_check check (classe in ('acao', 'fii', 'etf', 'bdr', 'tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf', 'previdencia',
    'acao_us', 'etf_us', 'reit', 'cripto', 'caixa', 'outro'));
insert into public.pro_migracoes (versao) values ('0007_mais_renda_fixa') on conflict do nothing;
