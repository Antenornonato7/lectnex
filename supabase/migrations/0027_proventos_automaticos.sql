-- Lectnex PRO · migração 0027 · proventos automáticos (24/12/2026).
-- origem 'automatico' = calculado pelo PRO (cotas na data com × valor anunciado na B3). Digitado continua 'manual' e extrato, 'importacao'.
-- evento = chave da parcela ("tipo|data com|pagamento"). O índice único impede lançar a mesma parcela duas vezes na mesma carteira,
-- mesmo com dois aparelhos abertos ao mesmo tempo. Lançamentos já existentes ficam com evento nulo e não mudam.
-- O que a pessoa apaga continua em pro_mov_historico (com o evento), e o PRO lê dali para não lançar de novo.
alter table public.pro_movimentacoes add column if not exists evento text;
alter table public.pro_movimentacoes drop constraint if exists pro_movimentacoes_evento_check;
alter table public.pro_movimentacoes add constraint pro_movimentacoes_evento_check check (evento is null or char_length(evento) between 5 and 80);
alter table public.pro_movimentacoes drop constraint if exists pro_movimentacoes_origem_check;
alter table public.pro_movimentacoes add constraint pro_movimentacoes_origem_check check (origem in ('manual', 'importacao', 'automatico'));
create unique index if not exists pro_mov_evento_unico on public.pro_movimentacoes (user_id, carteira_id, ativo_id, evento) where evento is not null;
insert into public.pro_migracoes (versao) values ('0027_proventos_automaticos') on conflict do nothing;
