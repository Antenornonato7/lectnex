/* Lectnex PRO 3.0 · Market Intelligence (Market Overview) e Trading Desk — telas aprovadas pelo dono (29/11/2026).
   Reaproveita os dados que o terminal já tem: cotações com atraso pela função privada "cotacoes" (Yahoo Finance),
   histórico diário (mod-mercado), arquivos públicos do site (mapa da bolsa, calendário) e o diário privado (pro_trades).
   Regras: nenhuma cotação inventada; cada bloco mostra fonte, horário e atraso; modelos são experimentais e documentados;
   textos de leitura são montados por regras a partir dos números da tela (não é IA generativa nem recomendação). */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    // cores do Trading Desk: no visual claro, tons sóbrios (os neon foram feitos para o fundo preto)
    const COR_ESC = { pos: '#31D17C', neg: '#FF6B81', ouro: '#19D3C5', ouro2: '#FFB14A', roxo: '#A855F7', laranja: '#FFB14A', muted: '#95A9C6', faint: '#8196B1', line: '#19324D' };
    const COR_CLA = { pos: '#087A4C', neg: '#BE3451', ouro: '#087F79', ouro2: '#A65A0A', roxo: '#6938EF', laranja: '#A65A0A', muted: '#53657D', faint: '#5D6E84', line: '#DCE4EE' };
    const COR = {}; Object.keys(COR_ESC).forEach(k => Object.defineProperty(COR, k, { get: () => (document.documentElement.dataset.tema === 'claro' ? COR_CLA : COR_ESC)[k] }));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const soma = a => a.reduce((x, y) => x + y, 0);

    /* ---------------- ícones e bandeiras ---------------- */
    const ic = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
    const IC = {
        tendencia: ic('<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>'), camadas: ic('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>'),
        alvo: ic('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'), grade: ic('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
        elo: ic('<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'), cal: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
        brilho: ic('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'), barras: ic('<path d="M4 20V12M10 20V6M16 20v-9M22 20H2"/>'),
        expandir: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'),
        moeda: ic('<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), cifrao: ic('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
        queda: ic('<path d="m3 7 6 6 4-4 8 8"/><path d="M14 17h7v-7"/>'), balanca: ic('<path d="M12 3v18M5 21h14M6 8l-3 7a3 3 0 0 0 6 0zM18 8l-3 7a3 3 0 0 0 6 0zM6 8h12"/>'),
        setas: ic('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'), mais: ic('<path d="M12 5v14M5 12h14"/>')
    };
    const BAND = {
        br: '<svg class="band" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#009C3B" stroke="none"/><path d="M12 4.5 21 12l-9 7.5L3 12z" fill="#FFDF00" stroke="none"/><circle cx="12" cy="12" r="4.2" fill="#002776" stroke="none"/></svg>',
        us: '<svg class="band" viewBox="0 0 24 24"><clipPath id="cu"><circle cx="12" cy="12" r="11"/></clipPath><g clip-path="url(#cu)" stroke="none"><rect width="24" height="24" fill="#fff"/>' + [0, 2, 4, 6, 8, 10, 12].map(k => `<rect y="${1 + k * 3.4 / 2 * 1.0}" width="24" height="1.7" fill="#B22234"/>`).join('') + '<rect width="12" height="12" fill="#3C3B6E"/></g></svg>',
        btc: '<svg class="band" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#F7931A" stroke="none"/><text x="12" y="16.5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" stroke="none" font-family="Inter, sans-serif">₿</text></svg>'
    };

    /* ---------------- gráficos (SVG desenhado na largura real do bloco, com cruz de leitura ao tocar/passar) ---------------- */
    function sparkline(vals, cor) {
        const v = (vals || []).filter(x => x != null && isFinite(x)); if (v.length < 2) return '<div class="d-spark vazio-spark"></div>';
        const lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1, W = 200, H = 44, id = 'g' + Math.random().toString(36).slice(2, 8);
        const p = v.map((y, i) => [i / (v.length - 1) * W, H - 3 - (y - lo) / r * (H - 8)]);
        const d = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('');
        return `<svg class="d-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".35"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>
            <path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#${id})" stroke="none"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
    }
    function ticks(lo, hi, n) {
        const span = hi - lo || Math.abs(hi) || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(m => m >= raw) || raw;
        const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + st * 1e-6; v += st) out.push(+v.toFixed(10)); return out;
    }
    // cfg: { series: [{ nome, cor, v: [], larg }], x: [rótulos], fmt, fmtTip, h, zero, areaPrimeira, dd: [] }
    function grafico(el, cfg) {
        if (!el) return;
        // guarda a configuração: quando a largura da caixa muda (girar o celular, abrir o menu), o gráfico é redesenhado nela
        el._lxCfg = cfg;
        // o desenho tem a largura da caixa e segurava a coluna da grade aberta: sem isto, estreitar a janela ou abrir o menu fazia a página rolar para o
        // lado. Fica aqui, e não no CSS com :has(), porque o Safari às vezes não recalculava a regra depois de trocar de tela
        for (let x = el; x && x.parentElement && x.id !== 'main'; x = x.parentElement) if (x.parentElement.classList.contains('grid')) x.style.minWidth = '0';
        if (window.ResizeObserver && !el._lxObs) {
            el._lxObs = new ResizeObserver(() => { if (!el.isConnected) { el._lxObs.disconnect(); el._lxObs = null; return; } const w = Math.max(260, el.clientWidth); if (el._lxW && Math.abs(w - el._lxW) > 2 && el._lxCfg) grafico(el, el._lxCfg); });
            el._lxObs.observe(el);
        }
        el._lxW = Math.max(260, el.clientWidth);
        const W = Math.max(260, el.clientWidth), H = cfg.h || 240, L = cfg.esq || 52, R = 10, T = 10, B = 24, n = Math.max(...cfg.series.map(s => s.v.length), 2);
        const todos = cfg.series.flatMap(s => s.v).concat(cfg.dd || []).filter(v => v != null && isFinite(v)); if (!todos.length) { el.innerHTML = '<div class="empty">Sem dados para o período.</div>'; return; }
        let lo = Math.min(...todos), hi = Math.max(...todos); if (cfg.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
        const pad = (hi - lo || 1) * .08; lo -= pad; hi += pad;
        const X = i => L + i / (n - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
        const tk = ticks(lo, hi, cfg.nt || 6), fmt = cfg.fmt || (v => v.toFixed(2));
        let s = `<svg width="${W}" height="${H}" style="width:${W}px;height:${H}px" viewBox="0 0 ${W} ${H}" class="d-graf" role="img" aria-label="${cfg.rot || 'gráfico'}"><defs><linearGradient id="ga${el.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cfg.series[0].cor}" stop-opacity=".32"/><stop offset="1" stop-color="${cfg.series[0].cor}" stop-opacity="0"/></linearGradient>
            <linearGradient id="gd${el.id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${COR.neg}" stop-opacity=".15"/><stop offset="1" stop-color="${COR.neg}" stop-opacity=".55"/></linearGradient></defs>`;
        tk.forEach(v => { s += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${Math.abs(v) < 1e-9 && cfg.zero ? '#4B5563' : COR.line}" stroke-dasharray="${Math.abs(v) < 1e-9 && cfg.zero ? '4 4' : '0'}"/><text x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" class="d-eixo">${fmt(v)}</text>`; });
        const xs = cfg.x || [], passo = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((W - L) / 80))));
        xs.forEach((t, i) => { if (t && (i % passo === 0 || i === xs.length - 1) && !(i !== xs.length - 1 && xs.length - 1 - i < passo * (cfg.folgaX || .5))) s += `<text x="${X(i + n - xs.length).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle'}" class="d-eixo">${t}</text>`; });
        if (cfg.dd && cfg.dd.length > 1) { const z = Y(0), p = cfg.dd.map((v, i) => `${X(i + n - cfg.dd.length).toFixed(1)},${Y(v).toFixed(1)}`); s += `<path d="M${X(n - cfg.dd.length).toFixed(1)},${z.toFixed(1)}L${p.join('L')}L${X(n - 1).toFixed(1)},${z.toFixed(1)}Z" fill="url(#gd${el.id})" stroke="${COR.neg}" stroke-width="1" stroke-opacity=".8"/>`; }
        cfg.series.forEach((se, j) => {
            const pts = se.v.map((v, i) => v == null ? null : [X(i + n - se.v.length), Y(v)]).filter(Boolean); if (pts.length < 2) return;
            const d = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join('');
            if (j === 0 && cfg.areaPrimeira) s += `<path d="${d}L${pts[pts.length - 1][0].toFixed(1)},${Y(cfg.zero ? 0 : lo).toFixed(1)}L${pts[0][0].toFixed(1)},${Y(cfg.zero ? 0 : lo).toFixed(1)}Z" fill="url(#ga${el.id})" stroke="none"/>`;
            s += `<path d="${d}" fill="none" stroke="${se.cor}" stroke-width="${se.larg || 2}" ${se.tracejado ? 'stroke-dasharray="4 4"' : ''} stroke-linejoin="round"/>`;
            const u = pts[pts.length - 1]; if (!se.tracejado) s += `<circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="6" fill="${se.cor}" opacity=".25" stroke="none"/><circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="3.6" fill="${se.cor}" stroke="none"/>`;
            else s += `<circle cx="${u[0].toFixed(1)}" cy="${u[1].toFixed(1)}" r="3.2" fill="#fff" stroke="none"/>`;
        });
        s += `<line class="d-cruz" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="${COR.ouro2}" stroke-opacity=".6" stroke-dasharray="3 3" visibility="hidden"/></svg><div class="d-tip" hidden></div>`;
        el.innerHTML = s; el.classList.add('d-graf-w');
        const svg = el.querySelector('svg'), cruz = svg.querySelector('.d-cruz'), tip = el.querySelector('.d-tip'), fT = cfg.fmtTip || fmt;
        const mover = ev => {
            const r = svg.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left; if (px < L - 4) return sair();
            const i = clamp(Math.round((px - L) / (W - L - R) * (n - 1)), 0, n - 1);
            cruz.setAttribute('x1', X(i)); cruz.setAttribute('x2', X(i)); cruz.setAttribute('visibility', 'visible');
            const lab = (cfg.xTip || xs)[i - (n - (cfg.xTip || xs).length)] || '', lin = cfg.series.map(se => { const v = se.v[i - (n - se.v.length)]; return v == null ? '' : `<div><i style="background:${se.cor}"></i>${se.nome}<b>${fT(v)}</b></div>`; }).join('')
                + (cfg.dd ? (() => { const v = cfg.dd[i - (n - cfg.dd.length)]; return v == null ? '' : `<div><i style="background:${COR.neg}"></i>Drawdown<b>${fT(v)}</b></div>`; })() : '');
            tip.innerHTML = `<span>${lab}</span>${lin}`; tip.hidden = false;
            const tw = tip.offsetWidth; tip.style.left = clamp(X(i) + 12, 0, W - tw - 4) + 'px'; tip.style.top = T + 'px';
        };
        const sair = () => { cruz.setAttribute('visibility', 'hidden'); tip.hidden = true; };
        // No dedo, a leitura fica na tela por 3 s depois de soltar (com o dedo em cima não dá para ler); no mouse, some ao sair do gráfico.
        let some = 0; const aoMover = ev => { clearTimeout(some); mover(ev); };
        svg.addEventListener('pointermove', aoMover); svg.addEventListener('pointerdown', aoMover);
        svg.addEventListener('pointerleave', ev => { if (ev.pointerType !== 'touch') sair(); });
        svg.addEventListener('touchmove', aoMover, { passive: true }); svg.addEventListener('touchend', () => { clearTimeout(some); some = setTimeout(sair, 3000); });
    }
    window.LXPRO_GRAFICO = grafico;   // usado também pelo Painel do Brasil (mod-painel.js), pela Evolução patrimonial e pela Performance
    // Para telas montadas como texto (HTML): devolve a caixa do gráfico e desenha assim que ela entra na página.
    // cfg pode ser uma função, chamada na hora de desenhar (para ler as cores do tema em vigor).
    let seqGraf = 0;
    window.LXPRO_GRAFICO_HTML = function (cfg, altura) {
        const id = 'lxg' + (++seqGraf); let tent = 0;
        const tentar = () => { const el = document.getElementById(id); if (el) return grafico(el, typeof cfg === 'function' ? cfg() : cfg); if (++tent < 40) setTimeout(tentar, 50); };
        setTimeout(tentar, 0);
        return `<div id="${id}" class="d-graf-box lx-graf" style="min-height:${altura || 240}px"></div>`;
    };
    window.LXPRO_COR = COR;
    // arco do score (0–100), como no velocímetro das telas aprovadas
    function gauge(v, rot) {
        const R = 70, cx = 90, cy = 88, ang = a => [cx + R * Math.cos(Math.PI * (1 - a)), cy - R * Math.sin(Math.PI * (1 - a))], arco = (a0, a1) => { const p0 = ang(a0), p1 = ang(a1); return `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)}A${R} ${R} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`; };
        const f = v == null ? 0 : clamp(v / 100, 0, 1), id = 'gg' + Math.random().toString(36).slice(2, 7);
        return `<svg class="d-gauge" viewBox="0 0 180 104" role="img" aria-label="${rot}: ${v == null ? 'sem dados' : Math.round(v) + ' de 100'}"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#00C853"/><stop offset=".55" stop-color="#00E676"/><stop offset=".8" stop-color="#C6F432"/><stop offset="1" stop-color="#F5CE68"/></linearGradient></defs>
            <path d="${arco(0, 1)}" stroke="#2A3440" style="stroke:var(--pro-gauge-trilho,#2A3440)" stroke-width="15" fill="none" stroke-linecap="round"/>
            ${f > 0.005 ? `<path d="${arco(0, f)}" stroke="url(#${id})" stroke-width="15" fill="none" stroke-linecap="round" class="d-gauge-arco" style="stroke:var(--pro-gauge-cor,url(#${id}))"/>` : ''}
            <text x="${cx}" y="${cy - 4}" text-anchor="middle" class="d-gauge-v" stroke="none">${v == null ? '—' : Math.round(v)}<tspan class="d-gauge-d" dx="2">/100</tspan></text></svg>`;
    }
    // treemap "squarified" (Bruls et al.): itens {peso} → retângulos que preenchem w×h
    function treemap(itens, x, y, w, h) {
        const tot = soma(itens.map(i => i.peso)) || 1, area = itens.map(i => i.peso / tot * w * h), out = [];
        let fila = [], rest = itens.map((it, k) => ({ it, a: area[k] }));
        const pior = (f, lado) => { const s = soma(f.map(q => q.a)), mx = Math.max(...f.map(q => q.a)), mn = Math.min(...f.map(q => q.a)); return Math.max(lado * lado * mx / (s * s), s * s / (lado * lado * mn)); };
        const assentar = () => { const s = soma(fila.map(q => q.a)); if (w >= h) { const lw = s / h; let yy = y; fila.forEach(q => { const hh = q.a / lw; out.push(Object.assign({ x, y: yy, w: lw, h: hh }, q.it)); yy += hh; }); x += lw; w -= lw; } else { const lh = s / w; let xx = x; fila.forEach(q => { const ww = q.a / lh; out.push(Object.assign({ x: xx, y, w: ww, h: lh }, q.it)); xx += ww; }); y += lh; h -= lh; } fila = []; };
        while (rest.length) { const lado = Math.min(w, h), q = rest[0]; if (!fila.length || pior(fila.concat(q), lado) <= pior(fila, lado)) { fila.push(q); rest.shift(); } else assentar(); }
        if (fila.length) assentar(); return out;
    }

    /* ---------------- formatação ---------------- */
    const pctS = (ctx, v, d = 2) => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + ctx.num(Math.abs(v), d) + '%';
    const sinal = (ctx, v, d = 2) => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + ctx.num(Math.abs(v), d);
    const brlS = (ctx, v) => v == null || !isFinite(v) ? '—' : (v < 0 ? '−' : '') + 'R$ ' + ctx.num(Math.abs(v), 2);
    const hBRT = (ctx, ms) => ms ? new Date(ms).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT)) : '—';
    const hojeBRT = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    const titulo = (ico, t, sub, extra) => `<div class="d-tit">${ico}<div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${extra || ''}</div>`;
    const como = t => `<details class="como d-como"><summary>Como é calculado</summary><p class="small muted">${t}</p></details>`;

    /* =====================================================================================
       MARKET INTELLIGENCE · Market Overview
       ===================================================================================== */
    const CARDS = [['^BVSP', 'Ibovespa', 'br', 2, ''], ['EWZ', 'EWZ', 'us', 2, ''], ['^GSPC', 'S&P 500', 'us', 2, ''], ['BRL=X', 'USD/BRL', 'br', 4, ''], ['^VIX', 'VIX', 'us', 2, ''], ['BTC-USD', 'Bitcoin', 'btc', 2, 'US$ ']];
    const MONITOR = [['^BVSP', 'Ibovespa', COR.pos], ['EWZ', 'EWZ', COR.roxo], ['^GSPC', 'S&P 500', COR.ouro2], ['BRL=X', 'USD/BRL', COR.laranja]];
    const REGIME_TXT = {
        'Risk-on': ['RISK ON', COR.pos, 'Apetite ao risco predominante: VIX baixo ou em queda, dólar global e real sem estresse e Ibovespa sem tendência contrária. Ambiente historicamente mais favorável a ativos de risco.'],
        'Risk-off': ['RISK OFF', COR.neg, 'Aversão a risco: VIX alto ou subindo, dólar global e/ou dólar contra o real fortes. Ambiente historicamente pior para bolsa e emergentes.'],
        'Volatilidade alta': ['VOLÁTIL', COR.laranja, 'A volatilidade de 20 pregões do Ibovespa está entre as 15% maiores do último ano: movimentos amplos para os dois lados, stops e alvos pedem mais espaço.'],
        'Tendência de alta': ['TENDÊNCIA DE ALTA', COR.pos, 'Ibovespa acima da média de 50 dias e ela acima da de 200, sem sinal forte de risco no exterior.'],
        'Tendência de baixa': ['TENDÊNCIA DE BAIXA', COR.neg, 'Ibovespa abaixo da média de 50 dias e ela abaixo da de 200, sem sinal forte de alívio no exterior.'],
        'Lateral': ['LATERAL', COR.ouro2, 'Médias de 50 e 200 dias sem alinhamento e placar de risco neutro: mercado sem direção clara no diário.'],
        'Inconclusivo': ['INCONCLUSIVO', COR.roxo, 'Risco no exterior e tendência do Ibovespa apontam para lados opostos; o modelo prefere não forçar uma leitura.']
    };
    const ultimo = S => { const k = Object.keys(S || {}).sort(); return k.length ? S[k[k.length - 1]] : null; };
    const varN = (S, n) => { const k = Object.keys(S || {}).sort(); return k.length > n ? (S[k[k.length - 1]] / S[k[k.length - 1 - n]] - 1) * 100 : null; };
    // Lectnex Market Score (experimental): quatro componentes de 0 a 100, média simples
    function marketScore(H) {
        const M = window.LXPRO_MERCADO, Ib = H['^BVSP'] || {}, d = Object.keys(Ib).sort(), v = d.map(k => Ib[k]);
        const mm = w => v.length >= w ? soma(v.slice(-w)) / w : null, p = v[v.length - 1];
        const fluxo = [varN(H['^GSPC'], 20), varN(H.EWZ, 20)].filter(x => x != null), vix = ultimo(H['^VIX']), dxy = varN(H['DX-Y.NYB'], 20), brl = varN(H['BRL=X'], 20), brent = varN(H['BZ=F'], 20);
        const comp = [
            ['Fluxo global', fluxo.length ? clamp(50 + 8 * soma(fluxo) / fluxo.length, 0, 100) : null, 'S&P 500 e EWZ em 20 pregões'],
            ['Técnico', v.length >= 200 ? clamp(20 + (p > mm(50) ? 30 : 0) + (mm(50) > mm(200) ? 30 : 0) + clamp(varN(Ib, 20) * 4, -20, 20), 0, 100) : null, 'Ibovespa × médias de 50 e 200 dias e momento de 20 pregões'],
            ['Macro', vix != null ? clamp(50 + (18 - vix) * 3 - (dxy || 0) * 5 - (brl || 0) * 3, 0, 100) : null, 'VIX, DXY e dólar × real'],
            ['Commodities', brent != null ? clamp(50 + brent * 2.5, 0, 100) : null, 'Brent em 20 pregões (minério de ferro sem fonte aberta diária)']
        ];
        const ok = comp.filter(c => c[1] != null), total = ok.length >= 3 ? soma(ok.map(c => c[1])) / ok.length : null;
        const rot = total == null ? 'Dados insuficientes' : total >= 65 ? 'Apetite a risco elevado' : total >= 50 ? 'Apetite a risco moderado' : total >= 35 ? 'Cautela' : 'Aversão a risco';
        return { total, rot, comp, M };
    }
    async function intraday(ctx, sims) {
        const c = ctx.cache.intra; if (c && Date.now() - c.lido < 100e3) return c.d;
        let d = {};
        try { const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: sims, intraday: true } }); if (data && data.intraday) d = data.intraday; } catch (_) { }
        // reserva: o arquivo público do dia (Ibovespa e dólar, minuto a minuto) que o site já coleta
        const dia = ctx.PUB.dia;
        if (!d['^BVSP'] && dia && dia.ibov && dia.ibov.pontos && dia.ibov.pontos.length > 3) d['^BVSP'] = { pts: dia.ibov.pontos, prev: dia.ibov.anterior, fonte: 'site (Yahoo)' };
        if (!d['BRL=X'] && dia && dia.dolar && dia.dolar.pontos && dia.dolar.pontos.length > 3) d['BRL=X'] = { pts: dia.dolar.pontos, prev: dia.dolar.anterior, fonte: 'site (Yahoo)' };
        ctx.cache.intra = { lido: Date.now(), d }; return d;
    }
    const horaPt = (p, ctx) => { const t = p[0]; if (typeof t === 'number') return new Date(t > 1e12 ? t : t * 1000).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, ctx.BRT)); return String(t).slice(11, 16) || String(t); };

    MODS.push({
        id: 'market',
        async html(ctx) {
            const M = window.LXPRO_MERCADO;
            const [H, Q, I] = await Promise.all([M.diario(ctx).catch(() => ({})), M.cotas(ctx, CARDS.map(c => c[0])).catch(() => ({})), intraday(ctx, CARDS.map(c => c[0]))]);
            ctx.cache.mkt = { H, Q, I };
            const agora = Date.now();
            const cards = CARDS.map(([s, nome, band, dec, pre], k) => {
                const q = Q[s], v = q && q.var, prev = q && q.preco && v != null ? q.preco / (1 + v / 100) : null, abs = prev != null ? q.preco - prev : null;
                const intra = I[s] && I[s].pts && I[s].pts.length > 3 ? I[s].pts.map(p => p[1]) : null, serie = intra || Object.keys(H[s] || {}).sort().slice(-30).map(x => H[s][x]);
                const velho = q && q.quando && agora - q.quando > 40 * 6e4, cor = v == null ? COR.muted : v >= 0 ? COR.pos : COR.neg;
                return `<div class="d-card o-ativos" style="--k:${k}"><div class="d-card-h">${BAND[band]}<b>${nome}</b>${velho ? '<span class="d-chip">fech.</span>' : ''}</div>
                    <div class="d-card-v">${q ? pre + ctx.num(q.preco, dec) : '—'}</div>
                    <div class="d-card-s" style="color:${cor}">${pctS(ctx, v)} <span>(${abs == null ? '—' : sinal(ctx, abs, dec === 4 ? 4 : 2)})</span></div>
                    ${sparkline(serie, cor)}<div class="d-card-f" title="${intra ? 'Intradiário' : 'Últimos 30 fechamentos'} · Yahoo Finance, atraso de ~15 min">${q ? hBRT(ctx, q.quando) : 'sem cotação'} · ${intra ? 'intradiário' : '30 dias'} · Yahoo ~15 min</div></div>`;
            }).join('');
            // regime e score
            const MR = M.modeloRegime(H), hoje = MR && MR.calc(MR.v.length - 1), rot = MR ? MR.rotulo(hoje) : null, RT = REGIME_TXT[rot] || ['SEM DADOS', COR.muted, 'Histórico diário indisponível agora (precisa de 210 pregões do Ibovespa).'];
            const SC = marketScore(H);
            const dot = v => v == null ? COR.faint : v >= 60 ? COR.pos : v >= 40 ? COR.ouro2 : COR.neg;
            // agenda
            const ev = (ctx.PUB.cal && ctx.PUB.cal.eventos) || [], hj = hojeBRT(), datasEv = [...new Set(ev.map(e => e.data))].sort(), diaAg = datasEv.find(d => d >= hj) || hj;
            const evD = ev.filter(e => e.data === diaAg).sort((a, b) => String(a.hora || '99').localeCompare(String(b.hora || '99')));
            const impacto = n => `<span class="d-imp">${[1, 2, 3].map(i => `<i style="background:${i <= n ? (n >= 3 ? COR.neg : n === 2 ? COR.ouro2 : COR.pos) : '#2A3440'}"></i>`).join('')}</span>`;
            const PAIS = { BR: 'BR', US: 'EUA', CN: 'China', EU: 'Europa', JP: 'Japão', UK: 'Reino Unido' };
            const agenda = evD.length ? `<table class="d-tab"><thead><tr><th>Horário</th><th>Evento</th><th>Impacto</th><th class="r">Consenso</th><th class="r">Anterior</th></tr></thead><tbody>
                ${evD.slice(0, 7).map(e => `<tr><td class="num">${ctx.esc(e.hora || '—')}</td><td>${ctx.esc(e.evento.split(' — ')[0])} <span class="muted">(${PAIS[e.pais] || ctx.esc(e.pais || '')})</span></td><td>${impacto(e.importancia || 1)}</td><td class="r num">${ctx.esc(e.consenso || '—')}</td><td class="r num">${ctx.esc(e.anterior || '—')}</td></tr>`).join('')}</tbody></table>`
                : '<div class="empty">Sem eventos no calendário para os próximos dias.</div>';
            // leitura por regras
            const q = s => (Q[s] || {}).var, fortes = evD.filter(e => (e.importancia || 1) >= 3);
            const f = [];
            if (q('EWZ') != null) f.push(`O <b>EWZ</b> ${q('EWZ') >= 0 ? 'sobe' : 'cai'} <b>${pctS(ctx, q('EWZ'))}</b> em Nova York`);
            if (q('BRL=X') != null) f.push(`o <b>dólar</b> ${q('BRL=X') >= 0 ? 'sobe' : 'recua'} para <b>R$ ${ctx.num((Q['BRL=X'] || {}).preco, 4)}</b> (${pctS(ctx, q('BRL=X'))})`);
            if (q('^GSPC') != null) f.push(`o <b>S&amp;P 500</b> marca ${pctS(ctx, q('^GSPC'))} e o <b>VIX</b> ${pctS(ctx, q('^VIX'))}`);
            const leitura = f.length ? `${f.join(', ')}. O modelo de regime lê <b>${ctx.esc(rot || 'sem dados')}</b> e o Market Score está em <b>${SC.total == null ? '—' : Math.round(SC.total)}/100</b> (${SC.rot.toLowerCase()}).${fortes.length ? ` A agenda de ${ctx.dBR(diaAg)} tem <b>${fortes.length} evento${fortes.length > 1 ? 's' : ''} de alto impacto</b> (${fortes.slice(0, 2).map(e => ctx.esc(e.evento.split(' — ')[0])).join(', ')}): spread e volatilidade costumam subir nesses horários.` : ''}` : 'Cotações indisponíveis agora: a leitura volta quando a fonte responder.';
            const impl = [];
            if (SC.total != null) impl.push(SC.total >= 60 ? 'Contexto externo mais favorável a ativos de risco (não é sinal de entrada)' : SC.total < 40 ? 'Contexto externo de aversão a risco: atenção redobrada ao tamanho da posição' : 'Contexto misto: o exterior não define direção sozinho');
            if (q('BRL=X') != null) impl.push(q('BRL=X') < 0 ? 'Dólar em queda costuma aliviar ativos locais' : 'Dólar em alta costuma pesar sobre a bolsa');
            if (q('^VIX') != null) impl.push(q('^VIX') > 5 ? 'VIX subindo forte: volatilidade pode chegar ao Brasil' : q('^VIX') < -5 ? 'VIX em queda: menor aversão a risco lá fora' : 'VIX estável');
            if (fortes.length) impl.push(`Atenção à agenda: ${fortes.slice(0, 2).map(e => `${ctx.esc(e.hora || '')} ${ctx.esc(e.evento.split(' — ')[0])}`).join(' · ')}`);
            // correlação 30 dias
            const CS = [['^BVSP', 'WIN*'], ['BRL=X', 'WDO*'], ['EWZ', 'EWZ'], ['^GSPC', 'SPX'], ['^VIX', 'VIX'], ['DX-Y.NYB', 'DXY'], ['BZ=F', 'Petr.'], ['GC=F', 'Ouro']].filter(c => Object.keys(H[c[0]] || {}).length > 35);
            const corM = CS.map(([a]) => CS.map(([b]) => { if (a === b) return 1; const p = M.pares(H, a, b); return M.corr(p.ra.slice(-30), p.rb.slice(-30)); }));
            const corCel = v => { if (v == null) return 'transparent'; const a = Math.min(1, Math.abs(v)); return v >= 0 ? `rgba(36,95,197,${(.10 + a * .55).toFixed(2)})` : `rgba(166,90,10,${(.10 + a * .55).toFixed(2)})`; }; // escala divergente azul × âmbar: correlação não é lucro nem prejuízo
            const matriz = CS.length > 2 ? `<div class="d-mat-w"><table class="d-mat"><thead><tr><th></th>${CS.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${CS.map((c, i) => `<tr><th>${c[1]}</th>${corM[i].map((v, j) => `<td style="background:${i === j ? 'rgba(0,200,100,.7)' : corCel(v)}">${v == null ? '' : ctx.num(v, 2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="empty">Histórico indisponível.</div>';
            const per = ctx.cache.mktPer || 'intraday';
            return `<div class="d-grid d-mi">
                ${cards}
                <section class="panel d-monitor o-monitor">${titulo(IC.tendencia, 'Monitor Intermercados', 'Variação (base 100) · Ibovespa, EWZ, S&amp;P 500 e USD/BRL', `<div class="seg d-per">${[['intraday', 'Intraday'], ['5d', '5D'], ['1m', '1M'], ['3m', '3M'], ['ytd', 'YTD']].map(([k, t]) => `<button type="button" data-mper="${k}" class="${per === k ? 'on' : ''}">${t}</button>`).join('')}</div>`)}
                    <div class="d-mon-corpo"><div id="d-mon" class="d-graf-box"></div><div id="d-mon-leg" class="d-leg"></div></div><p id="d-mon-nota" class="d-nota"></p></section>
                <section class="panel d-regime o-regime">${titulo(IC.camadas, 'Regime de Mercado', MR ? `modelo experimental · ${ctx.dBR(hoje.k)}` : '')}
                    <div class="d-selo" style="--c:${RT[1]}">${RT[0]}</div><p class="d-txt">${RT[2]}</p>
                    ${como('Volatilidade de 20 pregões no percentil 85 do ano → volátil. Placar de risco com VIX (nível e variação de 20 pregões), DXY e dólar × real; ≤ −2 risk-off, ≥ +2 risk-on (inconclusivo se a tendência do Ibovespa disser o contrário). Senão vale a tendência pelas médias de 50 e 200 dias. Fechamentos diários do Yahoo Finance. Sem teste fora da amostra; não é sinal de operação. Detalhes na aba Regime de mercado.')}</section>
                <section class="panel d-score o-score">${titulo(IC.alvo, 'Lectnex Market Score', '', `<a class="d-i" href="#/regimes" title="Ver componentes do regime">${IC.info}</a>`)}
                    <div class="d-score-c">${gauge(SC.total, 'Market Score')}<div class="d-comp"><b>${SC.rot}</b>${SC.comp.map(c => `<div title="${ctx.esc(c[2])}"><i style="background:${dot(c[1])}"></i>${c[0]}<span>${c[1] == null ? '—' : Math.round(c[1])}</span></div>`).join('')}</div></div>
                    ${como('Média simples de quatro notas de 0 a 100. Fluxo global: 50 + 8 × variação média de S&amp;P 500 e EWZ em 20 pregões. Técnico: 20 + 30 (Ibovespa acima da MM50) + 30 (MM50 acima da MM200) + momento de 20 pregões (±20). Macro: 50 + 3 × (18 − VIX) − 5 × DXY 20 pregões − 3 × dólar/real 20 pregões. Commodities: 50 + 2,5 × Brent 20 pregões. Modelo experimental do Lectnex, sem validação estatística; mede contexto, não prevê direção.')}</section>
                <section class="panel d-heat o-heat">${titulo(IC.grade, 'Heatmap Brasil', 'Variação diária por setor · maiores empresas da B3')}<div id="d-heat" class="d-heat-box"></div><p class="d-nota" id="d-heat-nota"></p></section>
                <section class="panel d-corr o-corr"><details class="d-exp" ${innerWidth > 860 ? 'open' : ''}><summary>${titulo(IC.elo, 'Correlação', 'Matriz de correlação (30 pregões)')}</summary>${matriz}<div class="corr-leg" aria-label="Legenda da escala de correlação"><span>−1 · Inversa</span><i class="corr-barra" aria-hidden="true"></i><span>0 · Sem correlação linear</span><span>+1 · Direta</span></div>
                    <p class="d-nota">Retornos diários; *WIN e WDO pelas referências Ibovespa e dólar (a fonte aberta não tem os futuros). Correlação não é causalidade e muda com o tempo.</p></details></section>
                <section class="panel d-agenda o-agenda">${titulo(IC.cal, 'Agenda Macro', `Principais eventos · ${ctx.dBR(diaAg)}${diaAg !== hj ? ' (próximo dia com agenda)' : ''}`)}${agenda}<p class="d-nota">Calendário do Lectnex (fontes oficiais); horários de Brasília.</p></section>
                <section class="panel d-leitura o-leitura"><div class="d-leit-a">${titulo(IC.brilho, 'Lectnex AI — Leitura de Mercado', '')}<p class="d-leit-txt">${leitura}</p></div>
                    <div class="d-leit-b"><h3>${IC.barras}Principais implicações</h3><ul>${impl.map(x => `<li>${x}</li>`).join('')}</ul></div>
                    <p class="d-nota d-leit-n">Texto montado por regras fixas a partir dos números desta tela (não é IA generativa). Não é recomendação de investimento.</p></section>
            </div>`;
        },
        ligar(ctx) {
            const { H, I } = ctx.cache.mkt || {}; if (!H) return;
            document.querySelectorAll('[data-mper]').forEach(b => b.onclick = () => { ctx.cache.mktPer = b.dataset.mper; document.querySelectorAll('[data-mper]').forEach(x => x.classList.toggle('on', x === b)); monitor(); });
            function monitor() {
                let per = ctx.cache.mktPer || 'intraday', x = [], series = [], nota = '';
                if (per === 'intraday') {
                    const base = I['^BVSP'] || I.EWZ;
                    if (!MONITOR.some(([s]) => I[s] && I[s].pts && I[s].pts.length > 3)) { per = '5d'; nota = 'Intradiário indisponível agora (fora do pregão ou sem resposta da fonte): mostrando 5 dias. '; }
                    else {
                        // alinha pelo horário (minuto) da série com mais pontos
                        const ref = MONITOR.map(([s]) => I[s]).filter(Boolean).sort((a, b) => b.pts.length - a.pts.length)[0];
                        x = ref.pts.map(p => horaPt(p, ctx));
                        series = MONITOR.map(([s, nome, cor]) => { const d = I[s]; if (!d || !d.pts || d.pts.length < 3) return null; const prev = d.prev || d.pts[0][1], mapa = new Map(d.pts.map(p => [horaPt(p, ctx), p[1]])); let ult = null; return { nome, cor, v: x.map(h => { if (mapa.has(h)) ult = mapa.get(h); return ult == null ? null : (ult / prev - 1) * 100; }) }; }).filter(Boolean);
                        nota = 'Intradiário de 5 em 5 min, contra o fechamento anterior de cada ativo. Horários de Brasília. ';
                        void base;
                    }
                }
                if (per !== 'intraday') {
                    const n = { '5d': 5, '1m': 21, '3m': 63 }[per], ano = String(new Date().getFullYear());
                    const ds = Object.keys(H['^BVSP'] || {}).sort(); const ini = per === 'ytd' ? Math.max(0, ds.findIndex(d => d >= ano + '-01-01') - 1) : Math.max(0, ds.length - 1 - n);
                    const datas = ds.slice(ini); x = datas.map(d => d.slice(8, 10) + '/' + d.slice(5, 7));
                    series = MONITOR.map(([s, nome, cor]) => { const S = H[s] || {}; let ult = null, b = null; const v = datas.map(d => { if (S[d] != null) ult = S[d]; if (b == null && ult != null) b = ult; return ult == null ? null : (ult / b - 1) * 100; }); return { nome, cor, v }; }).filter(s => s.v.some(v => v != null));
                    nota += 'Fechamentos diários no calendário da B3 (ativos de NY usam o último fechamento disponível em cada data). ';
                }
                const el = ctx.$('d-mon'); if (!el) return;
                grafico(el, { series, x, zero: true, h: innerWidth > 860 ? 250 : 210, fmt: v => (v > 0 ? '+' : v < 0 ? '−' : '') + ctx.num(Math.abs(v), 2) + '%', rot: 'Monitor intermercados' });
                ctx.$('d-mon-leg').innerHTML = series.map(s => { const u = [...s.v].reverse().find(v => v != null); return `<div><i style="background:${s.cor}"></i><span>${s.nome}</span><b style="color:${u >= 0 ? COR.pos : COR.neg}">${pctS(ctx, u)}</b></div>`; }).join('');
                ctx.$('d-mon-nota').textContent = nota + 'Fonte: Yahoo Finance (atraso de ~15 min). O WIN não tem fonte aberta: o Ibovespa é a referência.';
            }
            function heat() {
                const box = ctx.$('d-heat'); if (!box) return; const c = ctx.PUB.cot, Mp = (c && c.mapa) || [];
                if (!Mp.length) { box.innerHTML = '<div class="empty">Mapa indisponível agora.</div>'; return; }
                const set = {}; Mp.forEach(m => (set[m.setor || 'Outros'] = set[m.setor || 'Outros'] || []).push(m));
                let sets = Object.entries(set).map(([nome, L]) => ({ nome, L: L.sort((a, b) => b.mcap - a.mcap), peso: soma(L.map(x => x.mcap || 0)) })).sort((a, b) => b.peso - a.peso);
                const top = sets.slice(0, 6); if (sets.length > 6) top.push({ nome: 'Outros', L: sets.slice(6).flatMap(s => s.L).sort((a, b) => b.mcap - a.mcap), peso: soma(sets.slice(6).map(s => s.peso)) });
                const W = box.clientWidth, Hh = innerWidth > 860 ? 196 : 300, corV = v => { const a = Math.min(1, Math.abs(v) / 2.5); return v >= 0 ? `rgb(${Math.round(20 - a * 10)},${Math.round(70 + a * 90)},${Math.round(40 + a * 20)})` : `rgb(${Math.round(80 + a * 100)},${Math.round(30 - a * 10)},${Math.round(35 - a * 5)})`; };
                const R = treemap(top, 0, 0, W, Hh);
                box.style.height = Hh + 'px';
                box.innerHTML = R.map(sr => {
                    const vm = soma(sr.L.map(x => x.var_pct * x.mcap)) / (sr.peso || 1), cab = 20;
                    const TT = sr.h > cab + 16 && sr.w > 24 ? treemap(sr.L.slice(0, 8).map(it => ({ peso: it.mcap, it })), 0, 0, sr.w, sr.h - cab) : [];
                    return `<div class="d-hs" style="left:${sr.x.toFixed(1)}px;top:${sr.y.toFixed(1)}px;width:${sr.w.toFixed(1)}px;height:${sr.h.toFixed(1)}px"><div class="d-hs-h"><b>${ctx.esc(sr.nome)}</b><span style="color:${vm >= 0 ? COR.pos : COR.neg}">${pctS(ctx, vm)}</span></div>${TT.map(celula).join('')}</div>`;
                }).join('');
                function celula(t) { const it = t.it, g = t.w > 46 && t.h > 28, gg = t.w > 90 && t.h > 52; return `<div class="d-ht" title="${ctx.esc(it.ticker)} ${pctS(ctx, it.var_pct)} · R$ ${ctx.num(it.preco, 2)}" style="left:${(t.x + 1).toFixed(1)}px;top:${(t.y + 21).toFixed(1)}px;width:${Math.max(0, t.w - 2).toFixed(1)}px;height:${Math.max(0, t.h - 2).toFixed(1)}px;background:${corV(it.var_pct)}">${g ? `<b style="font-size:${gg ? 15 : 11}px">${ctx.esc(it.ticker)}</b><span style="font-size:${gg ? 13.5 : 10.5}px">${pctS(ctx, it.var_pct)}</span>` : ''}</div>`; }
                ctx.$('d-heat-nota').textContent = `Tamanho pelo valor de mercado, cor pela variação do dia (até ±2,5%). ${Mp.length} maiores empresas · Yahoo Finance, cotação de ${String(c.cotado_em || c.mapa_em || c.atualizado_em || '').replace('T', ' ').slice(0, 16)}.`;
            }
            const desenhar = () => { monitor(); heat(); };
            desenhar();
            clearTimeout(ctx.cache.mktRz); window.removeEventListener('resize', ctx.cache.mktOnRz || (() => { }));
            ctx.cache.mktOnRz = () => { clearTimeout(ctx.cache.mktRz); ctx.cache.mktRz = setTimeout(() => { if (ctx.$('d-mon')) desenhar(); }, 200); };
            window.addEventListener('resize', ctx.cache.mktOnRz);
        }
    });

    /* =====================================================================================
       TRADING DESK · Visão operacional
       ===================================================================================== */
    const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
    const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    function porDia(L) { const m = new Map(); L.forEach(t => m.set(t.data, (m.get(t.data) || 0) + t.liq)); return m; }
    function curvaDe(L) { let eq = 0, pico = 0; return L.map(t => { eq += t.liq; pico = Math.max(pico, eq); return { eq, dd: eq - pico, t }; }); }
    function scoreTrading(L, R) {
        const U = L.slice(-30); if (U.length < 5) return null;
        const pct = (a, b) => b ? a / b * 100 : null;
        const comReg = U.filter(t => t.regras_ok != null), disc = pct(comReg.filter(t => t.regras_ok).length, comReg.length);
        const lim = R.capital && R.pct ? R.capital * R.pct / 100 : null, risco = pct(U.filter(t => t.riscoRS != null && (lim == null || t.riscoRS <= lim * 1.05)).length, U.length);
        const perdas = U.filter(t => t.liq < 0 && t.riscoRS != null), exec = perdas.length ? pct(perdas.filter(t => -t.liq <= t.riscoRS * 1.1).length, perdas.length) : pct(U.filter(t => t.liq >= 0).length, U.length);
        const dias = [...porDia(U).values()], cons = pct(dias.filter(v => v > 0).length, dias.length);
        const comp = [['Disciplina', disc, 'operações marcadas como dentro das regras'], ['Gestão de Risco', risco, lim ? 'com stop e risco até o limite por operação' : 'com stop definido'], ['Execução', exec, 'perdas que respeitaram o stop planejado'], ['Consistência', cons, 'dias positivos']];
        const ok = comp.filter(c => c[1] != null); return { total: ok.length ? soma(ok.map(c => c[1])) / ok.length : null, comp, n: U.length };
    }
    MODS.push({
        id: 'desk',
        async html(ctx) {
            // mesmo filtro de conta do Diário: corretora e mesa proprietária/simulador não se misturam no resultado, no limite e no score
            const T = window.LXPRO_TRADER, TT = await T.trades(ctx), L = T.visiveis(ctx, TT), R = T.risco(ctx), hj = hojeBRT(), mes = hj.slice(0, 7);
            ctx.cache.desk = { L, R };
            const cap = R.capital && R.capital > 0 ? R.capital : null, pctCap = v => cap ? pctS(ctx, v / cap * 100) : '';
            const D = L.filter(t => t.data === hj), Mm = L.filter(t => t.data.startsWith(mes)), base = Mm.length ? Mm : L, mt = T.metricas(base), mtM = T.metricas(Mm), mtD = T.metricas(D);
            const dias = porDia(L), diasK = [...dias.keys()].sort();
            // séries das mini curvas
            const cumul = a => { let s = 0; return a.map(v => s += v); };
            const spDia = D.length > 1 ? cumul(D.map(t => t.liq)) : cumul(diasK.slice(-10).map(k => dias.get(k)));
            const spMes = cumul(diasK.filter(k => k.startsWith(mes)).map(k => dias.get(k)));
            const rol = f => base.map((_, i) => f(base.slice(0, i + 1)));
            const spAc = rol(a => a.filter(t => t.liq > 0).length / a.length * 100), spPf = rol(a => { const g = soma(a.filter(t => t.liq > 0).map(t => t.liq)), p = -soma(a.filter(t => t.liq < 0).map(t => t.liq)); return p ? g / p : null; });
            const cv = curvaDe(L), spDd = cv.slice(-40).map(p => p.dd), spRr = rol(a => { const g = a.filter(t => t.liq > 0), p = a.filter(t => t.liq < 0); return g.length && p.length ? (soma(g.map(t => t.liq)) / g.length) / (-soma(p.map(t => t.liq)) / p.length) : null; });
            const ddMax = Math.min(0, ...cv.map(p => p.dd));
            const k = (cls, ico, lbl, v, sub, serie, cor, ord) => `<div class="d-card d-kpi ${cls}" style="--o:${ord}"><div class="d-card-h">${ico}<b>${lbl}</b></div><div class="d-card-v" style="color:${cor}">${v}</div><div class="d-card-s" style="color:${cor === (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF') ? COR.muted : cor}">${sub}</div>${sparkline(serie, cor)}</div>`;
            const corV = v => v == null ? (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF') : v > 0 ? COR.pos : v < 0 ? COR.neg : (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF');
            const kpiDia = k('o-k-dia', IC.barras, 'Resultado do Dia', `<span class="pv">${brlS(ctx, mtD.liq)}</span>`, D.length ? `${pctCap(mtD.liq) || D.length + ' operaç' + (D.length > 1 ? 'ões' : 'ão')}` : 'sem operações hoje', spDia, corV(mtD.liq))
                ; void kpiDia; const kpis = k('o-k-mes', IC.cifrao, 'Resultado do Mês', `<span class="pv">${brlS(ctx, mtM.liq)}</span>`, Mm.length ? (pctCap(mtM.liq) || `${Mm.length} operações`) : 'sem operações no mês', spMes, corV(mtM.liq))
                + k('o-k-ac', IC.alvo, 'Taxa de Acerto', mt.pGanho == null ? '—' : ctx.num(mt.pGanho * 100, 1) + '%', `${mt.n} operaç${mt.n === 1 ? 'ão' : 'ões'} suas${Mm.length ? ' no mês' : ''} · diário`, spAc, (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF'))
                + k('o-k-pf', IC.camadas, 'Profit Factor', mt.pf == null ? '—' : ctx.num(mt.pf, 2), mt.pf == null ? 'precisa de ganhos e perdas' : mt.pf >= 1 ? 'ganhos maiores que perdas' : 'perdas maiores que ganhos', spPf, (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF'))
                + k('o-k-dd', IC.queda, 'Drawdown Máx.', cap ? pctS(ctx, ddMax / cap * 100) : `<span class="pv">${brlS(ctx, ddMax)}</span>`, cap ? `<span class="pv">${brlS(ctx, ddMax)}</span> desde o início` : 'configure o capital em Gestão de risco', spDd, ddMax < 0 ? COR.neg : (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF'))
                + k('o-k-rr', IC.balanca, 'R/R Médio', mt.payoff == null ? '—' : ctx.num(mt.payoff, 2), 'ganho médio ÷ perda média (razão)', spRr, (document.documentElement.dataset.tema === 'claro' ? '#14243A' : '#EAF2FF'));
            // status operacional
            const perdaDia = -Math.min(0, mtD.liq), seqHoje = (() => { let s = 0, m = 0; D.forEach(t => { if (t.liq < 0) { s++; m = Math.max(m, s); } else s = 0; }); return m; })();
            let st, stc, stt;
            if (R.dia && perdaDia >= R.dia) { st = 'LIMITE ATINGIDO'; stc = COR.neg; stt = `A perda do dia (${brlS(ctx, -perdaDia)}) chegou ao seu limite diário de ${brlS(ctx, R.dia)}. Pela sua regra, o dia acabou.`; }
            else if (R.maxOps && D.length > R.maxOps) { st = 'EXCESSO DE OPERAÇÕES'; stc = COR.laranja; stt = `${D.length} operações hoje, acima do seu máximo de ${R.maxOps}.`; }
            else if (D.some(t => t.regras_ok === false)) { st = 'FORA DO PLANO'; stc = COR.laranja; stt = `${D.filter(t => t.regras_ok === false).length} operação(ões) de hoje marcada(s) como fora das regras.`; }
            else if (seqHoje >= 3) { st = 'ATENÇÃO'; stc = COR.ouro2; stt = `${seqHoje} perdas seguidas hoje. Revise antes da próxima entrada.`; }
            else if (!D.length) { st = 'SEM OPERAÇÕES'; stc = COR.muted; stt = 'Nenhuma operação registrada hoje. O status muda conforme você lança as operações do dia no diário.'; }
            else { st = 'DISCIPLINADO'; stc = COR.pos; stt = `Execução dentro do plano: ${D.length} operaç${D.length > 1 ? 'ões' : 'ão'} hoje, sem limite atingido${R.dia ? ` (perda máxima do dia ${brlS(ctx, R.dia)})` : ''}.`; }
            const disp = R.dia ? Math.max(0, R.dia - perdaDia) : null;
            const limite = `<div class="d-lim"><span>Limite de perda disponível hoje</span><b class="pv">${disp == null ? '—' : brlS(ctx, disp)}</b>${R.dia ? `<div class="d-barra"><i style="width:${clamp(disp / R.dia * 100, 0, 100).toFixed(0)}%;background:${disp / R.dia > .5 ? COR.pos : disp / R.dia > .2 ? COR.ouro2 : COR.neg}"></i></div><small>de ${brlS(ctx, R.dia)}${R.maxOps ? ` · ${D.length}/${R.maxOps} operações` : ''}</small>` : '<small>defina o limite diário em <a href="#/risco">Gestão de risco</a></small>'}</div>`;
            // score
            const SC = scoreTrading(L, R);
            // calendário
            const mc = ctx.cache.deskMes || mes, [ay, am] = mc.split('-').map(Number), prim = new Date(ay, am - 1, 1), ultD = new Date(ay, am, 0).getDate();
            const celulas = []; let semana = Array(5).fill(null);
            for (let d = 1; d <= ultD; d++) { const dt = new Date(ay, am - 1, d), wd = dt.getDay(); if (wd === 0 || wd === 6) continue; const key = `${mc}-${String(d).padStart(2, '0')}`; semana[wd - 1] = { d, key, v: dias.get(key) }; if (wd === 5 || d === ultD) { celulas.push(semana); semana = Array(5).fill(null); } }
            if (semana.some(Boolean)) celulas.push(semana);
            const diasMes = [...dias.entries()].filter(([kk]) => kk.startsWith(mc)), totMes = soma(diasMes.map(e => e[1])), pos = diasMes.filter(e => e[1] > 0).length, neg = diasMes.filter(e => e[1] < 0).length;
            void prim;
            const calendario = `<div class="d-cal-w"><table class="d-cal"><thead><tr>${SEMANA.map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody>${celulas.map(w => `<tr>${w.map(c => c ? `<td class="${c.v == null ? '' : c.v >= 0 ? 'g' : 'p'} ${c.key === hj ? 'hoje' : ''}"><span>${String(c.d).padStart(2, '0')}</span><b class="pv" title="${c.v == null ? 'sem operações' : brlS(ctx, c.v)}">${c.v == null ? '–' : (c.v < 0 ? '−' : '') + (Math.abs(c.v) >= 10000 ? ctx.num(Math.abs(c.v) / 1000, 1) + 'k' : ctx.num(Math.abs(c.v), 0))}</b></td>` : '<td class="fora"></td>').join('')}</tr>`).join('')}</tbody></table>
                <div class="d-cal-r"><div><small>Total (mês)</small><b class="pv" style="color:${corV(totMes)}">${brlS(ctx, totMes)}</b></div><div><small>Dias positivos</small><b style="color:${COR.pos}">${pos}${diasMes.length ? ` (${ctx.num(pos / diasMes.length * 100, 1)}%)` : ''}</b></div><div><small>Dias negativos</small><b style="color:${COR.neg}">${neg}${diasMes.length ? ` (${ctx.num(neg / diasMes.length * 100, 1)}%)` : ''}</b></div><div><small>Média diária</small><b class="pv" style="color:${corV(totMes)}">${diasMes.length ? brlS(ctx, totMes / diasMes.length) : '—'}</b></div></div></div>`;
            // estratégia e horário (mês, ou tudo se o mês estiver vazio)
            const grp = (f) => { const g = {}; base.forEach(t => { const kk = f(t); if (kk == null) return; (g[kk] = g[kk] || []).push(t); }); return g; };
            const ge = grp(t => t.estrategia || 'Sem estratégia'), eks = Object.keys(ge).sort((a, b) => soma(ge[b].map(t => t.liq)) - soma(ge[a].map(t => t.liq))), totPos = soma(eks.map(e => Math.max(0, soma(ge[e].map(t => t.liq))))) || 1, mxE = Math.max(1, ...eks.map(e => Math.abs(soma(ge[e].map(t => t.liq)))));
            const estr = eks.length ? `<div class="d-estr">${eks.slice(0, 6).map(e => { const v = soma(ge[e].map(t => t.liq)); return `<div><span>${ctx.esc(e)}</span><div class="d-barra"><i style="width:${(Math.abs(v) / mxE * 100).toFixed(0)}%;background:${v >= 0 ? COR.pos : COR.neg}"></i></div><b class="pv" style="color:${corV(v)}">${brlS(ctx, v)}</b><small>${v > 0 ? `(${ctx.num(v / totPos * 100, 1)}%)` : `${ge[e].length} op.`}</small></div>`; }).join('')}</div>` : '<div class="empty">Sem operações no período.</div>';
            const gh = grp(t => t.hora_entrada ? +String(t.hora_entrada).slice(0, 2) : null), hs = Object.keys(gh).map(Number).sort((a, b) => a - b);
            const vh = hs.map(h => ({ h, v: soma(gh[h].map(t => t.liq)), n: gh[h].length, ac: gh[h].filter(t => t.liq > 0).length / gh[h].length * 100 }));
            const melhor = vh.slice().sort((a, b) => b.v - a.v)[0], pior = vh.slice().sort((a, b) => a.v - b.v)[0];
            // A linha do zero fica onde os dados pedem: no pé quando todas as faixas ganharam, no alto quando todas perderam, e
            // proporcional quando há as duas coisas. Antes ficava sempre no meio, e metade da altura sobrava vazia. Cada barra traz o valor.
            const hiH = Math.max(0, ...vh.map(x => x.v)), loH = Math.min(0, ...vh.map(x => x.v)), ampH = (hiH - loH) || 1, zeroH = -loH / ampH * 100;
            const curtoH = v => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e4 ? ctx.num(a / 1e3, 0) + ' mil' : a >= 1e3 ? ctx.num(a / 1e3, 1) + ' mil' : ctx.num(a, 0)); };
            const horario = vh.length ? `<div class="d-hora"><div class="d-hora-g${loH < 0 ? ' d-hora-neg' : ''}">${vh.map(x => { const alt = Math.abs(x.v) / ampH * 100;
                return `<div class="d-hb" title="${x.h}h–${x.h + 1}h: ${brlS(ctx, x.v)} em ${x.n} op."><div class="d-hb-c" style="--zero:${zeroH.toFixed(1)}%"><i style="height:${alt.toFixed(1)}%;${x.v >= 0 ? `bottom:${zeroH.toFixed(1)}%` : `top:${(100 - zeroH).toFixed(1)}%;border-radius:0 0 2px 2px`};background:${x.v >= 0 ? COR.pos : COR.neg}"></i><b class="pv" style="${x.v >= 0 ? `bottom:calc(${(zeroH + alt).toFixed(1)}% + 2px)` : `top:calc(${(100 - zeroH + alt).toFixed(1)}% + 2px)`}">${curtoH(x.v)}</b></div><small>${x.h}h<span> · ${x.n}</span></small></div>`; }).join('')}</div>
                <div class="d-hora-r"><div><small>Melhor horário</small><b>${melhor.h}–${melhor.h + 1}h</b><em class="pv" style="color:${corV(melhor.v)}">${brlS(ctx, melhor.v)}</em></div><div><small>Pior horário</small><b>${pior.h}–${pior.h + 1}h</b><em class="pv" style="color:${corV(pior.v)}">${brlS(ctx, pior.v)}</em></div><div><small>Acerto no melhor</small><b>${ctx.num(melhor.ac, 1)}%</b><em>${melhor.n} op.</em></div></div></div>` : '<div class="empty">Lance o horário de entrada no diário para ver esta análise.</div>';
            // recentes
            const rec = L.slice().sort((a, b) => (b.data + (b.hora_entrada || '')).localeCompare(a.data + (a.hora_entrada || ''))).slice(0, 6);
            const recentes = rec.length ? `<table class="d-tab d-rec"><thead><tr><th>Horário</th><th class="c-ativo">Ativo</th><th>Direção</th><th class="r">Resultado</th><th>Setup</th></tr></thead><tbody>${rec.map(t => `<tr><td class="num">${t.data === hj ? String(t.hora_entrada || '').slice(0, 5) || 'hoje' : ctx.dBR(t.data).slice(0, 5)}</td><td class="c-ativo">${ctx.esc(t.ativo)}</td><td><span class="d-dir ${t.direcao}">${t.direcao === 'compra' ? 'Compra' : 'Venda'}</span></td><td class="r num pv" style="color:${corV(t.liq)}">${sinal(ctx, t.liq)}</td><td class="muted c-setup">${ctx.esc(t.estrategia || '—')}</td></tr>`).join('')}</tbody></table>` : (window.LXVazio ? window.LXVazio('desk', 'Seu Trading Desk começa aqui', 'Lance a primeira operação no diário (ou importe o relatório do Profit) e o resultado do dia, do mês e o calendário passam a aparecer aqui.', '#/diario', 'Registrar operação') : '<div class="empty">Nenhuma operação ainda.</div>');
            // leitura operacional
            const fr = [];
            if (Mm.length) fr.push(`Seu resultado no mês é <b style="color:${corV(mtM.liq)}">${mtM.liq >= 0 ? 'positivo' : 'negativo'} (${brlS(ctx, mtM.liq)}${cap ? ', ' + pctS(ctx, mtM.liq / cap * 100) : ''})</b> em ${Mm.length} operações`);
            else if (L.length) fr.push(`Sem operações neste mês; no histórico são ${L.length} operações com resultado de <b style="color:${corV(mt.liq)}">${brlS(ctx, T.metricas(L).liq)}</b>`);
            if (mt.pGanho != null) fr.push(`taxa de acerto de <b>${ctx.num(mt.pGanho * 100, 1)}%</b>${mt.pf != null ? ` e profit factor de <b>${ctx.num(mt.pf, 2)}</b>` : ''}${mt.payoff != null ? ` (ganho médio ${ctx.num(mt.payoff, 2)}× a perda média)` : ''}`);
            if (ddMax < 0) fr.push(`drawdown máximo de <b style="color:${COR.neg}">${cap ? pctS(ctx, ddMax / cap * 100) : brlS(ctx, ddMax)}</b>`);
            if (eks.length > 1) fr.push(`a estratégia <b>${ctx.esc(eks[0])}</b> concentra o melhor resultado${soma(ge[eks[eks.length - 1]].map(t => t.liq)) < 0 ? ` e <b>${ctx.esc(eks[eks.length - 1])}</b> o pior` : ''}`);
            if (vh.length > 1 && pior.v < 0) fr.push(`o horário das <b>${pior.h}h às ${pior.h + 1}h</b> tem o pior resultado`);
            const leitura = fr.length ? fr.join('; ').replace(/^./, c => c.toUpperCase()) + '.' : 'Ainda não há operações no diário. Assim que você registrar as primeiras, esta leitura passa a resumir resultado, acerto, risco, estratégias e horários.';
            const impl = [];
            if (st !== 'DISCIPLINADO' && st !== 'SEM OPERAÇÕES') impl.push(`Status de hoje: ${st.toLowerCase()}`);
            if (mtM.liq > 0) impl.push('Proteger o ganho do mês e evitar devolução por excesso de operações');
            if (mt.payoff != null && mt.payoff < 1) impl.push('Perda média maior que o ganho médio: revisar alvos e stops');
            if (vh.length > 1 && pior.v < 0) impl.push(`Avaliar reduzir a exposição entre ${pior.h}h e ${pior.h + 1}h`);
            if (eks.length > 1) impl.push(`Estratégias com melhor resultado: ${eks.filter(e => soma(ge[e].map(t => t.liq)) > 0).slice(0, 2).map(e => ctx.esc(e)).join(' e ') || '—'}`);
            if (!R.capital || !R.dia) impl.push('Configurar capital e limite diário em Gestão de risco para o status e o drawdown em %');
            const per = ctx.cache.deskPer || (D.length > 1 ? 'hoje' : '1m');
            const faixaLx = window.LXPRO_LECTNEX ? await window.LXPRO_LECTNEX.faixa(ctx).catch(() => '') : '';
            // v2.0 Risk First: a condição operacional vem antes do resultado (mesmos cálculos de status, limite e score acima)
            const opsPct = R.maxOps ? Math.round(D.length / R.maxOps * 100) : null, dispPct = R.dia ? Math.round(disp / R.dia * 100) : null;
            const tomStatus = stc === COR.pos ? 'ok' : stc === COR.neg ? 'neg' : stc === COR.muted ? 'neutro' : 'warn';
            const riskFirst = `<section class="rf-faixa o-rf" aria-label="Condição operacional de hoje">
                <div class="rf-st rf-${tomStatus}"><span class="rf-l">Status operacional</span><b class="rf-selo">${st.charAt(0) + st.slice(1).toLowerCase()}</b><p>${stt}</p><div class="rf-acoes">${tomStatus === 'ok' || tomStatus === 'neutro' ? `<a class="btn btn-gold rf-reg" href="#/diario">+ Registrar operação</a><a href="#/risco">Checklist e regras →</a>` : `<a class="btn btn-gold rf-rev" href="#/risco">Revisar operação e checklist</a><a class="btn rf-reg rf-sec" href="#/diario">+ Registrar operação</a>`}</div></div>
                <div class="rf-m"><span class="rf-l">Limite de perda disponível</span><b class="pv">${disp == null ? '—' : brlS(ctx, disp)}</b><small>${dispPct == null ? 'configure em Gestão de risco' : dispPct + '% disponível'}</small>${R.dia ? `<div class="rf-barra"><i style="width:${clamp(dispPct, 0, 100)}%"></i></div>` : ''}</div>
                <div class="rf-m"><span class="rf-l">Operações realizadas</span><b>${D.length}${R.maxOps ? ` de ${R.maxOps}` : ''}</b><small>${opsPct == null ? 'sem máximo definido' : opsPct + '% do limite utilizado'}</small>${R.maxOps ? `<div class="rf-barra rf-uso"><i style="width:${clamp(opsPct, 0, 100)}%"></i></div>` : ''}</div>
                <div class="rf-m"><span class="rf-l">Resultado do dia</span><b class="pv" style="color:${corV(mtD.liq)}">${brlS(ctx, mtD.liq)}</b><small>${D.length ? (pctCap(mtD.liq) || D.length + ' operaç' + (D.length > 1 ? 'ões' : 'ão')) : 'sem operações hoje'}</small></div>
                <div class="rf-m"><span class="rf-l">Trading Score</span><b>${SC ? Math.round(SC.total) + '<small class="rf-de">/100</small>' : '—'}</b><small>${SC ? `últimas ${SC.n} operações` : 'precisa de operações no diário'}</small></div>
            </section>`;
            return `${T.barraContas(ctx, TT).replace('margin:-6px 0 14px', 'margin:0 0 12px')}<div class="d-grid d-td">
                ${riskFirst}
                ${faixaLx}
                ${kpis}
                <section class="panel d-curva o-curva">${titulo(IC.tendencia, 'Curva de Capital', `Evolução do resultado${cap ? ' (base 100 do capital)' : ' acumulado em R$'} · ${ctx.esc((L[L.length - 1] || {}).ativo || 'Mini-Índice (WIN)')}`, `<div class="seg d-per">${[['hoje', 'Hoje'], ['5d', '5D'], ['1m', '1M'], ['ytd', 'YTD'], ['tudo', 'Tudo']].map(([kk, t]) => `<button type="button" data-dper="${kk}" class="${per === kk ? 'on' : ''}">${t}</button>`).join('')}</div>`)}
                    <div class="d-mon-corpo"><div id="d-cur" class="d-graf-box"></div><div id="d-cur-leg" class="d-leg"></div></div></section>
                <section class="panel d-tscore o-tscore">${titulo(IC.alvo, 'Trading Score', SC ? `últimas ${SC.n} operações` : '')}
                    ${SC ? `<div class="d-score-c">${gauge(SC.total, 'Trading Score')}<div class="d-comp d-comp-n">${SC.comp.map(c => `<div title="${ctx.esc(c[2])}"><i style="background:${c[1] == null ? COR.faint : c[1] >= 70 ? COR.pos : c[1] >= 50 ? COR.ouro2 : COR.neg}"></i>${c[0]}<span>${c[1] == null ? '—' : Math.round(c[1]) + '/100'}</span></div>`).join('')}</div></div>` : '<div class="empty">O score aparece a partir de 5 operações no diário.</div>'}
                    ${como('Últimas 30 operações. Disciplina: % das operações com "regras respeitadas" marcado. Gestão de risco: % com stop definido e risco até o seu limite por operação (capital × % de risco). Execução: % das perdas que não passaram de 110% do risco planejado no stop. Consistência: % de dias positivos. Score = média das notas disponíveis. Risco planejado (stop) e risco realizado (resultado) são medidos separadamente.')}</section>
                <section class="panel d-calp o-cal">${titulo(IC.cal, 'Calendário de Resultados', `P&amp;L diário (R$) · ${MESES[am - 1]}/${ay}`, `<div class="d-mes"><button type="button" data-dmes="-1" aria-label="Mês anterior">‹</button><button type="button" data-dmes="1" aria-label="Próximo mês">›</button></div>`)}${calendario}</section>
                <section class="panel d-estrp o-estr">${titulo(IC.alvo, 'Performance por Estratégia', `Resultado (R$) e participação · ${Mm.length ? 'mês' : 'histórico'}`)}${estr}</section>
                <section class="panel d-horap o-hora">${titulo(IC.barras, 'Performance por Horário', `Resultado (R$) por faixa de horário de entrada · ${Mm.length ? 'mês' : 'histórico'}`)}${horario}</section>
                <section class="panel d-recp o-rec">${titulo(IC.setas, 'Trades Recentes', '', '<a class="d-reg" href="#/diario">+ Registrar</a>')}${recentes}</section>
                <section class="panel d-leitura o-leitura"><div class="d-leit-a">${titulo(IC.brilho, 'Lectnex AI — Leitura Operacional', '')}<p class="d-leit-txt">${leitura}</p></div>
                    <div class="d-leit-b"><h3>${IC.barras}Principais implicações</h3><ul>${(impl.length ? impl : ['Registre operações no diário para receber a leitura']).map(x => `<li>${x}</li>`).join('')}</ul></div>
                    <p class="d-nota d-leit-n">Texto montado por regras fixas a partir do seu diário (não é IA generativa). Resultados líquidos de custos. Não é recomendação de investimento.</p></section>
            </div>
            <a class="d-fab" href="#/diario" aria-label="Registrar operação">${IC.mais}<span>Registrar operação</span></a>`;
        },
        ligar(ctx) {
            const { L, R } = ctx.cache.desk || {}; if (!L) return;
            window.LXPRO_TRADER.ligarContas(ctx);
            document.querySelectorAll('[data-dper]').forEach(b => b.onclick = () => { ctx.cache.deskPer = b.dataset.dper; document.querySelectorAll('[data-dper]').forEach(x => x.classList.toggle('on', x === b)); curva(); });
            document.querySelectorAll('[data-dmes]').forEach(b => b.onclick = () => { const [y, m] = (ctx.cache.deskMes || hojeBRT().slice(0, 7)).split('-').map(Number), d = new Date(y, m - 1 + Number(b.dataset.dmes), 1); ctx.cache.deskMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; ctx.render(); });
            function curva() {
                const hj = hojeBRT(), per = ctx.cache.deskPer || (L.filter(t => t.data === hj).length > 1 ? 'hoje' : '1m'), cap = R.capital && R.capital > 0 ? R.capital : null;
                let pts, x;
                if (per === 'hoje') {
                    const D = L.filter(t => t.data === hj).sort((a, b) => String(a.hora_saida || a.hora_entrada || '').localeCompare(String(b.hora_saida || b.hora_entrada || '')));
                    const c = curvaDe(D); pts = [{ eq: 0, dd: 0 }].concat(c); x = ['início'].concat(D.map(t => String(t.hora_saida || t.hora_entrada || '').slice(0, 5) || '—'));
                } else {
                    const dias = porDia(L), ks = [...dias.keys()].sort(), ano = hj.slice(0, 4);
                    const sel = per === '5d' ? ks.slice(-5) : per === '1m' ? ks.filter(kk => kk >= new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10)) : per === 'ytd' ? ks.filter(kk => kk.startsWith(ano)) : ks;
                    let eq = 0, pico = 0; pts = [{ eq: 0, dd: 0 }].concat(sel.map(kk => { eq += dias.get(kk); pico = Math.max(pico, eq); return { eq, dd: eq - pico }; })); x = ['início'].concat(sel.map(kk => kk.slice(8, 10) + '/' + kk.slice(5, 7)));
                }
                const el = ctx.$('d-cur'); if (!el) return;
                if (pts.length < 2) { el.innerHTML = `<div class="empty">Sem operações ${per === 'hoje' ? 'hoje' : 'no período'}. <a href="#/diario">Registrar operação</a></div>`; ctx.$('d-cur-leg').innerHTML = ''; return; }
                const conv = v => cap ? v / cap * 100 : v, fmt = cap ? (v => (v > 0 ? '+' : v < 0 ? '−' : '') + ctx.num(Math.abs(v), 1) + '%') : (v => (v < 0 ? '−' : '') + ctx.num(Math.abs(v), 0));
                grafico(el, { series: [{ nome: 'Capital', cor: COR.pos, v: pts.map(p => conv(p.eq)), larg: 2.2 }], dd: pts.map(p => conv(p.dd)), x, zero: true, areaPrimeira: true, h: innerWidth > 860 ? 250 : 210, fmt, fmtTip: cap ? fmt : (v => brlS(ctx, v)), rot: 'Curva de capital', esq: cap ? 52 : 62 });
                const u = pts[pts.length - 1], ddm = Math.min(...pts.map(p => p.dd));
                ctx.$('d-cur-leg').innerHTML = `<div><i style="background:${COR.pos}"></i><span>Capital</span><b class="pv" style="color:${u.eq >= 0 ? COR.pos : COR.neg}">${cap ? pctS(ctx, u.eq / cap * 100) : brlS(ctx, u.eq)}</b></div><div><i style="background:${COR.neg}"></i><span>Drawdown</span><b class="pv" style="color:${COR.neg}">${cap ? pctS(ctx, ddm / cap * 100) : brlS(ctx, ddm)}</b></div>`;
            }
            curva();
            window.removeEventListener('resize', ctx.cache.deskOnRz || (() => { }));
            ctx.cache.deskOnRz = () => { clearTimeout(ctx.cache.deskRz); ctx.cache.deskRz = setTimeout(() => { if (ctx.$('d-cur')) curva(); }, 200); };
            window.addEventListener('resize', ctx.cache.deskOnRz);
        }
    });
})();
