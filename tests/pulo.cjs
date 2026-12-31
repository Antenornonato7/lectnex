// Pulo ao carregar (CLS): mede quanto o conteúdo se desloca enquanto a página monta, no celular e no computador.
// Nasceu em 25/12/2026: a Academia nova pulava ao carregar (CLS 0,5 a 0,9) e nenhum teste media isso fora da home.
// Três relógios, para o resultado não depender da hora da publicação:
//   pregão  = 11h30 do próximo dia útil (a faixa do próximo dado aparece embaixo do cabeçalho)
//   fechado = 11h30 do próximo sábado   (sem faixa)
//   vencimento = 11h30 do próximo último pregão do WIN ou do WDO (com o aviso #lx-roll). Só aparece perto do vencimento e em
//   28/12/2026 empurrava a página 84 px no celular; com data própria, o teste pega isso em qualquer dia do ano.
// Quem passa do limite é medido mais duas vezes e vale a menor medição (evita alarme falso por lentidão da máquina).
// Passa com CLS até LIMITE em cada tela. 0,1 é o teto do "bom" do Google; aqui o limite é mais apertado.
// Uso: servir a pasta (python3 -m http.server 8766) e rodar `node tests/pulo.cjs [http://localhost:8766]`.
//   PULO_PAGINAS=a.html,b.html roda só algumas · PULO_LIMITE=0.08 muda o limite
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
const LIMITE = +(process.env.PULO_LIMITE || 0.08);
const ultimaLeitura = () => { try { return 'leitura/' + fs.readdirSync('leitura').filter(f => /^\d{4}-\d\d-\d\d\.html$/.test(f)).sort().pop(); } catch (_) { return null; } };
const PAGINAS = ['index.html', 'hoje.html', 'futuros.html', 'risco-diario.html', 'macro.html', 'acoes.html', 'ferramentas.html', 'ferramentas.html?tab=trade', 'sobre.html', 'comece.html', 'glossario.html',
    'valor-do-ponto-mini-indice-mini-dolar.html', 'calculadora-ir-day-trade.html', 'leitura/index.html', ultimaLeitura(), 'semana/index.html', 'glossario/rolagem.html', 'acoes/petr4.html', 'copom.html', 'manchetes.html', 'revisao-payroll.html', 'revisao-cpi.html', 'revisao-ipca.html', 'revisao-fed.html']
    .filter(f => f && fs.existsSync(f.split('?')[0]) && (!process.env.PULO_PAGINAS || process.env.PULO_PAGINAS.split(',').includes(f)));
const TELAS = [['celular', 390, 844], ['computador', 1440, 900]];
const dia = sabado => { const d = new Date(Date.now() - 3 * 36e5); do d.setUTCDate(d.getUTCDate() + 1); while (sabado ? d.getUTCDay() !== 6 : d.getUTCDay() % 6 === 0); return d.toISOString().slice(0, 10); };
const RELOGIOS = [['pregão', `${dia(false)}T11:30:00-03:00`], ['fechado', `${dia(true)}T11:30:00-03:00`]];
const BLOQUEAR = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|bcb\.gov|awesomeapi|brapi|yahoo|supabase|t\.me|instagram|tiktok|x\.com)/;
const AO_MESMO_TEMPO = 6;
// O lectnex-core.js chega com atraso de propósito. Página que não espera por ele para ser desenhada (rel="expect" sem efeito) pula quando ele
// demora, e sem o atraso isso só aparecia com a máquina do teste lenta: em 30/12/2026 as páginas de subpasta (com <base>) falharam assim.
const ATRASO = +(process.env.PULO_ATRASO || 400);

