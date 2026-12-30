// Teste noturno da Mercado Hoje: o Ibovespa e o dólar precisam aparecer iguais em todos os blocos da home.
// Blocos conferidos (o que está ESCRITO na tela, não a variável):
//   quadro do dia (Ibovespa e dólar: no pregão e no fechamento em #fx-lista; antes da abertura em #qd-ontem) contra o estado único da página,
//   Modo Pregão (linha IBOV e cartão "Fechamento de …") e resumo da Leitura do Dia (números do último pregão citados no texto) contra data/dias.
// Regra: quadro e Modo Pregão mostram exatamente o mesmo texto; Fechamento (placar, 2 casas) bate com a variação do quadro em até 0,05 p.p.
// quando é o mesmo pregão; o texto da Leitura bate com o fechamento arquivado do pregão citado; e Ibovespa e dólar aparecem uma vez só na página.
// Uso: servir a pasta (python3 -m http.server 8766) e rodar `node tests/coerencia_home.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const { readFileSync, existsSync, appendFileSync } = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
const BLOQUEAR = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|accounts\.google)/;
const num = s => s == null ? null : +String(s).replace(/[^\d,.\-−+]/g, '').replace(/−/g, '-').replace(/\./g, '').replace(',', '.');
const pct = s => { const m = /([+\-−]?\d+,\d+)%/.exec(s || ''); return m ? num(m[1]) : null; };

