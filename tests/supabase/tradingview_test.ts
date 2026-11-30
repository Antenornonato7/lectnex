// Testes da função "tradingview" (webhook). Uso: deno test tests/supabase/tradingview_test.ts
(globalThis as Record<string, unknown>).__LX_TESTE__ = true;
const { tratar, validar, sha256, minutosTf, deveAvisar, textoAviso, tratarTeste } = await import('../../supabase/functions/tradingview/index.ts');
const ok = (c: boolean, m: string) => { if (!c) throw new Error(m); };
const AGORA = new Date('2026-11-30T13:30:00Z'), TOKEN = 'a'.repeat(40), IP = '52.89.214.238';
function cenario() {
    const sinais: Record<string, unknown>[] = [], falhas: string[] = [];
    let hashOk = '';
    const d = {
        agora: () => AGORA,
        acharToken: async (h: string) => h === hashOk ? { id: 'tk1', user_id: 'u1' } : null,
        contarUltimoMinuto: async () => sinais.length,
        inserir: async (row: Record<string, unknown>) => { if (sinais.some((s) => s.evento_id === row.evento_id)) return 'duplicado' as const; sinais.push(row); return 'ok' as const; },
        falha: async (m: string) => { falhas.push(m); }, usou: async () => { }
    };
    return { d, sinais, falhas, pronto: async () => { hashOk = await sha256(TOKEN); } };
}
const corpo = (o: Record<string, unknown> = {}) => JSON.stringify(Object.assign({ id: 'WINZ2026-9-1796045100000-entrada_smc-compra', indicador: 'lectnex', versao: '3.6.1', ticker: 'WINZ2026', contrato: 'WINZ2026', timeframe: '9', tipo: 'entrada_smc', grau: 'A++', setup: 'VARREDURA', direcao: 'compra', preco: 128450, stop: 128300, alvo: 128750, barra_em: 1796045100000, enviado_em: 1796045398000, confirmado: true }, o));
const req = (b: string, o: { ip?: string; t?: string; m?: string } = {}) => new Request(`https://x.supabase.co/functions/v1/tradingview?t=${o.t ?? TOKEN}`, { method: o.m ?? 'POST', body: o.m === 'GET' ? undefined : b, headers: { 'x-forwarded-for': `${o.ip ?? IP}, 10.0.0.1`, 'content-type': 'application/json' } });

Deno.test('alerta válido é gravado e normalizado', async () => { const c = cenario(); await c.pronto(); const r = await tratar(req(corpo()), c.d); ok(r.status === 200, 'status ' + r.status); ok(c.sinais.length === 1 && c.sinais[0].direcao === 'compra' && c.sinais[0].ticker === 'WINZ2026' && c.sinais[0].barra_em === '2026-11-30T13:25:00.000Z' && c.sinais[0].atrasado === false && c.sinais[0].user_id === 'u1', JSON.stringify(c.sinais[0])); });
Deno.test('mesmo id não entra duas vezes (dedupe)', async () => { const c = cenario(); await c.pronto(); await tratar(req(corpo()), c.d); const r = await tratar(req(corpo()), c.d); ok(r.status === 200 && (await r.json()).duplicado === true && c.sinais.length === 1, 'dedupe'); });
Deno.test('IP fora do TradingView é recusado', async () => { const c = cenario(); await c.pronto(); const r = await tratar(req(corpo(), { ip: '1.2.3.4' }), c.d); ok(r.status === 403 && c.sinais.length === 0 && c.falhas[0].includes('IPs'), 'ip'); });
Deno.test('token errado ou ausente é recusado', async () => { const c = cenario(); await c.pronto(); ok((await tratar(req(corpo(), { t: 'b'.repeat(40) }), c.d)).status === 401, 'token errado'); ok((await tratar(req(corpo(), { t: '' }), c.d)).status === 401, 'sem token'); ok(c.sinais.length === 0, 'gravou'); });
Deno.test('só POST', async () => { const c = cenario(); await c.pronto(); ok((await tratar(req('', { m: 'GET' }), c.d)).status === 405, 'get'); });
Deno.test('replay: enviado há mais de 5 min é recusado', async () => { const c = cenario(); await c.pronto(); const r = await tratar(req(corpo({ enviado_em: '2026-11-30T13:20:00Z' })), c.d); ok(r.status === 422 && c.falhas[0].includes('replay'), 'replay'); });
Deno.test('barra antiga é gravada como atrasada', async () => { const c = cenario(); await c.pronto(); await tratar(req(corpo({ id: 'x2', barra_em: '2026-11-30T13:00:00Z' })), c.d); ok(c.sinais[0].atrasado === true, 'atrasado'); });
Deno.test('limite de 30 por minuto', async () => { const c = cenario(); await c.pronto(); for (let i = 0; i < 30; i++) await tratar(req(corpo({ id: 'e' + i })), c.d); const r = await tratar(req(corpo({ id: 'e31' })), c.d); ok(r.status === 429 && c.sinais.length === 30, 'limite ' + r.status); });
Deno.test('corpo não-JSON, grande ou com campo de senha é recusado', async () => { const c = cenario(); await c.pronto(); ok((await tratar(req('LONG WIN agora'), c.d)).status === 400, 'texto'); ok((await tratar(req(corpo({ nota: 'x'.repeat(5000) })), c.d)).status === 413, 'grande'); ok((await tratar(req(corpo({ password: '123' })), c.d)).status === 422, 'senha'); ok(c.sinais.length === 0, 'gravou'); });
Deno.test('validação de campos', () => { ok(!validar({ indicador: 'x' }, AGORA).ok, 'indicador'); ok(!validar(JSON.parse(corpo({ direcao: 'talvez' })), AGORA).ok, 'direcao'); ok(!validar(JSON.parse(corpo({ preco: 'abc' })), AGORA).ok, 'preco'); ok(!validar(JSON.parse(corpo({ indicador: 'ancora' })), AGORA).ok, 'indicador antigo recusado'); const v = validar(JSON.parse(corpo({ confirmado: 'false', barra_em: 1796045100 })), AGORA); ok(v.ok && !v.sinal.confirmado && v.sinal.barra_em === '2026-11-30T13:25:00.000Z', 'normaliza'); });
Deno.test('timeframes', () => { ok(minutosTf('5') === 5 && minutosTf('1h') === 60 && minutosTf('1D') === 1440 && minutosTf('abc') === null, 'tf'); });
Deno.test('aviso no celular: só confirmado, no horário, dia útil e tipo escolhido', () => {
    const s = { tipo: 'entrada_smc', confirmado: true, atrasado: false }, seg10h = new Date('2026-11-30T13:00:00Z'), seg20h = new Date('2026-11-30T23:00:00Z'), dom = new Date('2026-11-29T13:00:00Z');
    ok(deveAvisar(s, null, seg10h), 'padrão avisa'); ok(!deveAvisar(s, null, seg20h), 'fora da janela'); ok(!deveAvisar(s, null, dom), 'domingo');
    ok(!deveAvisar({ ...s, confirmado: false }, null, seg10h), 'barra aberta'); ok(!deveAvisar({ ...s, atrasado: true }, null, seg10h), 'atrasado');
    ok(!deveAvisar({ ...s, tipo: 'elefante' }, null, seg10h), 'elefante fora do padrão'); ok(deveAvisar({ ...s, tipo: 'elefante' }, { tipos: ['elefante'] }, seg10h), 'elefante escolhido');
    ok(deveAvisar({ ...s, tipo: 'dia_encerrado' }, null, seg10h), 'dia encerrado avisa'); ok(!deveAvisar(s, { ativo: false }, seg10h), 'desligado');
});
Deno.test('aviso: dispara uma vez, só para sinal novo', async () => { const c = cenario(); await c.pronto(); const av: unknown[] = []; const d = { ...c.d, avisar: async (r: unknown) => { av.push(r); } };
    await tratar(req(corpo()), d); await tratar(req(corpo()), d); ok(av.length === 1, 'avisos: ' + av.length); });
