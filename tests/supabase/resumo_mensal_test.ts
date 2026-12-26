// Uso: deno test tests/supabase/resumo_mensal_test.ts
(globalThis as Record<string, unknown>).__LX_TESTE__ = true;
const { mesFechado, montarTexto, diaDePregao, abreMaisTarde, diasUteisAte, textoIrpf, textoNovoMembro } = await import('../../supabase/functions/resumo-mensal/index.ts');
function assertEquals(a: unknown, b: unknown) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); }
Deno.test('mês fechado no horário de Brasília', () => {
    assertEquals(mesFechado(new Date('2026-12-01T12:07:00Z')), { mes: '2026-11', prox: '2026-12' });
    assertEquals(mesFechado(new Date('2027-01-01T12:07:00Z')), { mes: '2026-12', prox: '2027-01' });
    assertEquals(mesFechado(new Date('2026-12-01T02:00:00Z')), { mes: '2026-10', prox: '2026-11' });   // ainda 30/11 em Brasília
});
Deno.test('texto do aviso', () => {
    const at = [{ id: 'a', user_id: 'u', codigo: 'PETR4', moeda: 'BRL', rf_vencimento: null }, { id: 'c', user_id: 'u', codigo: 'CDB', moeda: 'BRL', rf_vencimento: '2026-12-15' }, { id: 'x', user_id: 'u', codigo: 'AAPL', moeda: 'USD', rf_vencimento: null }];
    const mv = [{ user_id: 'u', ativo_id: 'a', data: '2026-11-03', tipo: 'compra', quantidade: 10, preco: 30, valor: null }, { user_id: 'u', ativo_id: 'a', data: '2026-11-20', tipo: 'venda', quantidade: 5, preco: 32, valor: null },
        { user_id: 'u', ativo_id: 'a', data: '2026-11-25', tipo: 'dividendo', quantidade: null, preco: null, valor: 12.5 }, { user_id: 'u', ativo_id: 'c', data: '2026-06-01', tipo: 'compra', quantidade: 1, preco: 1000, valor: null },
        { user_id: 'u', ativo_id: 'x', data: '2026-11-10', tipo: 'compra', quantidade: 1, preco: 200, valor: null }];
    const t = montarTexto('2026-11', '2026-12', mv, at);
    assertEquals(t.aporte, 140); assertEquals(t.prov, 12.5); assertEquals(t.venc, 1);
    assertEquals(t.titulo, 'Lectnex PRO · Novembro fechado');
});
Deno.test('dia de pregão', () => {
    assertEquals(diaDePregao(new Date('2026-12-01T13:07:00Z')), true);    // terça
    assertEquals(diaDePregao(new Date('2026-12-05T13:07:00Z')), false);   // sábado
    assertEquals(diaDePregao(new Date('2026-12-25T13:07:00Z')), false);   // Natal
    assertEquals(diaDePregao(new Date('2027-02-08T13:07:00Z')), false);   // Carnaval
});
Deno.test('Quarta-feira de Cinzas abre às 13h', () => {
    assertEquals(abreMaisTarde(new Date('2027-02-10T13:07:00Z')), true);    // 10h07
    assertEquals(abreMaisTarde(new Date('2027-02-10T17:07:00Z')), false);   // 14h07
    assertEquals(abreMaisTarde(new Date('2027-02-17T13:07:00Z')), false);   // quarta comum
    assertEquals(abreMaisTarde(new Date('2026-04-22T13:07:00Z')), false);   // quarta depois de Tiradentes
});
Deno.test('dias úteis até o vencimento do DARF', () => {
    assertEquals(diasUteisAte(new Date('2026-12-23T12:00:00Z'), '2026-12-31'), 5);   // 24, 28, 29, 30, 31 (25 Natal, 26–27 fim de semana)
    assertEquals(diasUteisAte(new Date('2026-12-21T12:00:00Z'), '2026-12-30'), 6);   // 22, 23, 24, 28, 29, 30
});