// a data vem do próprio site (LX.liveContracts), para não repetir aqui o calendário da B3
async function vencimento(browser) {
    const p = await browser.newPage({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await p.route(BLOQUEAR, r => r.abort()); await p.goto(`${BASE}/sobre.html`, { waitUntil: 'load' });
    const d = await p.evaluate(() => { const c = LX.liveContracts(); return [c.WIN, c.WDO].map(x => LX.iso(x.lastTrade)).sort()[0]; });
    await p.close(); return ['vencimento', `${d}T11:30:00-03:00`];
}
async function medir(browser, pg, [tela, width, height], [relogio, quando]) {
    const ctx = await browser.newContext({ viewport: { width, height }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    try {
        await ctx.addInitScript(() => {
            try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { }
            window.__pulos = [];
            const nome = n => !n ? '?' : (n.id ? '#' + n.id : (n.className && String(n.className).split(' ')[0]) || n.nodeName || '?');
            new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__pulos.push([e.value, (e.sources || []).slice(0, 2).map(s => `${nome(s.node)} ${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)}`).join(', ')]); })
                .observe({ type: 'layout-shift', buffered: true });
        });
        const p = await ctx.newPage();
        await p.route(BLOQUEAR, r => r.abort());
        await p.route('**/assets/lectnex-core.js*', async r => { await new Promise(f => setTimeout(f, ATRASO)); await r.continue().catch(() => { }); });
        await p.clock.install({ time: new Date(quando) });
        await p.goto(`${BASE}/${pg}`, { waitUntil: 'load' });
        await p.clock.runFor(3000); await p.waitForTimeout(1500);
        const pulos = await p.evaluate(() => window.__pulos);
        if (relogio === 'vencimento' && !await p.locator('#lx-roll').isVisible()) return { pg, tela, relogio, cls: NaN, onde: 'o aviso de último pregão (#lx-roll) não apareceu' };
        const cls = pulos.reduce((a, x) => a + x[0], 0), maior = pulos.slice().sort((a, b) => b[0] - a[0])[0];
        return { pg, tela, relogio, cls, onde: maior && maior[0] > 0.01 ? maior[1] : '' };
    } catch (e) {
        return { pg, tela, relogio, cls: NaN, onde: 'não carregou: ' + String(e.message).split('\n')[0] };
    } finally { await ctx.close(); }
}

(async () => {
    const browser = await chromium.launch();
    RELOGIOS.push(await vencimento(browser));
    const fila = []; for (const pg of PAGINAS) for (const t of TELAS) for (const r of RELOGIOS) fila.push([pg, t, r]);
    const res = [];
    await Promise.all(Array.from({ length: AO_MESMO_TEMPO }, async () => { while (fila.length) res.push(await medir(browser, ...fila.shift())); }));
    // Uma medição ruim isolada pode ser só o tempo de carga da máquina: quem passou do limite é medido mais duas vezes e vale a menor.
    for (const r of res.filter(x => !(x.cls <= LIMITE))) for (let i = 0; i < 2 && !(r.cls <= LIMITE); i++) {
        const n = await medir(browser, r.pg, TELAS.find(t => t[0] === r.tela), RELOGIOS.find(t => t[0] === r.relogio));
        if (!Number.isNaN(n.cls) && (Number.isNaN(r.cls) || n.cls < r.cls)) Object.assign(r, n);
    }
    await browser.close();
    const ruins = res.filter(r => !(r.cls <= LIMITE)).sort((a, b) => (b.cls || 9) - (a.cls || 9));
    for (const r of ruins) console.log(`::error title=Pulo ao carregar::${r.pg} (${r.tela}, ${r.relogio}): ${Number.isNaN(r.cls) ? r.onde : `CLS ${r.cls.toFixed(3)}, acima de ${LIMITE} · ${r.onde}`}`);
    const pior = res.filter(r => !Number.isNaN(r.cls)).sort((a, b) => b.cls - a.cls)[0];
    console.log(`### ${ruins.length ? '❌' : '✅'} Pulo ao carregar: ${ruins.length} tela(s) acima de ${LIMITE} · ${res.length} telas (${PAGINAS.length} páginas, celular e computador, ${RELOGIOS.map(r => r[0]).join(', ')})` + (pior ? ` · maior: ${pior.cls.toFixed(3)} em ${pior.pg} (${pior.tela}, ${pior.relogio})` : ''));
    if (process.env.PULO_TUDO) for (const r of res.sort((a, b) => b.cls - a.cls)) console.log(`${r.cls.toFixed(3)}  ${r.pg} · ${r.tela} · ${r.relogio}  ${r.onde}`);
    process.exit(ruins.length ? 1 : 0);
})();
