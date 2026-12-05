/* Lectnex PRO · Lançar pelo print
   Lê o print do app da corretora NO PRÓPRIO APARELHO (Tesseract, sem enviar a imagem a ninguém)
   e devolve uma lista de posições para o dono conferir antes de gravar.
   Formatos testados: Ágora (Minha posição), C6 (Renda Fixa e Tesouro Direto), WeBull (detalhe + histórico de compras),
   Fidelity (Positions e 401(k)). Qualquer outro app vira lista editável com o que der para ler. */
(function () {
    'use strict';
    const BASE = 'vendor/tesseract/';
    let worker = null, carregando = null;

    function carregarScript(src) {
        return new Promise((ok, falha) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => falha(new Error('não carregou ' + src)); document.head.appendChild(s); });
    }
    async function obterWorker(progresso) {
        if (worker) return worker;
        if (!carregando) carregando = (async () => {
            if (!window.Tesseract) await carregarScript(BASE + 'tesseract.min.js');
            const w = await window.Tesseract.createWorker(['por', 'eng'], 1, {
                workerPath: BASE + 'worker.min.js', corePath: BASE + 'core', langPath: BASE + 'lang', gzip: true, workerBlobURL: false,
                logger: m => { if (progresso && m && m.status) progresso(m); }
            });
            worker = w; return w;
        })().catch(e => { carregando = null; throw e; });
        return carregando;
    }

    /* cinza, fundo escuro vira claro, 2× maior e contraste esticado: o OCR erra bem menos em app de tema escuro */
    async function prepararImagem(arquivo) {
        const bmp = await createImageBitmap(arquivo);
        const esc = Math.min(2, 2600 / Math.max(bmp.width, 1)), W = Math.round(bmp.width * esc), H = Math.round(bmp.height * esc);
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, W, H);
        const im = g.getImageData(0, 0, W, H), d = im.data; let soma = 0, mn = 255, mx = 0;
        for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = y; soma += y; }
        const inv = soma / (d.length / 4) < 128;
        for (let i = 0; i < d.length; i += 4) { let y = inv ? 255 - d[i] : d[i]; d[i] = y; if (y < mn) mn = y; if (y > mx) mx = y; }
        const k = mx > mn ? 255 / (mx - mn) : 1;
        for (let i = 0; i < d.length; i += 4) { const y = Math.max(0, Math.min(255, (d[i] - mn) * k)); d[i] = d[i + 1] = d[i + 2] = y; }
        g.putImageData(im, 0, 0); return cv;
    }

    async function lerImagem(arquivo, progresso) {
        const w = await obterWorker(progresso), cv = await prepararImagem(arquivo);
        const { data } = await w.recognize(cv); return data.text || '';
    }

    /* ---------- interpretação do texto ---------- */
    const semAc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    function numero(tok, br) {
        let t = String(tok).replace(/[R$US\s]/g, '').replace(/^[+−–-]/, m => '-');
        const neg = /^-/.test(t); t = t.replace(/^-/, '');
        if (!/\d/.test(t)) return null;
        const p = t.lastIndexOf('.'), v = t.lastIndexOf(',');
        if (p >= 0 && v >= 0) t = p > v ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.');
        else if (v >= 0) t = br ? t.replace(',', '.') : (/,\d{3}$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.'));
        else if (p >= 0 && br && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
        const n = Number(t); return isFinite(n) ? (neg ? -n : n) : null;
    }
    const NUM = /[-−–]?\s?(?:R\$|US\$|\$)?\s?\d[\d.,]*/g;
    const nums = (linha, br) => (linha.match(NUM) || []).map(x => numero(x, br)).filter(x => x != null);

    /* "HGLGT", "KNRITI", "XPMLII", "TAEE1" → HGLG11, KNRI11, XPML11, TAEE11 (o OCR troca o "11" por letras parecidas) */
    // ETFs comuns pelo nome (o logo da gestora às vezes engole o ticker no print)
    const NOMES_US = [[/MSCI? BRAZIL|BRAZIL ETF/i, 'EWZ'], [/US DIVIDEND EQUITY/i, 'SCHD'], [/US REIT/i, 'SCHH'], [/S&P 500 ETF|SPDR S&P 500/i, 'SPY'], [/VANGUARD S&P 500/i, 'VOO'], [/TOTAL STOCK MARKET/i, 'VTI'],
        [/TOTAL INTERNATIONAL/i, 'VXUS'], [/INVESCO QQQ|NASDAQ 100/i, 'QQQ'], [/US BROAD MARKET/i, 'SCHB'], [/SCHWAB US LARGE-?CAP GROWTH/i, 'SCHG'], [/CORE S&P 500/i, 'IVV'], [/GOVERNMENT MONEY MARKET/i, 'SPAXX']];
    const PALAVRA_COMUM = /^(TOTAL|BRAZIL|UNTIL|ANNUAL|ACTUAL|EMAIL|SMALL|DETAIL|INITIAL|GLOBAL|CAPITAL|REAL|MANUAL|NATIONAL|SPECIAL|FINAL|LEGAL|NORMAL|SIGNAL)$/;
    function tickerB3(tok, conhecidos = [], precoAoLado = false) {
        const t = tok.toUpperCase().replace(/[^A-Z0-9|\]]/g, '');
        const m = t.match(/^([A-Z]{4})([0-9TILN|\]M]{1,3})$/); if (!m) return null;
        const base = m[1], suf = m[2];
        if (/^(3|4|5|6|7|8|11|12|13|33|34)$/.test(suf)) return base + suf;
        // sufixo trocado pelo OCR: só aceita se o código existe na lista pública (FIIs e ações) ou se a linha traz um preço em reais ao lado
        if (/^[TILN|\]M1]{1,3}$/.test(suf) || /^1[TILN|\]]$/.test(suf) || /^[TILN|\]]1$/.test(suf)) {
            if (PALAVRA_COMUM.test(base + suf)) return null;
            if (conhecidos.length) { const c = conhecidos.find(k => k.slice(0, 4) === base && /11$/.test(k)) || conhecidos.find(k => k.slice(0, 4) === base); if (c) return c; }
            return precoAoLado ? base + '11' : null;
        }
        return null;
    }
    const PALAVRA_NAO = /^(QTD|ABR|MEDIO|DIA|TOT|TOTAL|BUY|SELL|LAST|PRICE|OPEN|DAY|BID|ASK|CDB|LCI|LCA|IPCA|SELIC|SALDO|BRUTO|DATA|HOME|USD|BRL|ETF|EST|EDT|FPSL|INC|CORP|THE)$/;

    function interpretar(texto, opc = {}) {
        const conhecidos = opc.conhecidos || [];
        const linhas = String(texto || '').split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
        const tudo = semAc(linhas.join('\n')).toUpperCase();
        const br = /R\$/.test(texto) || /\d,\d{2}\b/.test(texto) && !/\$\d/.test(texto);
        const moeda = /R\$/.test(texto) ? 'BRL' : /\$\s?\d|USD|SHARES|AVERAGE/.test(tudo) ? 'USD' : 'BRL';
        const corretora = /AGORA/.test(tudo) ? 'Ágora' : /WEBULL|FPSL/.test(tudo) ? 'WeBull' : /401\(K\)|90933B843/.test(tudo) ? 'Fidelity 401(k)' : /FIDELITY|SPAXX/.test(tudo) ? 'Fidelity'
            : /\bC6\b/.test(tudo) ? 'C6' : /XP INVEST/.test(tudo) ? 'XP' : /NU ?INVEST/.test(tudo) ? 'Nu Invest' : /BTG/.test(tudo) ? 'BTG Pactual' : /SANTANDER|TORO/.test(tudo) ? 'Santander' : /INTER\b/.test(tudo) ? 'Inter' : '';
        const itens = [];

        /* 1) renda fixa em cartões: nome, "Saldo bruto", "Rendimento bruto", "Data de vencimento" */
        const iSaldo = linhas.map((l, i) => /saldo bruto/i.test(semAc(l)) ? i : -1).filter(i => i >= 0);
        if (iSaldo.length) {
            const tesouroTela = /TESOURO DIRETO/.test(tudo);
            iSaldo.forEach(i => {
                let j = i - 1; while (j >= 0 && (/^(\|?\s*(tesouro direto|cdb|lci|lca|lc|cri|cra|deb[eê]nture))$/i.test(semAc(linhas[j]).trim()) || /resgatar|investir mais/i.test(linhas[j]))) j--;
                const nome = j >= 0 ? linhas[j].replace(/^[|\s]+/, '').trim() : '';
                const saldo = nums(linhas[i], true).pop();
                const lr = linhas.slice(i + 1, i + 4).find(l => /rendimento bruto/i.test(l)), rend = lr ? nums(lr, true).filter(x => Math.abs(x) < 1e9).pop() : null;
                const lv = linhas.slice(i + 1, i + 5).find(l => /vencimento/i.test(l)), mv = lv && lv.match(/(\d{2})\/(\d{2})\/(\d{4})/);
                const N = semAc(nome).toUpperCase(), ehTes = tesouroTela && /PREFIXADO|IPCA|SELIC|RENDA|EDUCA|IGPM/.test(N) && !/^CDB|^LC|^LCI|^LCA/.test(N);
                const classe = ehTes ? 'tesouro' : /^LCI|^LCA/.test(N) ? 'lci_lca' : /^CRI|^CRA/.test(N) ? 'cri_cra' : /DEBENT/.test(N) ? 'debenture' : /^LC\b/.test(N) ? 'lc' : 'cdb';
                const idx = /IPCA/.test(N) ? 'ipca' : /PREFIX|\bPRE\b/.test(N) ? 'pre' : /SELIC/.test(N) ? 'selic' : /IGPM|IGP-M/.test(N) ? 'igpm' : /CDI|DI\b|LIMITE GARANTIDO|LIQUIDEZ/.test(N) ? 'cdi' : null;
                if (!nome || saldo == null) return;
                itens.push({ tipo: 'rf', nome: ehTes ? 'Tesouro ' + nome : nome, classe, indexador: idx, saldo, aplicado: rend != null ? +(saldo - rend).toFixed(2) : null,
                    venc: mv ? `${mv[3]}-${mv[2]}-${mv[1]}` : null, moeda: 'BRL' });
            });
        }

        /* 2) histórico de compras (WeBull "Filled Records"): "Buy 132.47 12/04/2026" + "0.22647 30.00" */
        linhas.forEach((l, i) => {
            const m = l.match(/^(buy|sell|compra|venda)\b\s+([\d.,]+)\s+(\d{2})\/(\d{2})\/(\d{4})/i); if (!m) return;
            const nx = nums(linhas[i + 1] || '', false); if (nx.length < 1) return;
            const q = nx[0], amt = nx[1]; let p = numero(m[2], false);
            if (amt && q && (!p || Math.abs(amt / q / p - 1) > 0.02)) p = +(amt / q).toFixed(4);   // OCR leu "1371.57" no lugar de 137.57: o valor pago ÷ quantidade corrige
            const us = /^(buy|sell)$/i.test(m[1]), data = us ? `${m[5]}-${m[3]}-${m[4]}` : `${m[5]}-${m[4]}-${m[3]}`;
            itens.push({ tipo: 'compra', venda: /sell|venda/i.test(m[1]), qtd: q, preco: p, data, moeda });
        });
        const temHist = itens.some(x => x.tipo === 'compra');

        /* 3) posições com quantidade e preço médio */
        // 3a) "Shares owned 17.541" / "Average cost $166.25" / "Quantity" + linha de valores
        const rot = (re) => { for (let i = 0; i < linhas.length; i++) { const l = semAc(linhas[i]);
            const m = l.match(re); if (!m) continue; const depois = nums(l.slice(m.index + m[0].length), br); if (depois.length) return depois[0];
            // rótulos numa linha e valores na seguinte (WeBull: "Market Value Total Cost Average Price" / "202.58 216.99 140.02")
            const rots = l.split(/\s{1,}/), vals = nums(linhas[i + 1] || '', br); if (!vals.length) continue;
            const cab = l.replace(re, '§').split(/(?=Market Value|Total Cost|Average Price|Quantity|Position Ratio|Last Price|§)/i).map(s => s.trim()).filter(Boolean);
            const k = cab.findIndex(s => s.startsWith('§')); if (k >= 0 && vals[k] != null) return vals[k]; }
            return null; };
        const qRot = rot(/shares owned|quantity|quantidade|qtde?\.?(?= )/i), pRot = rot(/average cost|average price|pre[cç]o m[eé]dio|custo m[eé]dio/i);

        // código: B3 (4 letras + número) ou ticker dos EUA/nome do fundo no topo
        const blocos = [];
        linhas.forEach((l, i) => { const pr = /\d,\d{2}\b|\d{4}\s*$/.test(l); l.split(' ').forEach(tok => { const t = tickerB3(tok, conhecidos, pr); if (t && !blocos.some(b => b.i === i)) blocos.push({ i, cod: t }); }); });
        if (blocos.length) {
            blocos.forEach((b, k) => {
                const fim = k + 1 < blocos.length ? blocos[k + 1].i : linhas.length, seg = linhas.slice(b.i, fim);
                let qtd = null, pm = null;
                const lq = seg.find(l => /^\[?\d*\]?\s*\d[\d.,]*\s*[|\]]\s*R\$/.test(l) || /\d\s*[|]\s*R\$/.test(l));      // Ágora: "17 | R$ 2.427,60"
                if (lq) { const m = lq.match(/(\d[\d.,]*)\s*[|\]1l]\s*R\$/); if (m) qtd = numero(m[1], true); }
                const iMed = seg.findIndex(l => /m[eé]dio/i.test(l));
                if (iMed >= 0) { const v = nums(String(seg[iMed + 1] || '').replace(/^[oO]\b/, '0'), true); pm = v.length > 1 ? v[1] : v[0]; }
                const la = seg.find(l => /@\s*\$?\s*\d/.test(l)); if (la) { const m = la.match(/(\d[\d.,]*)\s*@\s*\$?\s*(\d[\d.,]*)/); if (m) { qtd = numero(m[1], false); pm = numero(m[2], false); } }
                // conferência: valor ÷ preço atual
                if (lq) { const mv = lq.match(/R\$\s*([\d.,]+)/), v = mv ? numero(mv[1], true) : null, pa = nums(linhas[b.i], true).filter(x => x > 0).pop();
                    if (v && pa && pa < v * 2 && (!qtd || Math.abs(v / pa - qtd) > 0.6)) qtd = Math.round(v / pa * 1e4) / 1e4; }
                itens.push({ tipo: 'pos', codigo: b.cod, qtd, preco: pm, moeda: /R\$/.test(seg.join(' ')) ? 'BRL' : moeda });
            });
        } else {
            // Fidelity Positions: "3.212 @ $34.46" com o ticker na linha (ou sem, quando o logo engole o texto)
            const usTick = l => { const m = l.match(/(?:^|\s)([A-Z]{2,5})(?=\s+\$\d)/); return m && !PALAVRA_NAO.test(m[1]) ? m[1] : null; };
            linhas.forEach((l, i) => { const m = l.match(/(\d[\d.,]*)\s*@\s*\$?\s*(\d[\d.,]*)/); if (!m) return;
                const nome = [linhas[i + 1], linhas[i + 2]].filter(Boolean).filter(x => /^[A-Z][A-Z .&\-]{4,}/.test(x) && !/CURRENT|TODAY|LAST/.test(x)).join(' ').replace(/\s+(Current value|ave?g?\.?).*$/i, '').trim();
                const porNome = NOMES_US.find(([re]) => re.test(nome)); 
                itens.push({ tipo: 'pos', codigo: porNome ? porNome[1] : (usTick(l) || ''), nome: nome || null, qtd: numero(m[1], false), preco: numero(m[2], false), moeda: 'USD' }); });
            if (!itens.some(x => x.tipo === 'pos') && (qRot != null || temHist)) {
                const topo = linhas.slice(0, 8).map(l => l.replace(/^[^A-Z]*/, '')), cod = (topo.find(l => /^[A-Z]{2,5}$/.test(l)) || '').trim();
                const nomeF = topo.find(l => /^[A-Z]{3,}( [A-Z0-9()+.]+)+$/.test(l)) || '';
                if (!temHist) itens.push({ tipo: 'pos', codigo: cod || nomeF.slice(0, 40), nome: nomeF || null, qtd: qRot, preco: pRot, moeda });
                else itens.forEach(x => { if (x.tipo === 'compra') x.codigo = cod || nomeF.slice(0, 40); });
            }
        }
        if (temHist) { const cod = (linhas.slice(0, 8).map(l => l.replace(/^[^A-Z]*/, '')).find(l => /^[A-Z]{2,5}$/.test(l)) || '').trim(); itens.forEach(x => { if (x.tipo === 'compra' && !x.codigo) x.codigo = cod; }); }
        return { corretora, moeda, itens };
    }

    if (typeof window !== 'undefined') window.LXPrint = { lerImagem, interpretar, obterWorker, prepararImagem };
    if (typeof module !== 'undefined') module.exports = { interpretar, numero, tickerB3 };
})();
