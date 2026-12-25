-- Lectnex PRO · migração 0028 · fecha 3 funções internas (25/12/2026).
-- São funções de gatilho: o próprio banco as chama quando um lançamento ou uma operação é gravada. O Postgres dá EXECUTE a todos
-- por padrão, e o verificador de segurança do Supabase avisa que qualquer visitante poderia tentar chamá-las pela API.
-- Tirar a permissão não muda nada no PRO: gatilho não precisa de EXECUTE de quem grava (mesmo padrão de lx_trades_historico e lx_aviso_novo_membro).
-- Para desfazer: grant execute on function public.<nome>() to public;
revoke all on function public.lx_mov_checa_dono() from public, anon, authenticated;
revoke all on function public.lx_mov_historico() from public, anon, authenticated;
revoke all on function public.lx_trade_checa_sinal() from public, anon, authenticated;
insert into public.pro_migracoes (versao) values ('0028_fecha_funcoes_internas') on conflict do nothing;