Deno.test('lembrete do IR: março abre, maio é reta final, antes de 2028 aponta os informes', () => {
    const m27 = textoIrpf(new Date('2027-03-16T12:07:00Z'));
    assertEquals(m27.titulo, 'Lectnex PRO · Declaração do IR 2027 aberta');
    assertEquals(m27.corpo.includes('a partir do ano de 2027'), true);
    const m28 = textoIrpf(new Date('2028-05-15T12:07:00Z'));
    assertEquals(m28.titulo, 'Lectnex PRO · Reta final do IR 2028');
    assertEquals(m28.corpo.includes('31/12/2027'), true);
    assertEquals(m28.chave, '2028:final');
});

Deno.test('aviso de nova pessoa: hora de Brasília e link para Segurança', () => {
    const t = textoNovoMembro('convidada@exemplo.com', new Date('2026-12-21T13:05:00Z'));
    assertEquals(t.titulo, 'Lectnex PRO · Nova pessoa entrou');
    if (!t.corpo.startsWith('convidada@exemplo.com entrou no PRO pela primeira vez (21/12, 10:05, Brasília)')) throw new Error(t.corpo);
    assertEquals(t.url, 'https://lectnex.com.br/pro/#/seguranca');
});

Deno.test('aviso do treino: dia, horário e fuso', async () => {
    const { avisoDevido } = await import('../../supabase/functions/resumo-mensal/index.ts');
    const av = { on: true, dias: [1, 3, 5], hora: '07:00', tz: 'America/Chicago' };
    assertEquals(avisoDevido(av, new Date('2026-12-21T13:00:00Z')), '2026-12-21');   // segunda 07:00 em Chicago
    assertEquals(avisoDevido(av, new Date('2026-12-21T13:14:00Z')), '2026-12-21');
    assertEquals(avisoDevido(av, new Date('2026-12-21T13:15:00Z')), null);           // passou a janela
    assertEquals(avisoDevido(av, new Date('2026-12-22T13:00:00Z')), null);           // terça não está marcada
    assertEquals(avisoDevido({ ...av, on: false }, new Date('2026-12-21T13:00:00Z')), null);
});
Deno.test('aviso do treino: texto, já treinou e volta da pausa', async () => {
    const { textoTreino } = await import('../../supabase/functions/resumo-mensal/index.ts');
    const plan = { next: 1, days: [{ l: 'A', name: 'Superior', ex: [{ s: 3, rest: 90 }] }, { l: 'B', name: 'Inferior', ex: [{ s: 3, rest: 90 }, { s: 3, rest: 90 }, { s: 3, rest: 60 }, { s: 3, rest: 60 }] }] };
    const agora = new Date('2026-12-21T13:00:00Z'), tz = 'America/Chicago';
    assertEquals(textoTreino(plan, [Date.parse('2026-12-19T15:00:00Z')], agora, tz)?.corpo, 'Treino B · Inferior: 4 exercícios, 12 séries, cerca de 28 min. Toque para começar.');
    assertEquals(textoTreino(plan, [Date.parse('2026-12-21T12:00:00Z')], agora, tz), null);
    assertEquals(textoTreino(plan, [Date.parse('2026-12-14T15:00:00Z')], agora, tz)?.corpo, 'Faz 6 dias sem treinar. Hoje é o treino de volta: corpo inteiro e mais leve. Toque para começar.');
});

