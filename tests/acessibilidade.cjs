// Guarda de acessibilidade (24/12/2026): passa o axe-core nas páginas principais, no tema claro e no escuro, no celular e no computador.
// Acha texto com pouco contraste, botão e link sem nome, campo sem rótulo e parecidos (WCAG 2.1 A e AA), com avisos em português.
// O que barra a publicação: problema GRAVE (critical ou serious) que NÃO está em tests/acessibilidade_conhecidos.json.
// O que só avisa: problema já conhecido (lista acima), problema leve (moderate ou minor) e página que não abriu (quem barra isso é o smoke.cjs).
// Assinatura de um problema = regra + bloco da página + etiqueta e classes do elemento, sem o texto. Por isso notícia ou cotação nova não vira "problema novo".
// Uso: servir a pasta do site e rodar `node tests/acessibilidade.cjs [http://localhost:8766]`.
//   --gravar     refaz a lista de conhecidos com o que existe agora (só depois de decidir que o problema pode esperar)
//   AXE_JSON=x   grava todos os achados em x, para análise
//   AXE_PAGINAS=a,b  testa só essas páginas
//   AXE_HORA=x   troca o horário simulado (ex.: 2026-12-28T07:50:00-03:00)
// O relógio é sempre 11h30 do próximo dia útil (pregão aberto), para o resultado não depender da hora em que alguém publica.
const { chromium } = require('playwright');
const fs = require('node:fs');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PT = require('axe-core/locales/pt_BR.json');
const args = process.argv.slice(2), GRAVAR = args.includes('--gravar');
const BASE = (args.find(a => /^http/.test(a)) || 'http://localhost:8766').replace(/\/$/, '') + '/';
const LISTA = 'tests/acessibilidade_conhecidos.json';
const PAGINAS = ['index.html', 'hoje.html', 'manchetes.html', 'revisao-payroll.html', 'revisao-cpi.html', 'revisao-ipca.html', 'revisao-fed.html', 'macro.html', 'macro.html#juros', 'macro.html#regimes', 'futuros.html', 'risco-diario.html#risco', 'risco-diario.html#diario', 'risco-diario.html#plano', 'acoes.html', 'acoes.html#donos', 'acoes.html#insiders', 'acoes.html#opcoes', 'acoes.html#fluxo', 'ferramentas.html', 'ferramentas.html#busca', 'ferramentas.html?tab=trade', 'ferramentas.html?tab=proventos', 'ferramentas.html?tab=valuation', 'ferramentas.html?tab=rf', 'glossario.html', 'hoje.html', 'manchetes.html', 'copom.html',
    'comece.html', 'status.html', 'sobre.html', 'calculadora-ir-day-trade.html', 'acoes/petr4.html', 'glossario/rolagem.html', 'semana/index.html', 'leitura/index.html'].filter(f => fs.existsSync(f.split(/[#?]/)[0]) && (!process.env.AXE_PAGINAS || process.env.AXE_PAGINAS.split(',').includes(f)));
const TELAS = [['celular', 390, 844], ['computador', 1280, 900]], TEMAS = ['claro', 'escuro'];
const diaUtil = () => { const d = new Date(Date.now() - 3 * 36e5); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() % 6 === 0); return d.toISOString().slice(0, 10); };
const QUANDO = new Date(process.env.AXE_HORA || `${diaUtil()}T11:30:00-03:00`);
const AO_MESMO_TEMPO = 8;  // a maior parte do tempo é espera de carregamento, então cabem 8 nas 4 CPUs do GitHub
const BLOQUEAR = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|t\.me|instagram|tiktok|x\.com)/;
const GRAVE = ['critical', 'serious'], NIVEL = { critical: 'crítico', serious: 'sério', moderate: 'moderado', minor: 'leve' };

async function analisar(browser, pg, [tela, width, height], tema) {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: tema === 'escuro' ? 'dark' : 'light', reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', bypassCSP: true });
    try {
        await ctx.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema === 'escuro' ? 'dark' : 'light');
        const p = await ctx.newPage();
        await p.route(BLOQUEAR, r => r.abort());
        await p.clock.install({ time: QUANDO });
        const resp = await p.goto(BASE + pg, { waitUntil: 'load', timeout: 30000 });
        if (!resp || resp.status() >= 400) throw new Error(`HTTP ${resp && resp.status()}`);
        // passa pela página inteira para acordar o que só aparece ao rolar, e volta ao topo
        await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } window.scrollTo(0, 0); });
        if (pg.endsWith('#busca')) await p.evaluate(() => LX.openPalette());   // a janela da busca aberta
        await p.waitForTimeout(1800);
        if ((await p.evaluate(() => document.documentElement.classList.contains('dark'))) !== (tema === 'escuro')) throw new Error(`a página não abriu no tema ${tema}`);
        await p.evaluate(AXE);
        return await p.evaluate(async locale => {
            axe.configure({ locale });
            const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'], resultTypes: ['violations'], elementRef: true, iframes: false });
            const nome = el => el.tagName.toLowerCase() + [...el.classList].sort().map(c => '.' + c).join('');
            return r.violations.flatMap(v => v.nodes.map(n => {
                const el = n.element, d = (n.any[0] && n.any[0].data) || {}, bloco = el.parentElement && el.parentElement.closest('[id]');
                return { regra: v.id, nivel: n.impact || v.impact, ajuda: v.help, el: nome(el), bloco: bloco ? '#' + bloco.id.replace(/\d+/g, 'N') : '', texto: (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60),
                    cor: d.fgColor ? `${d.fgColor} sobre ${d.bgColor}, contraste ${d.contrastRatio} (mínimo ${d.expectedContrastRatio})` : '', html: el.outerHTML.slice(0, 160) };
            }));
        }, PT);
    } finally { await ctx.close(); }
}

