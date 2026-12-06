// Dados de DEMONSTRAÇÃO para testes e prévia do Lectnex PRO 3.0 (Supabase simulado na rede, só no teste).
// Nada aqui vai para produção: números inventados, com sementes fixas para os prints serem reprodutíveis.
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function sessao(email, agoraMs) {
    const exp = Math.floor(agoraMs / 1000) + 3600, u = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email, factors: [], app_metadata: { provider: 'google' }, user_metadata: {} };
    const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email, role: 'authenticated', aal: 'aal1', amr: [{ method: 'oauth', timestamp: exp - 3600 }], exp })}.YXNzaW5hdHVyYS1kZS10ZXN0ZQ`;
    return { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: u };
}
function rng(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
// operações de novembro/2026 (dias úteis até 27/11), WIN, cinco estratégias
function tradesDemo() {
    const r = rng(7), est = ['Rompimento', 'Pullback', 'Reversão', 'Fluxo', 'Âncora'], out = []; let id = 0;
    for (let d = 3; d <= 27; d++) {
        const dt = new Date(Date.UTC(2026, 10, d)), wd = dt.getUTCDay(); if (wd === 0 || wd === 6 || d === 20) continue;
        const n = 2 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
            const h = 9 + Math.floor(r() * 8), mi = Math.floor(r() * 50), e = 128000 + Math.round(r() * 3000 / 5) * 5, dir = r() < .55 ? 'compra' : 'venda', s = est[Math.floor(r() * est.length)];
            const ganha = r() < (h === 12 ? .35 : .66), pts = ganha ? 150 + Math.round(r() * 300 / 5) * 5 : -(100 + Math.round(r() * 130 / 5) * 5), sinal = dir === 'compra' ? 1 : -1;
            out.push({ id: 't' + (id++), data: `2026-11-${String(d).padStart(2, '0')}`, hora_entrada: `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00`, hora_saida: `${String(h).padStart(2, '0')}:${String(mi + 8).padStart(2, '0')}:00`,
                ativo: 'WINZ26', multiplicador: 0.2, direcao: dir, contratos: 5, entrada: e, saida: e + pts * sinal, stop: e - 140 * sinal, alvo: e + 300 * sinal, custos: 3.5, estrategia: s, regras_ok: r() < .9, nota: null });
        }
    }
    return out;
}
const QUOTES = { '^BVSP': [129847.36, 1.23], EWZ: [34.72, 1.68], '^GSPC': [6099.97, .62], 'BRL=X': [5.1823, -.47], '^VIX': [12.89, -6.18], 'BTC-USD': [104327, 2.41] };
function intradayDemo(agoraMs) {
    const out = {}, ini = Date.UTC(2026, 10, 27, 13, 0), fim = Math.min(agoraMs, Date.UTC(2026, 10, 27, 20, 0));
    Object.entries(QUOTES).forEach(([s, [p, v]], j) => {
        const prev = p / (1 + v / 100), r = rng(31 + j), pts = []; let x = prev, n = Math.max(2, Math.floor((fim - ini) / 3e5));
        for (let i = 0; i <= n; i++) { const alvo = prev + (p - prev) * (i / n); x = x + (alvo - x) * .25 + prev * (r() - .5) * .0016; pts.push([ini + i * 3e5, i === n ? p : x]); }
        out[s] = { pts, prev, estado: 'regular', fonte: 'demo' };
    });
    return out;
}
function historicoDemo(syms, anos) {
    const out = {}, nDias = 260 * (anos || 1), fim = Date.UTC(2026, 10, 27);
    syms.forEach((s, j) => {
        const r = rng(j + 3), m = {}, tend = s === '^VIX' ? -.0004 : s === 'BRL=X' || s === 'DX-Y.NYB' ? -.0002 : .0006; let v = QUOTES[s] ? QUOTES[s][0] : 100 + j * 10, k = 0;
        const vals = []; for (let i = 0; i < nDias; i++) { vals.push(v); v /= 1 + tend + (r() - .5) * .022; }
        vals.reverse();
        for (let i = nDias - 1, t = fim; i >= 0; t -= 864e5) { const wd = new Date(t).getUTCDay(); if (wd === 0 || wd === 6) continue; m[new Date(t).toISOString().slice(0, 10)] = vals[i--]; k++; }
        out[s] = m;
    });
    return out;
}
async function instalar(ctx, p, { email = 'dono@gmail.com', agoraMs = Date.now(), prefs = {} } = {}) {
    const trades = tradesDemo(), TOKENS = [{ id: 'k0', nome: 'TradingView', final: 'a1B2', ativo: true, criado_em: new Date(agoraMs - 864e5).toISOString(), ultimo_uso: null }];
    await p.route('https://brapi.dev/**', r => r.abort());
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.route('https://api.bcb.gov.br/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }));
    await p.route('https://olinda.bcb.gov.br/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"value":[]}' }));
    await p.route('**/pro/config.js*', r => r.fulfill({ contentType: 'application/javascript', body: "window.LX_PRO_CONFIG={supabaseUrl:'https://teste.supabase.co',supabaseKey:'chave-publica-de-teste'};" }));
    await p.route('https://teste.supabase.co/**', async r => {
        const u = r.request().url(), corpo = r.request().postData() || '', J = o => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
        if (u.includes('/rpc/lx_registrar_acesso')) return J(true);
        if (u.includes('/auth/v1/user')) return J(sessao(email, agoraMs).user);
        if (u.includes('/rest/v1/pro_config')) return r.request().method() === 'GET' ? J({ prefs: Object.assign({ risco: { capital: 50000, pct: 1, dia: 1500, semana: 4000, maxOps: 8, regras: '' } }, prefs) }) : r.fulfill({ status: 201, body: '' });
        if (u.includes('/rest/v1/pro_carteiras')) return J([{ id: 'c1', nome: 'Toro ações', instituicao: 'Santander Toro', moeda: 'BRL' }]);
        if (u.includes('/rest/v1/pro_ativos')) return J([{ id: 'a1', codigo: 'PETR4', classe: 'acao', moeda: 'BRL' }, { id: 'a3', codigo: 'HGLG11', classe: 'fii', moeda: 'BRL' }]);
        if (u.includes('/rest/v1/pro_movimentacoes')) return J([{ id: 'm1', carteira_id: 'c1', ativo_id: 'a1', data: '2026-11-03', tipo: 'compra', quantidade: 300, preco: 36, taxas: 0, valor: null }, { id: 'm5', carteira_id: 'c1', ativo_id: 'a3', data: '2026-10-01', tipo: 'compra', quantidade: 100, preco: 158, taxas: 0, valor: null }]);
        if (u.includes('/rest/v1/pro_trades')) return r.request().method() === 'GET' ? J(trades) : r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
        if (u.includes('/rest/v1/pro_webhook_tokens')) return r.request().method() === 'GET' ? J(TOKENS) : (TOKENS.push({ id: 'k' + TOKENS.length, nome: 'TradingView', final: 'x9Qa', ativo: true, criado_em: new Date(agoraMs).toISOString(), ultimo_uso: null }), r.fulfill({ status: 201, body: '' }));
        if (u.includes('/rest/v1/pro_sinais') && u.includes('evento_id=eq.teste-1')) return r.request().method() === 'DELETE' ? r.fulfill({ status: 204, body: '' }) : J({ id: 'st1' });
        if (u.includes('/rest/v1/pro_sinais')) return J([{ id: 's1', indicador: 'lectnex', ticker: 'WINZ2026', contrato: 'WINZ2026', timeframe: '9', tipo: 'entrada_smc', direcao: 'compra', preco: 128450, stop: 128300, alvo: 128750, confirmado: true, atrasado: false, bruto: { grau: 'A++', setup: 'VARREDURA', vies: 'alta' }, barra_em: new Date(agoraMs - 6e5).toISOString(), recebido_em: new Date(agoraMs - 6e5).toISOString() }]);
        if (u.includes('/rest/v1/pro_webhook_falhas')) return J([]);
        if (u.includes('/rest/v1/pro_lectnex_estados')) { const out = []; for (let i = 0; i < 30; i++) { const t = Date.UTC(2026, 10, 27, 12, 15) + i * 9 * 6e4, p0 = 128300 + Math.round(Math.sin(i / 4) * 180 + i * 12), lado = i >= 18 ? 1 : 0;
            out.unshift({ barra_em: new Date(t).toISOString(), recebido_em: new Date(t + 9 * 6e4 + 5000).toISOString(), dados: { ticker: 'WINZ2026', preco: p0, lado, grau: lado ? 'A++' : '', setup: lado ? 'VARREDURA' : '', entrada: lado ? 128520 : null, stop: lado ? 128370 : null, alvo: lado ? 128820 : null, risco_pts: lado ? 150 : null, contratos: lado ? 2 : 0, risco_rs: lado ? 60 : null, sinais_dia: lado ? 1 : 0, stops_dia: 0, dia_r: 0.5, dia_encerrado: false, anc_max: 128600, anc_min: 128250, anc_meio: 128425, proj_cima: 128950, proj_baixo: 127900, max4h: 128700, min4h: 128100, pdh: 128900, pdl: 127950, vies: 'alta', saude_n: 20, saude_r: 4.5, saude_pf: 1.6, saude_acerto: 50, saude_status: 'fase normal', grafico_9m: true } }); }
            return J(/limit=1(&|$)/.test(u) ? out.slice(0, 1) : out); }
        if (u.includes('/rest/v1/pro_acessos')) return J([{ quando: new Date(agoraMs).toISOString(), email, autorizado: true, evento: 'login', navegador: 'teste' }]);
        if (u.includes('/functions/v1/tradingview')) return J({ ok: true, evento_id: 'teste-1', push: 'enviado' });
        if (u.includes('/functions/v1/cotacoes')) {
            const b = JSON.parse(corpo || '{}'), syms = b.simbolos || [];
            if (b.intraday) return J({ intraday: intradayDemo(agoraMs) });
            if (b.historico && b.diario) return J({ historico: historicoDemo(syms, b.anos) });
            if (b.historico) return J({ historico: {} });
            const out = {}; syms.forEach(s => { const q = QUOTES[s] || (s.endsWith('.SA') ? [37.2, .8] : null); if (q) out[s] = { preco: q[0], var: q[1], quando: agoraMs - 15 * 6e4 }; });
            if (!out['BRL=X']) out['BRL=X'] = { preco: 5.1823, var: -.47, quando: agoraMs }; return J({ cotacoes: out });
        }
        return J({});
    });
    await ctx.addInitScript(s => { try { localStorage.setItem('lx-pro-auth', s); } catch (_) { } }, JSON.stringify(sessao(email, agoraMs)));
}
module.exports = { instalar, tradesDemo, QUOTES };