// ---------- DARF do lembrete com as mesmas regras da tela "IR do mês" (dados de exemplo) ----------
const { darfDoMes, lerTudo } = await import('../../supabase/functions/resumo-mensal/index.ts');
const AT = [{ id: 'A', classe: 'acao' }];
const mv = (id: string, data: string, tipo: string, quantidade: number, preco: number, carteira_id = 'c1') => ({ id, carteira_id, ativo_id: 'A', data, tipo, quantidade, preco, taxas: 0, valor: null, fator: null });
// fevereiro/2027: R$ 16.800 em vendas comuns (lucro de R$ 4.800, isento) + day trade de 100 ações (R$ 4.200 em vendas, lucro de R$ 200)
const MOVS = [mv('1', '2027-01-05', 'compra', 1000, 30), mv('2', '2027-02-10', 'venda', 400, 42), mv('3', '2027-02-10', 'compra', 100, 40), mv('4', '2027-02-10', 'venda', 100, 42)];
Deno.test('DARF: sem escolha e "não contam" dão o mesmo valor (só o day trade)', () => {
    const semEscolha = darfDoMes('2027-02', MOVS, AT, [], {}), nao = darfDoMes('2027-02', MOVS, AT, [], { irDtLimite: 'nao' });
    assertEquals(semEscolha.swing, 0); assertEquals(semEscolha.dayTrade, 38);   // 20% de R$ 200 = R$ 40, menos o IRRF de 1% (R$ 2)
    assertEquals(semEscolha.total, 38); assertEquals(nao, semEscolha);
});
Deno.test('DARF: com "contam", fevereiro perde a isenção (16.800 + 4.200 > 20.000) e o lembrete cobra os 15%', () => {
    const sim = darfDoMes('2027-02', MOVS, AT, [], { irDtLimite: 'sim' });
    assertEquals(sim.swing, 720);   // 15% de R$ 4.800 (o IRRF de 0,005% daria R$ 0,84: até R$ 1 é dispensado)
    assertEquals(sim.total, 758);   // + R$ 38 do day trade
    assertEquals(sim.vencimento, '2027-03-31');
});
Deno.test('DARF: compra numa corretora e venda em outra no mesmo dia não é day trade', () => {
    const duas = [mv('1', '2027-01-05', 'compra', 1000, 30), mv('3', '2027-02-10', 'compra', 100, 40, 'c2'), mv('4', '2027-02-10', 'venda', 100, 42, 'c1')];
    assertEquals(darfDoMes('2027-02', duas, AT, [], {}).total, 0);   // venda comum de R$ 4.200: isenta
});
Deno.test('DARF: desdobramento entra na conta (venda depois de 1 virar 2 não é venda a descoberto)', () => {
    const desd = [mv('1', '2027-01-05', 'compra', 500, 60), { ...mv('2', '2027-01-20', 'desdobramento', 0, 0), fator: 2 }, mv('3', '2027-02-10', 'venda', 1000, 35)];
    assertEquals(darfDoMes('2027-02', desd, AT, [], {}).swing, Math.round((5000 * 0.15 - 35000 * 0.00005) * 100) / 100);   // lucro de R$ 5.000 sobre R$ 35.000 em vendas
});
Deno.test('DARF: conta sem IR fica fora e operação sem conta gravada é da conta padrão (IRRF por corretora)', () => {
    const t = (data: string, saida: number, extra: Record<string, unknown>) => ({ data, direcao: 'compra', entrada: 100000, saida, multiplicador: 0.2, contratos: 5, custos: 0, ...extra });
    // mesmo dia: +R$ 1.000 sem conta gravada e −R$ 1.000 na conta padrão → resultado zero, IRRF zero; a mesa (ir = false) não entra
    const tr = [t('2027-02-10', 101000, { conta: null }), t('2027-02-10', 99000, { conta: 'Santander' }), t('2027-02-11', 105000, { conta: 'Mesa', ir: false })];
    assertEquals(darfDoMes('2027-02', [], [], tr, {}).total, 0);
    assertEquals(darfDoMes('2027-02', [], [], [t('2027-02-11', 105000, { conta: 'Mesa', ir: true })], {}).dayTrade, 5000 * 0.2 - 50);   // 20% menos IRRF de 1%
});
Deno.test('leitura em páginas: 2.300 linhas chegam inteiras, na ordem', async () => {
    const todas = Array.from({ length: 2300 }, (_, i) => ({ i })), pedidos: number[][] = [];
    const L = await lerTudo((de, ate) => { pedidos.push([de, ate]); return Promise.resolve({ data: todas.slice(de, ate + 1), error: null }); });
    assertEquals(L.length, 2300); assertEquals(L[2299].i, 2299); assertEquals(pedidos, [[0, 999], [1000, 1999], [2000, 2999]]);
});