Deno.test('texto do aviso', () => { const v = validar(JSON.parse(corpo()), AGORA); ok(v.ok, 'v'); if (v.ok) { const t = textoAviso(v.sinal); ok(t.titulo.includes('Entrada SMC A++') && t.titulo.includes('WINZ2026 9m') && t.corpo.includes('▲ COMPRA · varredura') && t.corpo.includes('entrada 128.450') && t.corpo.includes('stop 128.300'), JSON.stringify(t)); } });
const reqTeste = (auth: string, m = 'POST') => new Request('https://x.supabase.co/functions/v1/tradingview?teste=1', { method: m, headers: { authorization: auth, origin: 'https://lectnex.com.br', 'x-forwarded-for': '200.1.2.3' } });
function cenTeste(tokenOk = true) { const c = cenario(); const push: unknown[] = []; const d = { ...c.d, autenticar: async (a: string) => a === 'Bearer bom' ? 'u1' : null, tokenAtivo: async () => tokenOk ? { id: 'tk1' } : null, testesUltimoMinuto: async () => c.sinais.length, pushTeste: async (r: unknown) => { push.push(r); return 'enviado'; } }; return { c, d, push }; }
Deno.test('teste pelo PRO: com login grava como teste e manda push, sem passar pelos IPs', async () => { const { c, d, push } = cenTeste(); const r = await tratar(reqTeste('Bearer bom'), d); const j = await r.json(); ok(r.status === 200 && j.ok && j.push === 'enviado' && String(j.evento_id).startsWith('teste-'), JSON.stringify(j)); ok(c.sinais[0].tipo === 'teste' && c.sinais[0].user_id === 'u1' && push.length === 1, 'gravou'); ok(r.headers.get('access-control-allow-origin') === 'https://lectnex.com.br', 'cors'); });
Deno.test('teste pelo PRO: sem login, sem endereço ativo ou repetido demais é recusado', async () => { let x = cenTeste(); ok((await tratar(reqTeste('Bearer ruim'), x.d)).status === 401, 'sem login'); x = cenTeste(false); ok((await tratar(reqTeste('Bearer bom'), x.d)).status === 409, 'sem token'); x = cenTeste(); for (let i = 0; i < 5; i++) await tratar(reqTeste('Bearer bom'), x.d); ok((await tratar(reqTeste('Bearer bom'), x.d)).status === 429, 'limite'); ok((await tratarTeste(reqTeste('', 'OPTIONS'), x.d)).status === 200, 'preflight'); });
Deno.test('estado do painel vai para a tabela de estados, sem aviso nem histórico de sinais', async () => { const c = cenario(); await c.pronto(); const est: Record<string, unknown>[] = [], av: unknown[] = [];
    const d = { ...c.d, inserirEstado: async (r: Record<string, unknown>) => { est.push(r); }, avisar: async (r: unknown) => { av.push(r); } };
    const r = await tratar(req(corpo({ id: 'WINZ2026-9-1796045100000-estado', tipo: 'estado', direcao: 'neutro', lado: 0, anc_max: 129000, anc_min: 128200 })), d);
    ok(r.status === 200 && est.length === 1 && c.sinais.length === 0 && av.length === 0 && (est[0].dados as Record<string, unknown>).anc_max === 129000, 'estado'); });
