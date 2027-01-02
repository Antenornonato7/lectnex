/* Lectnex PRO · cliente Supabase de DEMONSTRAÇÃO (só na prévia; nunca vai para /pro).
   Substitui vendor/supabase.js: sem login, sem banco, sem rede. Operações, carteira e cotações são inventadas,
   geradas com sementes fixas relativas à data de hoje, para o dono testar a navegação no celular. */
(function () {
    'use strict';
    const rng = seed => { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
    const isoBRT = d => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const util = d => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w > 0 && w < 6; };
    const diasUteis = n => { const out = []; let t = Date.now(); while (out.length < n) { const k = isoBRT(t); if (util(k) && !out.includes(k)) out.unshift(k); t -= 864e5; } return out; };
    const ULT = diasUteis(1)[0];
    function trades() {
        const r = rng(7), est = ['Rompimento', 'Pullback', 'Reversão', 'Fluxo', 'Âncora'], out = []; let id = 0;
        diasUteis(24).forEach(d => {
            const n = 2 + Math.floor(r() * 3);
            for (let k = 0; k < n; k++) {
                const h = 9 + Math.floor(r() * 8), mi = Math.floor(r() * 50), e = 128000 + Math.round(r() * 600) * 5, dir = r() < .55 ? 'compra' : 'venda', s = est[Math.floor(r() * est.length)];
                const ganha = r() < (h === 12 ? .35 : .66), pts = ganha ? 150 + Math.round(r() * 60) * 5 : -(100 + Math.round(r() * 26) * 5), sg = dir === 'compra' ? 1 : -1;
                out.push({ id: 't' + (id++), data: d, hora_entrada: `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00`, hora_saida: `${String(h).padStart(2, '0')}:${String(mi + 8).padStart(2, '0')}:00`,
                    ativo: 'WINZ26', multiplicador: 0.2, direcao: dir, contratos: 5, entrada: e, saida: e + pts * sg, stop: e - 140 * sg, alvo: e + 300 * sg, custos: 3.5, estrategia: s, regras_ok: r() < .9, nota: null, criado_em: d + 'T12:00:00Z' });
            }
        });
        out.forEach((t, i) => { if (i % 4 === 3) { t.conta = 'Mesa Euroinvest'; t.ir = false; } else if (i % 4 === 1) { t.conta = 'Simulador'; t.ir = false; } else { t.conta = null; t.ir = true; } });   // demonstração: parte é da mesa e do simulador
        return out;
    }
    const Q = { '^BVSP': [129847.36, 1.23], EWZ: [34.72, 1.68], '^GSPC': [6099.97, .62], '^IXIC': [19820.5, .91], 'DX-Y.NYB': [104.2, -.21], 'BRL=X': [5.1823, -.47], '^VIX': [12.89, -6.18], '^TNX': [4.21, -.4], 'BZ=F': [73.4, 1.29], 'GC=F': [2650, .3], 'BTC-USD': [104327, 2.41],
        'PETR4.SA': [37.9, 1.1], 'HGLG11.SA': [161.2, .4], 'ITUB4.SA': [36.1, .8], 'VALE3.SA': [61.4, -.7], 'ABEV3.SA': [14.6, .3], 'BPAC11.SA': [48.9, 1.4], 'WEGE3.SA': [44.2, -.2], 'ITSA4.SA': [11.8, .6], 'BBDC4.SA': [15.3, -1.1], 'AXIA3.SA': [46.7, 0], 'VIVT3.SA': [33.4, .5], 'BBAS3.SA': [22.8, 2.1], 'SBSP3.SA': [96.5, -.4], 'B3SA3.SA': [12.7, .9], 'AAPL': [228.4, .7], VSVNX: [35.25, .4], 'BRK-B': [478.1, .3], MSFT: [431.2, .9], VOO: [552.4, .6],
        'ES=F': [6112.5, .58], 'NQ=F': [21790, .88], 'MXN=X': [18.42, -.21], 'ZAR=X': [17.05, -.35], 'AUD=X': [1.532, -.12], 'EUR=X': [.921, -.08], 'JPY=X': [150.4, .1] };
    const ultFech = (() => { const d = new Date(ULT + 'T20:00:00Z'); return Math.min(Date.now() - 15 * 6e4, d.getTime()); })();
    function intraday(syms) {
        const out = {}, ini = Date.parse(ULT + 'T13:00:00Z'), fim = Math.min(Date.now() - 15 * 6e4, Date.parse(ULT + 'T20:00:00Z'));
        Object.entries(Q).filter(([s], j) => syms.length ? syms.includes(s) : j < 11).forEach(([s, [p, v]]) => {
            const j = Object.keys(Q).indexOf(s);
            const prev = p / (1 + v / 100), r = rng(31 + j), pts = [], n = Math.max(3, Math.floor((fim - ini) / 3e5)); let x = prev;
            for (let i = 0; i <= n; i++) { const alvo = prev + (p - prev) * (i / n); x = x + (alvo - x) * .25 + prev * (r() - .5) * .0016; pts.push([ini + i * 3e5, i === n ? p : x]); }
            out[s] = { pts, prev, estado: 'fechado', fonte: 'demonstração' };
        });
        return out;
    }
    function historico(syms, anos) {
        const out = {}, n = 260 * (anos || 1);
        syms.forEach((s, j) => {
            const r = rng(j + 3), tend = s === '^VIX' ? -.0004 : s === 'BRL=X' || s === 'DX-Y.NYB' ? -.0002 : .0006; let v = Q[s] ? Q[s][0] : 100 + j * 10;
            const vals = []; for (let i = 0; i < n; i++) { vals.push(v); v /= 1 + tend + (r() - .5) * .022; }
            const m = {}; let i = 0, t = Date.parse(ULT + 'T12:00:00Z'); while (i < n) { const k = new Date(t).toISOString().slice(0, 10); if (util(k)) m[k] = vals[i++]; t -= 864e5; }
            out[s] = (window.__DEMO_HIST || {})[s] || m;   // fotos da prévia: séries de verdade, quando o robô as deixou aqui
        });
        return out;
    }
    // registro de acessos da prévia: dono (você), a convidada e uma tentativa negada; o banco real separa isso pelo RLS (0023)
    function ACESSOS_DEMO(membro) {
        const UA = { mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', ip: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1', an: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' };
        const a = (min, uid, email, ok, ev, ua) => ({ quando: new Date(Date.now() - min * 6e4).toISOString(), user_id: uid, email, autorizado: ok, evento: ev, navegador: UA[ua] });
        if (membro) return [a(2, 'demo', 'convidada@exemplo.com', true, 'sessao', 'an'), a(40, 'demo', 'convidada@exemplo.com', true, 'login', 'an'), a(60 * 26, 'demo', 'convidada@exemplo.com', true, 'login', 'mac')];
        return [a(1, 'demo', 'demonstracao@lectnex', true, 'sessao', 'mac'), a(35, 'demo', 'demonstracao@lectnex', true, 'login', 'mac'), a(40, 'u-conv', 'convidada@exemplo.com', true, 'login', 'an'),
            a(60 * 5, 'demo', 'demonstracao@lectnex', true, 'login', 'ip'), a(60 * 19, 'u-x', 'desconhecido@gmail.com', false, 'login', 'an'), a(60 * 26, 'u-conv', 'convidada@exemplo.com', true, 'login', 'mac'), a(60 * 30, 'demo', 'demonstracao@lectnex', true, 'logout', 'ip')];
    }
    const DB = window.__DEMO_DB = {
        pro_config: [{ user_id: 'demo', prefs: { risco: { capital: 50000, pct: 1, dia: 1500, semana: 4000, maxOps: 8, regras: '' }, satelite: { carteira: 'c2', max: 20, maxAtivo: 5 }, provAuto: true, metaRenda: 1500 } }],
        pro_carteiras: [{ id: 'c1', nome: 'Toro ações', instituicao: 'Santander Toro', moeda: 'BRL' }, { id: 'c2', nome: 'Satélite demo', instituicao: 'Corretora Demo EUA', moeda: 'USD' }, { id: 'c3', nome: '401(k) demo', instituicao: 'Corretora Demo EUA', moeda: 'USD' }],
        pro_ativos: [{ id: 'a1', codigo: 'PETR4', classe: 'acao', moeda: 'BRL' }, { id: 'a2', codigo: 'HGLG11', classe: 'fii', moeda: 'BRL' }, { id: 'a3', codigo: 'ITUB4', classe: 'acao', moeda: 'BRL' },
            { id: 'a4', codigo: 'CDB Banco Demo 110% CDI 2028', classe: 'cdb', moeda: 'BRL', rf_indexador: 'cdi', rf_taxa: 110, rf_vencimento: '2028-06-01', rf_emissor: 'Banco Demo', rf_liquidez: 'vencimento', rf_fgc: true },
            { id: 'a5', codigo: 'TESOURO IPCA+ 2035', classe: 'tesouro', moeda: 'BRL', rf_indexador: 'ipca', rf_taxa: 7.1, rf_vencimento: '2035-05-15', rf_emissor: 'Tesouro Nacional', rf_liquidez: 'diaria' },
            { id: 'a9', codigo: 'CDB BANCO DEMO IPCA+6% 2031', classe: 'cdb', moeda: 'BRL', rf_indexador: 'ipca', rf_taxa: 6, rf_vencimento: '2031-03-03', rf_emissor: 'Banco Demo', rf_liquidez: 'vencimento', rf_fgc: true },
            { id: 'a10', codigo: 'CDB BANCO DEMO IPCA+9,75% 2027', classe: 'cdb', moeda: 'BRL', rf_indexador: 'ipca', rf_taxa: 9.75, rf_vencimento: '2027-05-17', rf_emissor: 'Banco Demo', rf_liquidez: 'vencimento', rf_fgc: true },
            { id: 'a11', codigo: 'BRSTNCNTF1Q8', classe: 'tesouro', moeda: 'BRL', rf_vencimento: '2033-01-01', rf_indexador: 'pre' },
            { id: 'a15', codigo: 'DEB DEMO IGPM+6% 2030', classe: 'debenture', moeda: 'BRL', rf_indexador: 'igpm', rf_taxa: 6, rf_vencimento: '2030-07-15', rf_emissor: 'Empresa Demo' }, { id: 'a16', codigo: 'XYZW', classe: 'acao_us', moeda: 'USD', pais: 'US' },
            { id: 'a12', codigo: 'BRK.B', classe: 'acao_us', moeda: 'USD', pais: 'US' }, { id: 'a13', codigo: 'NASDAQ:MSFT', classe: 'acao_us', moeda: 'USD', pais: 'US' }, { id: 'a14', codigo: 'VOO', classe: 'etf', moeda: 'BRL', pais: 'BR' },
            { id: 'a7', codigo: 'BRSTNCNTB0O7', classe: 'tesouro', moeda: 'BRL', rf_vencimento: '2035-05-15', rf_indexador: 'ipca' },
            { id: 'a8', codigo: 'VANGUARD TARGET 2070', classe: 'etf_us', moeda: 'USD', pais: 'US' },
            { id: 'a6', codigo: 'VGBL PREV DEMO RF', classe: 'previdencia', moeda: 'BRL', rf_emissor: 'Seguradora Demo', rf_liquidez: 'diaria', cnpj_fundo: '99999999000191' }],
        pro_movimentacoes: [
            { id: 'm1', carteira_id: 'c1', ativo_id: 'a1', data: '2026-09-03', tipo: 'compra', quantidade: 300, preco: 34, taxas: 0, valor: null },
            { id: 'm2', carteira_id: 'c1', ativo_id: 'a2', data: '2026-08-01', tipo: 'compra', quantidade: 60, preco: 155, taxas: 0, valor: null },
            { id: 'm3', carteira_id: 'c1', ativo_id: 'a3', data: '2026-10-10', tipo: 'compra', quantidade: 200, preco: 33.5, taxas: 0, valor: null },
            { id: 'm4', carteira_id: 'c1', ativo_id: 'a4', data: '2026-07-15', tipo: 'compra', quantidade: 1, preco: 10000, taxas: 0, valor: null },
            { id: 'm5', carteira_id: 'c1', ativo_id: 'a2', data: '2026-11-14', tipo: 'rendimento', quantidade: null, preco: null, valor: 66, taxas: 0 },
            { id: 'm6', carteira_id: 'c1', ativo_id: 'a5', data: '2026-02-10', tipo: 'compra', quantidade: 3, preco: 1905.4, taxas: 0, valor: null },
            { id: 'm21', carteira_id: 'c1', ativo_id: 'a15', data: '2026-02-03', tipo: 'compra', quantidade: 1, preco: 3000, taxas: 0, valor: null }, { id: 'm22', carteira_id: 'c2', ativo_id: 'a16', data: '2026-09-01', tipo: 'compra', quantidade: 4, preco: 50, taxas: 0, valor: null },
            { id: 'm18', carteira_id: 'c1', ativo_id: 'a12', data: '2026-10-01', tipo: 'compra', quantidade: 2, preco: 460, taxas: 0, valor: null }, { id: 'm19', carteira_id: 'c2', ativo_id: 'a13', data: '2026-10-01', tipo: 'compra', quantidade: 3, preco: 415, taxas: 0, valor: null }, { id: 'm20', carteira_id: 'c1', ativo_id: 'a14', data: '2026-10-01', tipo: 'compra', quantidade: 1, preco: 520, taxas: 0, valor: null },
            { id: 'm16', carteira_id: 'c1', ativo_id: 'a10', data: '2026-05-18', tipo: 'compra', quantidade: 1, preco: 4004, taxas: 0, valor: null },
            { id: 'm17', carteira_id: 'c1', ativo_id: 'a11', data: '2026-04-01', tipo: 'compra', quantidade: 2, preco: 860, taxas: 0, valor: null },
            { id: 'm15', carteira_id: 'c1', ativo_id: 'a9', data: '2026-03-02', tipo: 'compra', quantidade: 1, preco: 5000, taxas: 0, valor: null },
            { id: 'm11', carteira_id: 'c1', ativo_id: 'a1', data: '2026-09-10', tipo: 'compra', quantidade: 800, preco: 33, taxas: 0, valor: null },
            { id: 'm12', carteira_id: 'c1', ativo_id: 'a1', data: '2026-10-15', tipo: 'venda', quantidade: 900, preco: 37, taxas: 0, valor: null },
            { id: 'm13', carteira_id: 'c1', ativo_id: 'a2', data: '2026-11-05', tipo: 'venda', quantidade: 20, preco: 162, taxas: 0, valor: null },
            { id: 'm14', carteira_id: 'c1', ativo_id: 'a3', data: '2026-11-12', tipo: 'venda', quantidade: 50, preco: 31.9, taxas: 0, valor: null },
            { id: 'm9', carteira_id: 'c1', ativo_id: 'a7', data: '2026-06-02', tipo: 'compra', quantidade: 0.5, preco: 1980, taxas: 0, valor: null },
            { id: 'm10', carteira_id: 'c3', ativo_id: 'a8', data: '2026-11-27', tipo: 'compra', quantidade: 17.541, preco: 166.25, taxas: 0, valor: null },
            { id: 'm7', carteira_id: 'c1', ativo_id: 'a6', data: '2026-03-20', tipo: 'compra', quantidade: 1, preco: 20000, taxas: 0, valor: null },
            { id: 'm8', carteira_id: 'c1', ativo_id: 'a6', data: '2026-11-18', tipo: 'compra', quantidade: 1, preco: 5000, taxas: 0, valor: null }],
        pro_trades: trades(), pro_alertas: [], pro_acessos: ACESSOS_DEMO(),
        pro_trades_historico: [], pro_movimentacoes_historico: [], pro_webhook_tokens: [], pro_webhook_falhas: [],
        pro_lectnex_estados: (() => { const out = [], base = Date.parse(ULT + 'T12:15:00Z'); for (let i = 0; i < 30; i++) { const t = base + i * 9 * 6e4, p0 = 128300 + Math.round(Math.sin(i / 4) * 180 + i * 12), lado = i >= 18 ? 1 : 0;
            out.unshift({ barra_em: new Date(t).toISOString(), recebido_em: new Date(t + 9 * 6e4).toISOString(), dados: { ticker: 'WINZ2026', preco: p0, lado, grau: lado ? 'A++' : '', setup: lado ? 'VARREDURA' : '', entrada: lado ? 128520 : null, stop: lado ? 128370 : null, alvo: lado ? 128820 : null, contratos: lado ? 2 : 0, risco_rs: lado ? 60 : null, sinais_dia: lado ? 1 : 0, stops_dia: 0, dia_r: 0.5, dia_encerrado: false, anc_max: 128600, anc_min: 128250, anc_meio: 128425, proj_cima: 128950, proj_baixo: 127900, max4h: 128700, min4h: 128100, pdh: 128900, pdl: 127950, vies: 'alta', saude_n: 20, saude_r: 4.5, saude_pf: 1.6, saude_acerto: 50, saude_status: 'fase normal', grafico_9m: true } }); } return out; })(),
        pro_sinais: [{ id: 's1', indicador: 'lectnex', ticker: 'WINZ2026', contrato: 'WINZ2026', timeframe: '9', tipo: 'entrada_smc', bruto: { grau: 'A++', setup: 'VARREDURA', vies: 'alta' }, direcao: 'compra', preco: 128450, stop: 128300, alvo: 128750, confirmado: true, atrasado: false, barra_em: new Date(Date.now() - 36e5).toISOString(), recebido_em: new Date(Date.now() - 36e5).toISOString() }]
    };
    // prévia da 2ª pessoa (?papel=membro): área nova, vazia, só com os acessos dela (no banco real, a migração 0023 garante isso)
    const PAPEL = new URLSearchParams(location.search).get('papel') === 'membro' ? 'membro' : 'dono';
    const EMAIL = PAPEL === 'membro' ? 'convidada@exemplo.com' : 'demonstracao@lectnex';
    if (PAPEL === 'membro') Object.keys(DB).forEach(k => { DB[k] = k === 'pro_acessos' ? ACESSOS_DEMO(true) : []; });
    DB.pro_movimentacoes.forEach(m => { if (!('evento' in m)) m.evento = null; if (!m.origem) m.origem = 'manual'; }); DB.pro_mov_historico = [];
    if (new URLSearchParams(location.search).get('prov') === 'off') DB.pro_config.forEach(c => { c.prefs.provAuto = false; });   // ?prov=off: prévia com o automático desligado
    let uid = 1000;
    // Business, combinado com aceite: na prévia, os combinados enviados moram no navegador, para a página do cliente (outra página) achar
    const CMB = 'demo.business_combinados', cmbLer = () => { try { return JSON.parse(localStorage.getItem(CMB) || '[]'); } catch (e) { return []; } }, cmbPor = L => { try { localStorage.setItem(CMB, JSON.stringify(L)); } catch (e) { } };
    const uuid = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
    // Business, link de marcação: a vitrine e os pedidos também moram no navegador, com as mesmas regras da migração 0032
    const lsLer = k => { try { return JSON.parse(localStorage.getItem('demo.' + k) || '[]'); } catch (e) { return []; } }, lsPor = (k, L) => { try { localStorage.setItem('demo.' + k, JSON.stringify(L)); } catch (e) { } };
    function marcarRpc(nome, a) {
        const V = lsLer('business_vitrines'), P = lsLer('business_pedidos'), agora = Date.now(), p2 = n => String(n).padStart(2, '0'), d0 = new Date(), hoje = d0.getFullYear() + '-' + p2(d0.getMonth() + 1) + '-' + p2(d0.getDate());
        if (nome === 'lx_marcar_estado') { const p = P.find(x => x.id === a.p_pedido); return { data: p ? { id: p.id, estado: p.estado, dia: p.dia, ini: p.ini, min: p.min, servico: p.servico, nome: p.nome } : null, error: null }; }
        const v = V.find(x => x.id === a.p_id); if (!v) return { data: null, error: null };
        const vale = p => p.vitrine === v.id && ((p.estado === 'pedido' && agora - Date.parse(p.criado_em) < 864e5) || (p.estado === 'aceito' && p.decidido_em > v.atualizado_em));
        if (nome === 'lx_marcar_ver') return { data: { dados: v.dados, ativo: v.ativo, atualizado_em: v.atualizado_em, ocupados: P.filter(p => vale(p) && p.dia >= hoje).map(p => [p.dia, p.ini, p.min]) }, error: null };
        const erro = e => ({ data: { erro: e }, error: null }), nomeC = String(a.p_nome || '').replace(/\s+/g, ' ').trim().slice(0, 60), tel = String(a.p_tel || '').replace(/\D/g, ''), s = (v.dados.srv || [])[a.p_srv];
        if (nomeC.length < 2 || !/^\d{10,11}$/.test(tel) || !s) return erro('dados'); if (!v.ativo) return erro('pausado');
        const dur = s[1], passo = v.dados.passo || 30, quando = new Date(+a.p_dia.slice(0, 4), +a.p_dia.slice(5, 7) - 1, +a.p_dia.slice(8), 0, a.p_ini).getTime();
        if ((v.dados.modo !== 'dia' && a.p_ini % passo) || quando < agora + (v.dados.antes || 0) * 6e4 || !((v.dados.dias || {})[a.p_dia] || []).some(b => b[0] <= a.p_ini && a.p_ini + dur <= b[1])) return erro('fora');
        const esp = P.filter(p => p.vitrine === v.id && p.estado === 'pedido' && agora - Date.parse(p.criado_em) < 864e5);
        if (esp.length >= 12 || P.filter(p => p.vitrine === v.id && agora - Date.parse(p.criado_em) < 36e5).length >= 20) return erro('cheio'); if (esp.filter(p => p.tel === tel).length >= 2) return erro('repetido');
        if (P.some(p => vale(p) && p.dia === a.p_dia && p.ini < a.p_ini + dur && a.p_ini < p.ini + p.min)) return erro('ocupado');
        const n = { id: uuid(), vitrine: v.id, user_id: 'demo', dia: a.p_dia, ini: a.p_ini, min: dur, servico: String(s[0]).slice(0, 80), valor: s[2] || 0, nome: nomeC, tel, estado: 'pedido', criado_em: new Date().toISOString(), decidido_em: null };
        P.push(n); lsPor('business_pedidos', P); return { data: { id: n.id, estado: 'pedido', dia: n.dia, ini: n.ini, min: n.min, servico: n.servico, nome: n.nome }, error: null };
    }
    // Business, link de aprovação: mesmas regras da migração 0033
    function aprovaRpc(nome, a) {
        const T = lsLer('business_aprovacoes'), c = T.find(x => x.id === a.p_id); if (!c) return { data: null, error: null };
        const novo = T.some(n => n.ref === c.ref && n.versao > c.versao), est = () => c.respondido_em ? 'respondido' : novo ? 'trocado' : c.cancelado_em ? 'cancelado' : Date.parse(c.vence_em) <= Date.now() ? 'vencido' : 'aberto';
        if (nome === 'lx_aprovacao_responder' && est() === 'aberto') {
            const r = a.p_resp; if (!Array.isArray(r) || r.length !== c.dados.linhas.length || r.some(x => x !== 1 && x !== 2) || (c.dados.modo === 'tudo' && r.includes(1) && r.includes(2))) return { data: null, error: { code: '22023', message: 'resposta inválida' } };
            c.resposta = r; c.motivo = r.includes(1) || ![1, 2, 3].includes(a.p_motivo) ? null : a.p_motivo; c.respondido_em = new Date().toISOString(); lsPor('business_aprovacoes', T);
        }
        const e = est(), d = c.dados;
        return { data: e === 'aberto' || e === 'respondido' ? { estado: e, dados: d, versao: c.versao, vence_em: c.vence_em, resposta: c.resposta, motivo: c.motivo, respondido_em: c.respondido_em, novo } : { estado: e, dados: { prof: d.prof, de: d.de, nome: d.nome, art: d.art, fone: d.fone } }, error: null };
    }
    function consulta(tabela) {
        const st = { tabela, filtros: [], op: 'select', dados: null, uma: false, ordem: [] };
        const exec = () => {
            if (tabela === 'business_combinados') {
                let T = cmbLer(); const casa = x => st.filtros.every(([k, v]) => k === 'user_id' || String(x[k]) === String(v));
                if (st.op === 'insert') { const n = Object.assign({ id: uuid(), aceito_em: null, aceito_por: null, criado_em: new Date().toISOString() }, st.dados); if (new URLSearchParams(location.search).get('semcomb')) return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.business_combinados' in the schema cache" } }; T.push(n); cmbPor(T); return { data: st.uma ? n : [n], error: null }; }
                if (st.op === 'delete') { cmbPor(T.filter(x => !casa(x))); return { data: null, error: null }; }
                return { data: T.filter(casa), error: null };
            }
            if (tabela === 'business_vitrines' || tabela === 'business_pedidos') {
                let T = lsLer(tabela); const casa = x => st.filtros.every(([k, v]) => k === 'user_id' || String(x[k]) === String(v)), agora = new Date().toISOString();
                if (st.op === 'insert') { if (new URLSearchParams(location.search).get('semlink')) return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.business_vitrines' in the schema cache" } }; const n = Object.assign({ id: uuid(), user_id: 'demo', ativo: true, atualizado_em: agora, criado_em: agora }, st.dados); T.push(n); lsPor(tabela, T); return { data: st.uma ? n : [n], error: null }; }
                if (st.op === 'update') { T.filter(casa).forEach(x => Object.assign(x, st.dados, tabela === 'business_vitrines' ? { atualizado_em: agora } : { decidido_em: agora })); lsPor(tabela, T); return { data: null, error: null }; }
                if (st.op === 'delete') { const sai = T.filter(casa).map(x => x.id); lsPor(tabela, T.filter(x => !casa(x))); if (tabela === 'business_vitrines') lsPor('business_pedidos', lsLer('business_pedidos').filter(p => !sai.includes(p.vitrine))); return { data: null, error: null }; }
                return { data: T.filter(casa), error: null };
            }
            if (tabela === 'business_aprovacoes') {
                const T = lsLer(tabela), casa = x => st.filtros.every(([k, v]) => k === 'user_id' || String(x[k]) === String(v)), agora = new Date().toISOString();
                if (new URLSearchParams(location.search).get('semaprova')) return { data: null, error: { code: 'PGRST205', message: "Could not find the table 'public.business_aprovacoes' in the schema cache" } };
                if (st.op === 'insert') { if (T.some(x => x.ref === st.dados.ref && x.versao === st.dados.versao)) return { data: null, error: { code: '23505', message: 'duplicate key' } }; const n = Object.assign({ id: uuid(), resposta: null, motivo: null, respondido_em: null, cancelado_em: null, criado_em: agora, vence_em: new Date(Date.now() + 15 * 864e5).toISOString() }, st.dados); T.push(n); lsPor(tabela, T); return { data: st.uma ? n : [n], error: null }; }
                if (st.op === 'update') { T.filter(x => casa(x) && !x.respondido_em).forEach(x => Object.assign(x, st.dados)); lsPor(tabela, T); return { data: null, error: null }; }
                if (st.op === 'delete') { lsPor(tabela, T.filter(x => !casa(x))); return { data: null, error: null }; }
                return { data: T.filter(casa), error: null };
            }
            const T = DB[tabela] = DB[tabela] || [];
            const casa = x => st.filtros.every(([k, v]) => String(x[k]) === String(v));
            if (st.op === 'insert') { if (tabela === 'pro_movimentacoes' && [].concat(st.dados).some(n => n.evento && T.some(y => y.evento === n.evento && y.ativo_id === n.ativo_id && y.carteira_id === n.carteira_id))) return { data: null, error: { message: 'duplicate key value violates unique constraint "pro_mov_evento_unico"' } }; const L = (Array.isArray(st.dados) ? st.dados : [st.dados]).map(x => Object.assign({ id: 'n' + (uid++), criado_em: new Date().toISOString(), ativo: true }, x)); T.push(...L); return { data: st.uma ? L[0] : L, error: null }; }
            if (st.op === 'upsert') { const L = Array.isArray(st.dados) ? st.dados : [st.dados]; L.forEach(x => { const k = T.findIndex(y => (x.id && y.id === x.id) || (tabela === 'pro_config') || (tabela === 'business_dados')); if (k >= 0) T[k] = Object.assign(T[k], x); else T.push(Object.assign({ id: 'n' + (uid++) }, x)); }); return { data: L, error: null }; }
            if (st.op === 'update') { T.filter(casa).forEach(x => Object.assign(x, st.dados)); return { data: null, error: null }; }
            if (st.op === 'delete') { if (tabela === 'pro_movimentacoes') T.filter(casa).forEach(x => DB.pro_mov_historico.push({ acao: 'delete', antes: JSON.parse(JSON.stringify(x)) })); DB[tabela] = T.filter(x => !casa(x)); return { data: null, error: null }; }
            let L = T.filter(casa).map(x => JSON.parse(JSON.stringify(x)));
            st.ordem.slice().reverse().forEach(([k, asc]) => L.sort((a, b) => (a[k] == null ? '' : String(a[k])).localeCompare(b[k] == null ? '' : String(b[k])) * (asc ? 1 : -1)));
            return { data: st.uma ? (L[0] || null) : L, error: null };
        };
        const q = {
            select() { return q; }, order(k, o) { st.ordem.push([k, !o || o.ascending !== false]); return q; }, limit() { return q; }, range() { return q; },
            eq(k, v) { st.filtros.push([k, v]); return q; }, gte() { return q; }, lte() { return q; }, in() { return q; }, is() { return q; }, not() { return q; },
            maybeSingle() { st.uma = true; return q; }, single() { st.uma = true; return q; },
            insert(d) { st.op = 'insert'; st.dados = d; return q; }, upsert(d) { st.op = 'upsert'; st.dados = d; return q; }, update(d) { st.op = 'update'; st.dados = d; return q; }, delete() { st.op = 'delete'; return q; },
            then(ok, ko) { return new Promise(res => setTimeout(() => res(exec()), 60)).then(ok, ko); }
        };
        return q;
    }
    const TELA = (new URLSearchParams(location.search).get('tela') || '');   // prévia das telas de entrada: ?tela=login | mfa | negado
    const sessao = { access_token: 'demo', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'demo', email: EMAIL, user_metadata: PAPEL === 'membro' ? { full_name: 'Convidada' } : {} } };
    window.supabase = {
        createClient() {
            return {
                auth: {
                    getSession: async () => ({ data: { session: TELA === 'login' ? null : sessao } }), signOut: async () => ({}), signInWithOAuth: async () => ({ error: null }),
                    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() { } } } }),
                    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: TELA === 'mfa' ? 'aal2' : 'aal1' } }), listFactors: async () => ({ data: { totp: TELA === 'mfa' ? [{ id: 'demo', status: 'verified' }] : [] } }), enroll: async () => ({ error: { message: 'indisponível na demonstração' } }) }
                },
                rpc: async (nome, args) => nome.startsWith('lx_marcar_') ? marcarRpc(nome, args || {}) : nome.startsWith('lx_aprovacao_') ? aprovaRpc(nome, args || {}) : nome === 'lx_combinado_ver' || nome === 'lx_combinado_aceitar' ? (() => {
                    const T = cmbLer(), c = T.find(x => x.id === (args || {}).p_id); if (!c) return { data: null, error: null };
                    if (nome === 'lx_combinado_aceitar' && !c.aceito_em) { c.aceito_em = new Date().toISOString(); c.aceito_por = String(args.p_nome || '').replace(/\s+/g, ' ').trim().slice(0, 60); cmbPor(T); }
                    return { data: nome === 'lx_combinado_ver' ? { dados: c.dados, versao: c.versao, aceito_em: c.aceito_em, aceito_por: c.aceito_por, atual: !T.some(n => n.ref === c.ref && n.versao > c.versao) } : { aceito_em: c.aceito_em, aceito_por: c.aceito_por }, error: null };
                })() : ({ data: nome === 'lx_registrar_acesso' ? TELA !== 'negado' : nome === 'lx_business' ? PAPEL === 'dono' : nome === 'lx_business_apagar_tudo' ? (DB.business_dados = [], cmbPor([]), lsPor('business_vitrines', []), lsPor('business_pedidos', []), lsPor('business_aprovacoes', []), 1) : nome === 'lx_papel' ? PAPEL : nome === 'pro_ia_pregoes' ? [{ dia: ULT, resposta: 'Exemplo de resumo guardado: o Ibovespa recuou com cautela antes do payroll e o dólar subiu acompanhando os juros americanos.', modelo: 'gemini-3.5-flash-lite (prévia)' }] : null, error: null }),
                from: t => consulta(t),
                functions: {
                    invoke: async (nome, { body } = {}) => {
                        await new Promise(r => setTimeout(r, 120));
                        if (nome === 'gemini') {   // prévia: resposta de exemplo (a real vem da função "gemini" com a chave do Google)
                            if (body && body.status) return { data: { usados: 3, memoria: 5, limite: 300 } };
                            if (body && body.tarefa === 'pregao') return { data: { resposta: 'Exemplo: o Ibovespa oscilou perto da estabilidade e o dólar subiu de manhã, provavelmente com os dados de emprego dos EUA (09h23); à tarde o índice ganhou força com o noticiário local.', modelo: 'gemma-4-31b-it (prévia)', memoria: true } };
                            const t = body && body.tarefa === 'manchete' ? 'Exemplo de explicação: a notícia mexe com a expectativa de juros, o que costuma pesar no DI longo e no dólar (WDO); no WIN o efeito vem pelo humor do investidor estrangeiro.' : 'Exemplo de resposta: o **ajuste diário** é a liquidação em dinheiro, todo dia, da diferença entre o preço de ajuste de hoje e o de ontem (ou o preço da sua entrada).\n\nNo WIN, cada ponto vale R$ 0,20 por contrato.';
                            return { data: { resposta: t, modelo: 'gemma-4-31b-it (prévia)', memoria: false, usados: 4, limite: 300 } };
                        }
                        const syms = (body && body.simbolos) || [];
                        if (body && body.intraday) return { data: { intraday: window.__DEMO_INTRA || intraday(syms) } };
                        if (body && body.velas) { const h = historico(syms, body.anos), out = {}; Object.entries(h).forEach(([k, m]) => { let a = null; out[k] = (window.__DEMO_VELAS || {})[k] || Object.keys(m).sort().map((d, i) => { const c = m[d], o = a == null ? c : a, f = 1 + ((i * 7) % 10) / 900; a = c; return [d, o, Math.max(o, c) * f, Math.min(o, c) / f, c, 1e6 * (3 + (i * 13) % 7)]; }); }); return { data: { velas: out } }; }
                        if (body && body.historico && body.diario) return { data: { historico: historico(syms, body.anos) } };
                        if (body && body.historico) { const h = historico(syms, 5), out = {}; Object.entries(h).forEach(([s, m]) => { out[s] = {}; Object.keys(m).forEach(k => { out[s][k.slice(0, 7)] = m[k]; }); }); return { data: { historico: out } }; }
                        const out = {}; syms.forEach(s => { const r = (window.__DEMO_Q || {})[s], q = r || (window.__DEMO_Q && /\.SA$/.test(s) ? null : Q[s]); if (q) out[s] = { preco: q[0], var: q[1], quando: r ? r[2] : ultFech }; }); return { data: { cotacoes: out } };
                    }
                }
            };
        }
    };
    // CDI mensal de demonstração (~0,9% ao mês) para a comparação Previdência × CDI, sem depender da rede
    const fetchReal = window.fetch.bind(window);
    window.fetch = (u, o) => {
        if (String(u).includes('bcdata.sgs.189/')) { const out = []; for (let m = 1; m <= 10; m++) out.push({ data: `01/${String(m).padStart(2, '0')}/2026`, valor: (0.2 + 0.15 * Math.cos(m)).toFixed(2) }); return Promise.resolve(new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } })); }
        if (String(u).includes('bcdata.sgs.433/')) { const out = []; for (let m = 1; m <= 10; m++) out.push({ data: `01/${String(m).padStart(2, '0')}/2026`, valor: (0.3 + 0.05 * Math.sin(m)).toFixed(2) }); return Promise.resolve(new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } })); }
        if (String(u).includes('bcdata.sgs.12/')) { const out = []; for (let t = Date.UTC(2026, 0, 2); t < Date.now() - 864e5; t += 864e5) { const d = new Date(t), w = d.getUTCDay(); if (w === 0 || w === 6) continue; const k = d.toISOString().slice(0, 10).split('-'); out.push({ data: `${k[2]}/${k[1]}/${k[0]}`, valor: '0.055131' }); } return Promise.resolve(new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } })); }
        if (String(u).includes('bcdata.sgs.4391')) { const out = []; let y = 2023, m = 11; for (let i = 0; i < 37; i++) { out.push({ data: `01/${String(m).padStart(2, '0')}/${y}`, valor: (0.85 + 0.1 * Math.sin(i / 5)).toFixed(2) }); if (++m > 12) { m = 1; y++; } if (y === 2026 && m === 11) break; } return Promise.resolve(new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } })); }
        return fetchReal(u, o);
    };
    // faixa fixa avisando que é demonstração
    document.addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.className = 'demo-faixa'; d.textContent = 'PRÉVIA · DADOS DE DEMONSTRAÇÃO (nada aqui é real)'; d.classList.add('demo-cel'); document.body.appendChild(d); const esp = document.querySelector('#statusbar .sb-esp'); if (esp) { const d2 = d.cloneNode(true); d2.className = 'demo-faixa demo-desk'; esp.appendChild(d2); } document.documentElement.classList.add('com-demo'); });
})();