(async () => {
    const inicio = Date.now(), fila = [], achados = [], semAbrir = [];
    for (const pg of PAGINAS) for (const t of TELAS) for (const tema of TEMAS) fila.push([pg, t, tema]);
    const total = fila.length, browser = await chromium.launch();
    await Promise.all(Array.from({ length: AO_MESMO_TEMPO }, async () => {
        for (let x; (x = fila.shift());) {
            const [pg, t, tema] = x, onde = `${pg} · ${t[0]} · ${tema}`;
            try { for (const a of await analisar(browser, pg, t, tema)) achados.push({ pg, tela: t[0], tema, ...a }); }
            catch (e) { semAbrir.push(onde); console.log(`::warning title=Acessibilidade::${onde}: não deu para analisar (${e.message.split('\n')[0]})`); }
        }
    }));
    await browser.close();
    if (process.env.AXE_JSON) fs.writeFileSync(process.env.AXE_JSON, JSON.stringify(achados));

    const grupos = new Map();
    for (const a of achados) {
        const id = `${a.regra} | ${a.bloco} ${a.el}`;
        if (!grupos.has(id)) grupos.set(id, { ...a, id, vezes: 0, onde: new Set(), temas: new Set(), telas: new Set() });
        const g = grupos.get(id); g.vezes++; g.onde.add(a.pg); g.temas.add(a.tema); g.telas.add(a.tela);
    }
    const lista = [...grupos.values()].sort((a, b) => b.vezes - a.vezes), graves = lista.filter(g => GRAVE.includes(g.nivel));
    if (GRAVAR) {
        fs.writeFileSync(LISTA, JSON.stringify({ leia: 'Problemas graves de acessibilidade que já existiam. O teste avisa, mas não barra. Ao corrigir, apague a linha.', conhecidos: graves.map(g => g.id).sort() }, null, 1) + '\n');
        console.log(`Lista de conhecidos regravada com ${graves.length} problema(s).`);
    }
    const conhecidos = new Set(fs.existsSync(LISTA) ? JSON.parse(fs.readFileSync(LISTA, 'utf8')).conhecidos : []);
    const novos = graves.filter(g => !conhecidos.has(g.id)), velhos = graves.length - novos.length, leves = lista.length - graves.length;
    const linha = g => `${NIVEL[g.nivel]}: ${g.ajuda} · "${g.texto || g.html}" em ${[...g.onde].slice(0, 3).join(', ')}${g.onde.size > 3 ? ` e mais ${g.onde.size - 3}` : ''} (${[...g.temas].join(' e ')}; ${[...g.telas].join(' e ')})${g.cor ? ` · ${g.cor}` : ''} · ${g.bloco} ${g.el.slice(0, 140)}`;
    for (const g of novos) console.log(`::error title=Acessibilidade::${linha(g)}`);
    const seg = Math.round((Date.now() - inicio) / 1000);
    const resumo = `### ${novos.length ? '❌' : '✅'} Acessibilidade: ${novos.length} problema(s) grave(s) novo(s) · ${velhos} já conhecido(s) · ${leves} leve(s) · ${total - semAbrir.length} de ${total} telas em ${seg} s\n${novos.map(g => `\n- ${linha(g)}`).join('')}\n`;
    console.log(resumo);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, resumo);
    // se nada abriu, o teste não testou nada: isso é falha, não sucesso
    process.exit(novos.length || semAbrir.length === total ? 1 : 0);
})().catch(e => { console.log('::error title=Acessibilidade::' + e.message); process.exit(1); });