(async () => {
    const linhas = [], falhas = [];
    const ok = (bloco, msg) => linhas.push(['✅', bloco, msg]);
    const erro = (bloco, msg) => { linhas.push(['❌', bloco, msg]); falhas.push(`${bloco}: ${msg}`); console.log(`::error title=Coerência da home · ${bloco}::${msg}`); };
    const aviso = (bloco, msg) => linhas.push(['ℹ️', bloco, msg]);

    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await ctx.route(u => BLOQUEAR.test(u.href), r => r.abort());
    const p = await ctx.newPage(); const jsErros = [];
    p.on('pageerror', e => jsErros.push(e.message.split('\n')[0]));
    await p.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 45000 });
    await p.waitForFunction(() => window.LX && LX.mesaAtivo && LX.mesaAtivo('IBOV') && document.querySelector('#quadro .lx-hm-var, #qd-ontem b'), null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(2500);

    const ler = () => p.evaluate(() => {
        const t = el => el ? el.innerText.replace(/\s+/g, ' ').trim() : null;
        const pre = !document.getElementById('qd-pre').hidden;
        const quadro = nome => { const x = [...document.querySelectorAll(pre ? '#qd-ontem > span' : '#fx-lista > li')].find(l => l.innerText.trim().toLowerCase().startsWith(nome)); if (!x) return null; const s = x.querySelectorAll(pre ? 'b' : '.lx-hm-num, .lx-hm-var'); return { valor: t(s[0]), texto: t(s[1]) }; };
        const fonte = id => { const d = LX.mesaAtivo(id); return d && { preco: d.preco, var: d.var, data: d.data, hora: d.hora, fonte: d.fonte, valor: id === 'IBOV' ? LX.num(d.preco, 0) : 'R$ ' + LX.num(d.preco, 4), texto: LX.pct(d.var, 2, true) }; };
        return { faixaIb: quadro('ibovespa'), faixaUs: quadro('dólar'), fIb: fonte('IBOV'), fUs: fonte('USDBRL'), repetidos: document.querySelectorAll('#lx-ticker').length, resumo: t(document.getElementById('ed-lead')), edicao: document.getElementById('ed-lead').dataset.id || 'manha' };
    });
    const L = await ler();
    const cabIb = L.faixaIb || {}, cabUs = L.faixaUs || {};

    // Modo Pregão (mesma página): linha IBOV e cartão de fechamento
    let pg = null;
    if (await p.$('#pg-open')) {
        await p.click('#pg-open').catch(() => {}); await p.waitForTimeout(2500);
        pg = await p.evaluate(() => {
            const mv = document.querySelector('#pg-movers > div'), tt = document.getElementById('pg-term-t'), tm = document.getElementById('pg-term');
            const cart = tm ? [...tm.querySelectorAll(':scope > div')].map(d => ({ nome: d.querySelector('span')?.innerText.trim(), texto: d.querySelector('strong')?.innerText.trim() })) : [];
            return { ibov: mv ? mv.innerText.replace(/\s+/g, ' ').trim() : null, titulo: tt ? tt.innerText.trim() : null, cartoes: cart };
        });
    }
    await b.close();

    // 1) quadro × estado único da página: mesmo valor e mesma variação
    for (const [nome, f, src] of [['Ibovespa', L.faixaIb, L.fIb], ['Dólar', L.faixaUs, L.fUs]]) {
        if (!src || src.preco == null) { erro(nome, 'sem cotação na página (fonte vazia)'); continue; }
        if (!f) { erro(nome, 'não aparece no quadro do dia'); continue; }
        if (f.valor === src.valor) ok(nome, `valor no quadro: ${f.valor}`); else erro(nome, `valor diferente · quadro "${f.valor}" · fonte "${src.valor}"`);
        const pf = pct(f.texto), ps = src.var == null ? null : +src.var.toFixed(2);
        if (pf === ps || (pf != null && Math.abs(pf - ps) < 0.006)) ok(nome, `variação no quadro: ${pf}%`); else erro(nome, `variação diferente · quadro ${pf} · fonte ${ps}`);
        aviso(nome, `referência: ${src.data || '?'} ${src.hora || ''} · ${src.fonte || ''}`);
    }
    if (L.repetidos) erro('Home', 'a faixa de cotações voltou para a home: Ibovespa e dólar repetidos');

    // 2) Modo Pregão
    if (!pg) aviso('Modo Pregão', 'botão não encontrado na página');
    else {
        const m = /IBOV ([\d.]+)/.exec(pg.ibov || ''), vp = pct(pg.ibov);
        if (!m) aviso('Modo Pregão', 'linha do IBOV não apareceu (cotações das ações indisponíveis)');
        else if (m[1] === cabIb.valor && vp === pct(cabIb.texto)) ok('Modo Pregão', `IBOV igual ao da home: ${m[1]} · ${pct(pg.ibov)}%`);
        else erro('Modo Pregão', `IBOV "${m[1]}" ${vp}% × home "${cabIb.valor}" ${pct(cabIb.texto)}%`);
        // 3) cartão "Fechamento de …" (placar do Fechamento) × quadro, quando é o mesmo pregão
        if (pg.titulo && /^Fechamento/.test(pg.titulo)) {
            const placar = existsSync('data/placar-termometro.json') ? JSON.parse(readFileSync('data/placar-termometro.json', 'utf8')) : null;
            const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
            const dia = /hoje/.test(pg.titulo) ? hoje : null;
            for (const [k, rot, src, txt] of [['win', 'Fechamento · Ibovespa', L.fIb, L.faixaIb], ['wdo', 'Fechamento · Dólar', L.fUs, L.faixaUs]]) {
                const c = pg.cartoes.find(x => x.nome && x.nome.toLowerCase().includes(k)), vfch = c && pct(c.texto), vfx = pct(txt && txt.texto);
                if (vfch == null) { aviso(rot, 'cartão sem valor'); continue; }
                const mesmo = src && (dia ? src.data === dia : placar && placar.dias && placar.dias.some(d => d.data === src.data && d[k] && Math.abs(d[k].var_pct - vfch) < 1e-9));
                if (!mesmo) { aviso(rot, `${pg.titulo}: pregão diferente do do quadro (${src && src.data}), sem comparação`); continue; }
                if (vfx != null && Math.abs(vfch - vfx) <= 0.05) ok(rot, `${pg.titulo}: ${vfch}% × quadro ${vfx}%`);
                else erro(rot, `${pg.titulo}: ${vfch}% × quadro ${vfx}% (diferença acima de 0,05 p.p.)`);
            }
        } else aviso('Fechamento', `cartão mostra "${pg.titulo}" (fechamento do dia ainda não publicado)`);
    }

    // 4) Leitura do Dia: números do último pregão citados no texto × fechamento arquivado (data/dias)
    try {
        const lt = JSON.parse(readFileSync('data/leitura.json', 'utf8'));
        const dias = existsSync('data/dias') ? require('node:fs').readdirSync('data/dias').filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort() : [];
        const ant = dias.map(f => f.slice(0, 10)).filter(d => d < lt.data).pop();
        const sess = ant && JSON.parse(readFileSync(`data/dias/${ant}.json`, 'utf8'));
        const fech = (s, k) => { const x = s && s[k]; if (!x || !x.pontos || !x.pontos.length) return null; const u = x.pontos[x.pontos.length - 1][1]; return { u, v: x.anterior ? (u / x.anterior - 1) * 100 : null }; };
        const textos = [['texto da Leitura', (lt.resumo || [])[0] || ''], ...(L.edicao === 'manha' ? [['bloco Resumo na tela', L.resumo || '']] : [])];   // Meio do pregão e Fechamento falam do próprio dia: scripts/valida_edicoes.py confere
        for (const [onde, s] of textos) {
            if (!/último pregão|ontem|fechou|fechamento/i.test(s) || !sess) { aviso(`Resumo · ${onde}`, 'sem números do último pregão no texto'); continue; }
            const ib = fech(sess, 'ibov'), us = fech(sess, 'dolar');
            const mIb = /Ibovespa[^.;]*?(subiu|caiu|avançou|recuou|fechou|ganhou|perdeu)[^.;]*?(\d+,\d+)%(?:[^.;]*?([\d.]{6,}) pontos)?/i.exec(s);
            if (mIb && ib) {
                const v = num(mIb[2]) * (/caiu|recuou|perdeu/i.test(mIb[1]) ? -1 : 1);
                if (ib.v != null && Math.abs(v - ib.v) <= 0.05) ok(`Resumo · ${onde}`, `Ibovespa ${mIb[2]}% × arquivo de ${ant} ${ib.v.toFixed(2)}%`);
                else erro(`Resumo · ${onde}`, `Ibovespa ${v}% no texto × ${ib.v && ib.v.toFixed(2)}% no fechamento de ${ant}`);
                if (mIb[3]) { const pts = num(mIb[3]); if (Math.abs(pts / ib.u - 1) <= 0.002) ok(`Resumo · ${onde}`, `Ibovespa ${mIb[3]} pontos × arquivo ${Math.round(ib.u)}`); else erro(`Resumo · ${onde}`, `Ibovespa ${mIb[3]} pontos no texto × ${Math.round(ib.u)} no fechamento de ${ant}`); }
            }
            const mUs = /dólar[^.;]*?R\$ ?(\d+,\d{2,4})/i.exec(s);
            if (mUs && us) { const v = num(mUs[1]); if (Math.abs(v - us.u) <= 0.015) ok(`Resumo · ${onde}`, `dólar R$ ${mUs[1]} × arquivo R$ ${us.u.toFixed(4)}`); else erro(`Resumo · ${onde}`, `dólar R$ ${mUs[1]} no texto × R$ ${us.u.toFixed(4)} no fechamento de ${ant}`); }
            if (!mIb && !mUs) aviso(`Resumo · ${onde}`, 'texto sem Ibovespa ou dólar com número');
        }
    } catch (e) { aviso('Resumo', `não deu para ler a Leitura: ${e.message}`); }

    if (jsErros.length) erro('JavaScript', jsErros.slice(0, 3).join(' | '));
    const tabela = ['| | Bloco | Resultado |', '|---|---|---|', ...linhas.map(r => `| ${r.join(' | ')} |`)].join('\n');
    console.log(tabela);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Coerência da Mercado Hoje\n\n${tabela}\n`);
    console.log(falhas.length ? `❌ Coerência: ${falhas.length} diferença(s)` : '✅ Coerência: Ibovespa e dólar iguais em todos os blocos');
    process.exit(falhas.length ? 1 : 0);
})();
