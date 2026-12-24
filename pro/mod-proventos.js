/* Lectnex PRO · proventos automáticos (24/12/2026).
   Cruza as cotas que a pessoa tinha na data com (pro/calc.js, só com os lançamentos dela) com os proventos anunciados na B3:
   FIIs do IFIX (data/fii-proventos.json) e ações do IBrA (data/acoes-proventos.json). Só o bloco Brasil (R$).
   Regras:
   - tem direito quem fechou a data com com a cota: compras e vendas do próprio dia contam;
   - o lançamento sai com a data de PAGAMENTO, e só quando esse dia chega;
   - a B3 publica o valor bruto; no JCP o imposto na fonte é descontado aqui (17,5% nos pagamentos desde 01/01/2026, LC 224/2025; antes, 15%)
     e entra o valor líquido, como o resto do PRO já trata os proventos;
   - cada parcela tem uma chave própria (tipo|data com|pagamento), gravada na coluna "evento" (migração 0027): o banco recusa a repetida;
   - lançamento digitado ou importado do extrato vale mais que o calculado: a parcela é dada como já lançada;
   - o que a pessoa apagou ou dispensou não volta sozinho; o que ela corrigiu não é mais mexido.
   Tudo aqui é conta: nada é gravado neste arquivo (quem grava é pro.js). */
