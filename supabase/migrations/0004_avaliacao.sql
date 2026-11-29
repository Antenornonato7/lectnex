-- Lectnex PRO · migração 0004 · tipo "avaliacao": o valor atual informado (saldo do extrato) de ativos sem cotação
-- pública (Tesouro, CDB, LCI/LCA, previdência, EUA…). Não mexe no custo nem no preço médio; só no valor de mercado.
alter table public.pro_movimentacoes drop constraint if exists pro_movimentacoes_tipo_check;
alter table public.pro_movimentacoes add constraint pro_movimentacoes_tipo_check check (tipo in (
    'compra', 'venda', 'dividendo', 'jcp', 'rendimento', 'amortizacao', 'desdobramento', 'grupamento', 'bonificacao', 'taxa',
    'imposto', 'transferencia_entrada', 'transferencia_saida', 'saldo_inicial', 'avaliacao'));
insert into public.pro_migracoes (versao) values ('0004_avaliacao') on conflict do nothing;