(function (raiz) {
    'use strict';
    const R2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
    const PROV = ['dividendo', 'jcp', 'rendimento'];
    const irJcp = pag => (pag || '9') >= '2026-01-01' ? 0.175 : 0.15;
    const chave = e => `${e.tipo === 'outro' ? 'outro:' + (e.nome || '') : e.tipo}|${e.com}|${e.pag || ''}`.slice(0, 80);
    const dBR = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—';
    const n = (v, min, max) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });
    const dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
    const perto = (a, b) => Math.abs(a - b) <= Math.max(0.021, Math.abs(b) * 0.02);

    function texto(x) {
        const un = x.fonte === 'fii' ? 'cota' : 'ação';
        return `Automático · B3: R$ ${n(x.e.valor, 2, 6)}${x.ir ? ' bruto' : ''}/${un} × ${n(x.cotas, 0, 4)}${x.ir ? ` · IR ${n(x.aliq * 100, 1, 1)}% (R$ ${n(x.ir, 2, 2)})` : ''} · data com ${dBR(x.e.com)}`.slice(0, 300);
    }

    /* d: { ativos, movs, fundos, acoes, hoje: 'AAAA-MM-DD', apagados?: Set('carteira|ativo|chave'), LXCalc }
       → [{ a, e, cid, cotas, bruto, ir, aliq, total, chave, estado, porque?, mov? }], do pagamento mais novo para o mais antigo.
       estado: lancado (já está no PRO) · lancar (pago, pode entrar) · receber (anunciado, paga depois) · semdata (empresa não marcou o dia)
               · conferir (precisa da pessoa) · apagado (ela tirou) */
    function calcular(d) {
        const out = [], calc = d.LXCalc || raiz.LXCalc, apag = d.apagados || new Set();
        d.ativos.filter(a => (a.classe === 'fii' || a.classe === 'acao') && a.moeda !== 'USD').forEach(a => {
            const cod = String(a.codigo || '').toUpperCase().trim(), fii = a.classe === 'fii', evs = ((fii ? d.fundos : d.acoes) || {})[cod];
            if (!evs || !evs.length) return;
            const movs = d.movs.filter(m => m.ativo_id === a.id), qtds = movs.filter(m => !PROV.includes(m.tipo)); if (!qtds.length) return;
            const primeira = qtds.reduce((x, m) => m.data < x ? m.data : x, '9999');
            const meus = [];
            evs.filter(e => e.com >= primeira).forEach(e => {
                if (e.com > d.hoje) return;   // a posição na data com ainda pode mudar
                const p = calc.posicoes(qtds.filter(m => m.data <= e.com)).get(a.id); if (!p || p.qtd <= 0) return;
                Object.entries(p.porCarteira).filter(([, q]) => q > 1e-9).forEach(([cid, cotas], _i, todas) => {
                    const tipo = fii ? 'rendimento' : e.tipo, ev = Object.assign({}, e, { tipo }), aliq = tipo === 'jcp' ? irJcp(e.pag) : 0;
                    const bruto = R2(cotas * e.valor), ir = R2(bruto * aliq), total = R2(bruto - ir); if (total < 0.01) return;
                    const x = { a, e: ev, cid, cotas, bruto, ir, aliq, total, chave: chave(ev), fonte: fii ? 'fii' : 'acao', so: todas.length === 1 };
                    x.mov = movs.find(m => m.evento === x.chave && m.carteira_id === cid) || null;
                    x.estado = x.mov ? 'lancado' : apag.has(`${cid}|${a.id}|${x.chave}`) ? 'apagado' : !e.pag ? 'semdata' : e.pag > d.hoje ? 'receber' : tipo === 'outro' ? 'conferir' : 'lancar';
                    if (x.estado === 'conferir') x.porque = `a B3 classifica como "${ev.nome || 'outro'}", que tem outra regra de imposto ou de custo`;
                    meus.push(x);
                });
            });
            // lançamentos digitados ou importados (sem chave): dão a parcela como lançada
            const livres = movs.filter(m => PROV.concat('amortizacao').includes(m.tipo) && !m.evento), usado = new Set();
            const vale = (m, x) => (m.carteira_id === x.cid || x.so) && x.e.pag;
            const abertas = () => meus.filter(x => !x.mov && x.e.pag);
            const marca = (x, m) => { x.mov = m; x.estado = 'lancado'; x.manual = true; usado.add(m.id); };
            // 1) o texto traz a data com (lançamentos antigos feitos pelo botão) 2) mesmo valor, até 5 dias do pagamento
            livres.forEach(m => { const x = abertas().find(y => vale(m, y) && (m.observacao || '').includes('data com ' + dBR(y.e.com)) && dias(m.data, y.e.pag) <= 5 && (m.tipo === y.e.tipo || perto(Number(m.valor), y.total))); if (x) marca(x, m); });
            livres.filter(m => !usado.has(m.id)).forEach(m => {
                const c = abertas().filter(y => vale(m, y) && dias(m.data, y.e.pag) <= 5 && (perto(Number(m.valor), y.total) || perto(Number(m.valor), y.bruto))).sort((p, q) => (q.e.tipo === m.tipo) - (p.e.tipo === m.tipo) || dias(m.data, p.e.pag) - dias(m.data, q.e.pag) || Math.abs(m.valor - p.total) - Math.abs(m.valor - q.total))[0];
                if (c) marca(c, m);
            });
            // 3) um lançamento só para tudo o que foi pago no dia 4) mesmo dia com outro valor: uma parcela aberta = é ela; várias = a pessoa confere
            livres.filter(m => !usado.has(m.id)).forEach(m => {
                const g = abertas().filter(y => vale(m, y) && dias(m.data, y.e.pag) <= 5 && y.cid === (y.so ? y.cid : m.carteira_id)); if (!g.length) return;
                const dia = g.filter(y => y.e.pag === g[0].e.pag), soma = k => R2(dia.reduce((s, y) => s + y[k], 0));
                if (dia.length > 1 && (perto(Number(m.valor), soma('total')) || perto(Number(m.valor), soma('bruto')))) return dia.forEach(y => marca(y, m));
                const mesmo = g.filter(y => y.e.pag === m.data);
                if (mesmo.length === 1) return marca(mesmo[0], m);
                // 5) lançamento seu perto da data e com outro valor: pode ser o mesmo. Nunca lança por cima, a pessoa decide
                g.filter(y => y.estado === 'lancar').forEach(y => { y.estado = 'conferir'; y.porque = `você já lançou R$ ${n(m.valor, 2, 2)} em ${dBR(m.data)}: é o mesmo?`; });
            });
            meus.forEach(x => {
                // lançamento automático que ficou diferente da conta de hoje (compra lançada depois, valor corrigido pela B3): só os que ninguém mexeu
                if (x.mov && x.mov.origem === 'automatico' && x.mov.evento === x.chave && Math.abs(Number(x.mov.valor) - x.total) >= 0.005) x.atualizar = true;
                out.push(x);
            });
        });
        return out.sort((x, y) => (y.e.pag || '9999').localeCompare(x.e.pag || '9999') || x.a.codigo.localeCompare(y.a.codigo));
    }

    const registro = x => ({ carteira_id: x.cid, ativo_id: x.a.id, data: x.e.pag, tipo: x.e.tipo === 'outro' ? 'rendimento' : x.e.tipo, valor: x.total, observacao: texto(x), origem: 'automatico', evento: x.chave });

    /* linha de provento do extrato da B3 → o lançamento automático que ela corrige (o extrato vale mais que a conta) */
    function autoDoExtrato(movs, ativoId, r) {
        if (!PROV.includes(r.tipo)) return null;
        return movs.filter(m => m.ativo_id === ativoId && m.origem === 'automatico' && m.evento && dias(m.data, r.data) <= 5 && (m.tipo === r.tipo && Math.abs(m.valor - r.valor) <= Math.max(0.05, r.valor * 0.1) || perto(Number(m.valor), r.valor)))
            .sort((a, b) => Math.abs(a.valor - r.valor) - Math.abs(b.valor - r.valor))[0] || null;
    }

    /* ---------- telas ---------- */
    const TIPO = { dividendo: 'Dividendo', jcp: 'JCP', rendimento: 'Rendimento', outro: 'Outro' };
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const selo = m => m.evento ? (m.origem === 'automatico' ? '<span class="pv-selo">AUTO</span>' : m.origem === 'importacao' ? '<span class="pv-selo ok">EXTRATO</span>' : '<span class="pv-selo ok">CORRIGIDO</span>') : '';

    // liga/desliga, últimos lançados e o que precisa da pessoa. L = calcular(...); o = { ligado, pronto, din, esc, atualizado, vazios }
    function painelHTML(L, o) {
        const conf = L.filter(x => x.estado === 'conferir' || (x.estado === 'lancar' && !o.ligado)), fora = L.filter(x => x.estado === 'apagado'), auto = L.filter(x => x.mov && x.mov.origem === 'automatico').slice(0, 1)[0];
        const linha = x => `<li><div class="pv-l"><b class="mono">${o.esc(x.a.codigo)}</b><span class="small muted">${TIPO[x.e.tipo]} · pago ${dBR(x.e.pag)} · ${n(x.cotas, 0, 4)} × R$ ${n(x.e.valor, 2, 4)}${x.ir ? ' − IR' : ''}${x.estado === 'conferir' && x.porque ? ' · ' + o.esc(x.porque) : ''}</span></div>
            <b class="num pv">${o.din(x.total)}</b>${x.estado === 'conferir' ? `<button type="button" class="btn btn-ghost" data-prov-fora="${o.esc(x.cid + '|' + x.a.id + '|' + x.chave)}" aria-label="Dispensar ${o.esc(x.a.codigo)} pago em ${dBR(x.e.pag)}">Dispensar</button>` : ''}<button type="button" class="btn ${x.estado === 'lancar' ? 'btn-gold' : 'btn-ghost'}" data-prov="${o.esc(x.cid + '|' + x.a.id + '|' + x.chave)}" aria-label="Lançar ${o.esc(x.a.codigo)} pago em ${dBR(x.e.pag)}">Lançar</button></li>`;
        const prontos = conf.filter(x => x.estado === 'lancar');
        return `<div class="panel pv-auto" id="pv-auto"><div class="pv-cab"><div><h2>Lançamento automático</h2>
                <p class="small muted">${!o.pronto ? 'Falta a atualização do banco para ligar.' : o.ligado ? `Ligado. FIIs e ações entram sozinhos no dia do pagamento, pelas cotas que você tinha na data com.${auto ? ` Último: <b>${o.esc(auto.a.codigo)}</b>, <span class="pv">${o.din(Number(auto.mov.valor))}</span> em ${dBR(auto.mov.data)}.` : ''}` : 'Desligado. Os proventos pagos ficam na lista abaixo até você lançar.'}</p></div>
                <label class="pv-chave"><input type="checkbox" role="switch" id="pv-liga" ${o.ligado ? 'checked' : ''} ${o.pronto ? '' : 'disabled'} aria-label="Lançar proventos sozinho"><i aria-hidden="true"></i></label></div>
            ${conf.length ? `<h3>${o.ligado ? 'Precisam de você' : 'Para lançar'} <span class="pill">${conf.length}</span></h3><ul class="pv-lista">${conf.slice(0, 40).map(linha).join('')}</ul>${prontos.length > 1 ? `<button type="button" class="btn btn-ghost" id="pv-todos" style="margin-top:10px">Lançar os ${prontos.length} já pagos</button>` : ''}` : ''}
            ${fora.length ? `<details class="pv-fora"><summary class="small muted">${fora.length} que você apagou ou dispensou</summary><ul class="pv-lista">${fora.map(linha).join('')}</ul></details>` : ''}
            ${o.vazios && o.vazios.length ? `<p class="small muted" style="margin:10px 0 0">Sem lista da B3 para ${o.vazios.map(c => `<b class="mono">${o.esc(c)}</b>`).join(', ')}: lance à mão ou importe o extrato da B3.</p>` : ''}
            <p class="small muted" style="margin:10px 0 0">Valor calculado (B3${o.atualizado ? ', ' + dBR(o.atualizado.slice(0, 10)) : ''}; JCP já sem os 17,5% de imposto). Pode diferir em centavos do extrato da corretora; o extrato da B3 importado em Lançamentos corrige sozinho.</p></div>`;
    }

    // mês a mês: total do mês na linha, e ao abrir cada provento com a origem. movs já filtrados pelo bloco da tela e até hoje.
    function mesesHTML(movs, o) {
        const por = {}; movs.forEach(m => (por[m.data.slice(0, 7)] = por[m.data.slice(0, 7)] || []).push(m));
        const ks = Object.keys(por).sort().reverse().slice(0, 24); if (!ks.length) return '';
        const tot = Object.fromEntries(ks.map(k => [k, R2(por[k].reduce((s, m) => s + Number(m.valor || 0), 0))])), mx = Math.max(...Object.values(tot), 0.01);
        return `<div class="panel" style="margin-top:14px"><h2>Mês a mês <span class="src">TOQUE NO MÊS PARA VER CADA PROVENTO</span></h2><div class="pv-meses">${ks.map((k, i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="pv-mes">${MES[+k.slice(5) - 1]} <span class="muted">${k.slice(0, 4)}</span></span><span class="pv-barra" aria-hidden="true"><i style="width:${(tot[k] / mx * 100).toFixed(1)}%"></i></span><b class="num pv">${o.din(tot[k])}</b></summary>
            <ul class="pv-lista">${por[k].slice().sort((a, b) => b.data.localeCompare(a.data)).map(m => { const a = o.ativo(m.ativo_id) || {}; return `<li><div class="pv-l"><span><b class="mono">${o.esc(a.codigo)}</b> ${selo(m)}</span><span class="small muted">${TIPO[m.tipo]} · ${dBR(m.data)}${m.observacao ? ' · ' + o.esc(m.observacao.replace(/^Automático · /, '')) : ''}</span></div><b class="num pv">${o.din(Number(m.valor || 0))}</b><a class="btn btn-ghost" href="#/movimentacoes?ativo=${m.ativo_id}&editar=${m.id}" aria-label="Corrigir ${o.esc(a.codigo)} de ${dBR(m.data)}">Corrigir</a></li>`; }).join('')}</ul></details>`).join('')}</div></div>`;
    }

    const api = { calcular, registro, chave, texto, autoDoExtrato, painelHTML, mesesHTML, selo, irJcp };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.LXProv = api;
})(typeof window !== 'undefined' ? window : globalThis);
