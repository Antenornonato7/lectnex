/* Lectnex PRO · Agenda e juros (tela "macro"): a semana com o que saiu, o esperado e o anterior, como o Ibovespa e o dólar reagiram das outras
   vezes, vencimentos do WIN e do WDO, feriados da B3 e Copom. Embaixo, os blocos de juros que já existiam (Selic, Focus, Copom e curva).
   Dados: data/semana/<segunda>.json e data/calendario.json (agenda do site), data/reacoes.json (reações medidas) e pro/pregao.js (vencimentos e feriados). */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [], U = window.LXPRO_MAPA, DIA = 864e5;
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const ms = d => Date.parse(d + 'T12:00:00Z'), iso = t => new Date(t).toISOString().slice(0, 10), mais = (d, n) => iso(ms(d) + n * DIA);
    const segunda = d => mais(d, -((new Date(ms(d)).getUTCDay() + 6) % 7)), SEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], PAIS = { BR: 'Brasil', US: 'EUA', CN: 'China', EU: 'Zona do euro', EZ: 'Zona do euro', GB: 'Reino Unido', UK: 'Reino Unido', JP: 'Japão', DE: 'Alemanha' };
    const minutos = h => { const m = String(h || '').match(/^(\d{1,2})h(\d{2})?/); return m ? +m[1] * 60 + +(m[2] || 0) : null; };
    const FIL = [['tudo', 'Tudo'], ['mexe', 'Só o que mexe'], ['BR', 'Brasil'], ['US', 'EUA'], ['datas', 'Vencimentos e feriados']], fixo = e => /^(vencimento|feriado|copom)/.test(e.tipo || '') || e.fixo;
    // datas que não dependem de ninguém publicar: vencimentos, feriados da B3 e Copom
    function datasFixas(de, ate, copom) {
        const P = window.LXPregao, L = [], tem = (d, t) => L.some(e => e.data === d && e.tipo === t);
        for (let d = de; d <= ate; d = mais(d, 1)) {
            const w = new Date(ms(d)).getUTCDay(), f = P.feriado(d); if (f && w && w !== 6) L.push({ data: d, hora: 'dia todo', pais: 'BR', evento: `B3 fechada: ${f}`, importancia: 2, tipo: 'feriado', fixo: 1 });
            const s = P.sessao(d); if (s && s.especial) L.push({ data: d, hora: P.hora(s.abreFut), pais: 'BR', evento: `Pregão começa mais tarde: ${s.especial}`, importancia: 2, tipo: 'feriado', fixo: 1 });
            const v = P.vencimentoWin(d); if (v && !tem(d, 'vencimento-win')) L.push({ data: d, hora: P.hora(v.fecha), pais: 'BR', evento: `Vence o ${v.cod} (negocia até as ${P.hora(v.fecha)})`, importancia: 2, tipo: 'vencimento-win', fixo: 1 });
            const c = P.contratos(mais(d, -1) + 'T12:00:00-03:00').wdo; if (P.temPregao(d) && c && c.v === d) L.push({ data: d, hora: 'dia todo', pais: 'BR', evento: `Vence o WDO${c.c} (último pregão foi ${U.dm(c.ultimo)})`, importancia: 2, tipo: 'vencimento-wdo', fixo: 1 });
            if (copom.includes(d)) L.push({ data: d, hora: '18h30', pais: 'BR', evento: 'Decisão do Copom sobre a Selic', importancia: 3, tipo: 'copom', fixo: 1 });
        }
        return L;
    }
    async function semana(ctx, seg, cal, copom) {
        const c = ctx.cache.agS = ctx.cache.agS || {}; if (!(seg in c)) c[seg] = await pub('semana/' + seg);
        const fim = mais(seg, 6), dentro = e => e.data >= seg && e.data <= fim, k = e => e.data + '|' + (e.tipo || e.evento), m = new Map(), F = datasFixas(seg, fim, copom);
        ((c[seg] && c[seg].eventos) || []).filter(dentro).forEach(e => m.set(k(e) + '|' + e.hora, e));
        ((cal && cal.eventos) || []).filter(dentro).forEach(e => m.set(k(e) + '|' + e.hora, e));   // o calendário do dia tem o que acabou de sair
        const L = [...m.values()], ja = new Set(L.map(k)); F.forEach(e => { if (!ja.has(k(e)) && !(e.tipo === 'feriado' && L.some(x => x.data === e.data && /feriado/.test(x.tipo || '')))) L.push(e); });
        return { L: L.sort((a, b) => a.data.localeCompare(b.data) || (minutos(a.hora) ?? -1) - (minutos(b.hora) ?? -1) || b.importancia - a.importancia), publicado: !!(c[seg] && (c[seg].eventos || []).length) || ((cal && cal.eventos) || []).some(dentro) };
    }
    // número do dado em poucas letras; quando o que saiu é um texto, a linha diz para abrir
    const curto = (ctx, s) => { if (s == null || s === '') return '—'; const t = String(s).replace(/ \(.*$/, '').replace(/^déficit de /, '−').replace(/^superávit de /, '+').replace(/^taxa de /, '').split(/[;,] |,? cauda| e (?=\d)|: (?=[A-ZÀ-Ú])/)[0].trim(); return t.length <= 18 && /\d/.test(t) ? ctx.esc(t) : '<em>ver texto</em>'; };
    const LUGAR = /^(Zona do euro|Reino Unido|Japão|China|EUA|Brasil|Alemanha|França|Argentina|México|Índia)$/i;
    const nomeEv = e => { const [a, ...r] = String(e.evento).split(' — '), n = /^feriado/.test(e.tipo || '') ? String(e.evento) : LUGAR.test(a) && r.length ? r[0].charAt(0).toUpperCase() + r[0].slice(1) : a; return n.replace(/ \((IBGE|FGV|BC|BCB|BLS|ISM|Fed|MTE|Secex)\)/, ''); };
    const imp = n => `<span class="fx-imp n${n}" role="img" aria-label="importância ${n} de 3"><i></i><i></i><i></i></span>`;
    function linha(ctx, e, R, H) {
        const reg = R.filter(r => r.tipo === e.tipo && r.win != null), hojeR = R.find(r => r.data === e.data && r.tipo === e.tipo && (r.win != null || r.wdo != null)), antes = reg.filter(r => r.data < e.data), m = minutos(e.hora), passou = e.data < H.iso || (e.data === H.iso && m != null && m <= H.min);
        const loc = m != null && !H.br ? new Date(Date.parse(`${e.data}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00-03:00`)).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
        const val = (n, v, c) => `<span class="v ${c}" data-r="${n}">${v}</span>`, rea = hojeR ? `<span class="${U.cl(hojeR.win)}">${U.sg(ctx, hojeR.win)}</span>${hojeR.win_abertura ? ' na abertura' : hojeR.janela ? ' em 1 h' : ' em 30 min'}` : fixo(e) && !reg.length ? '' : antes.length > 1 ? `±${ctx.num(antes.reduce((a, r) => a + Math.abs(r.win), 0) / antes.length, 2)}% em ${antes.length} vezes` : '<span class="muted fx-sh">sem histórico</span>';
        const nada = !e.resultado && !e.consenso && !e.anterior && !passou, cab = `<span class="h num">${ctx.esc(e.hora === 'dia todo' ? 'dia' : e.hora || '')}${loc ? `<small>${loc} aí</small>` : ''}</span><span class="n">${imp(e.importancia || 1)}${ctx.esc(nomeEv(e))} <small>${PAIS[e.pais] || ctx.esc(e.pais || '')}</small></span>${e.fixo || (!e.resultado && !e.consenso && !e.anterior && fixo(e)) ? '<span class="v"></span><span class="v"></span><span class="v"></span>' : nada ? '<span class="v"></span><span class="v"></span><span class="v"></span>' : val('Saiu', e.resultado ? `<b>${curto(ctx, e.resultado)}</b>` : passou ? '<i>aguardando</i>' : '—', '') + val('Esperado', curto(ctx, e.consenso), 'muted') + val('Anterior', curto(ctx, e.anterior), 'muted')}<span class="r">${rea}</span>`;
        const det = [e.resultado && `<p><b>Saiu:</b> ${ctx.esc(e.resultado)}</p>`, e.consenso && `<p><b>Esperado:</b> ${ctx.esc(e.consenso)}</p>`, e.anterior && `<p><b>Anterior:</b> ${ctx.esc(e.anterior)}</p>`, e.nota && `<p>${ctx.esc(e.nota)}</p>`,
            antes.length ? `<table><thead><tr><th>Outras vezes</th><th>Veio</th><th class="r">Ibovespa</th><th class="r">Dólar</th></tr></thead><tbody>${antes.slice().sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6).map(r => `<tr><td class="num">${ctx.dBR(r.data)}</td><td class="small">${ctx.esc(r.surpresa ? { acima: 'acima do esperado', abaixo: 'abaixo do esperado', 'em linha': 'como esperado' }[r.surpresa] || r.surpresa : '—')}</td><td class="r num ${U.cl(r.win)}">${U.sg(ctx, r.win)}</td><td class="r num ${U.cl(r.wdo)}">${U.sg(ctx, r.wdo)}</td></tr>`).join('')}</tbody></table>` : ''].filter(Boolean).join('');
        const cls = `fx-ev${passou && !hojeR && !e.resultado ? ' foi' : ''}`;
        return det ? `<details class="fx-evd"><summary class="${cls}">${cab}</summary><div class="fx-det small">${det}</div></details>` : `<div class="${cls}">${cab}</div>`;
    }
    function mexe(ctx, R) {
        const N = [['payroll', 'Emprego dos EUA (payroll)'], ['cpi-eua', 'Inflação dos EUA (CPI)'], ['fomc', 'Decisão do Fed'], ['copom', 'Copom'], ['ipca', 'IPCA']], md = (k, f) => { const L = R.filter(r => r.tipo === k && r[f] != null).map(r => Math.abs(r[f])); return L.length ? { m: L.reduce((a, b) => a + b, 0) / L.length, n: L.length } : null; };
        const L = N.map(([k, n]) => ({ n, w: md(k, 'win'), d: md(k, 'wdo') })).filter(x => x.w).sort((a, b) => b.w.m - a.w.m); if (!L.length) return '';
        const mx = Math.max(...L.flatMap(x => [x.w.m, x.d ? x.d.m : 0]));
        return `<section class="panel">${U.h2('Quanto cada dado mexe', 'média')}${L.map(x => `<div class="fx-mx"><div>${x.n} <small class="muted">${x.w.n} vezes</small></div>${[['Ibovespa', x.w, '--pro-primary, var(--gold)'], ['Dólar', x.d, '--pro-info, #5B9DFF']].filter(z => z[1]).map(([n, v, k]) => `<div class="fx-set fx-mxl"><span>${n}</span><span class="bx"><i style="width:${(v.m / mx * 100).toFixed(1)}%;background:var(${k})"></i></span><b class="num">${ctx.num(v.m, 2)}%</b></div>`).join('')}</div>`).join('')}<p class="small muted fx-n">Tamanho médio do movimento, para cima ou para baixo, logo depois do dado: 30 minutos, ou 1 hora antes de setembro de 2026. WIN pelo Ibovespa e WDO pelo dólar à vista. Mede o passado, não prevê o próximo.</p></section>`;
    }
    function proximas(ctx, hoje, copom) {
        const P = window.LXPregao, C = P.contratos(), f = (() => { for (let d = mais(hoje, 1), i = 0; i < 200; d = mais(d, 1), i++) { const w = new Date(ms(d)).getUTCDay(); if (w && w !== 6 && P.feriado(d)) return [d, P.feriado(d)]; } })(), cp = copom.find(d => d >= hoje), falta = d => { const n = Math.round((ms(d) - ms(hoje)) / DIA); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`; };
        const L = [[C.wdo && C.wdo.v, C.wdo && `Vence o WDO${C.wdo.c}`], [C.win && C.win.v, C.win && `Vence o WIN${C.win.c}`], [cp, 'Decisão do Copom'], f ? [f[0], `B3 fechada: ${f[1]}`] : []].filter(x => x[0]).sort((a, b) => a[0].localeCompare(b[0]));
        return `<section class="panel">${U.h2('Próximas datas')}${L.map(([d, n]) => `<div class="fx-kv"><span>${n}</span><b>${U.dm(d)} <small class="muted">${falta(d)}</small></b></div>`).join('')}</section>`;
    }
    MODS.push({
        id: 'macro',
        async html(ctx) {
            const [cal, rea, cc] = await Promise.all([pub('calendario'), pub('reacoes'), pub('copom-calendario')]), hoje = ctx.hoje(), M = window.LXPRO_MERCADO;
            const E = ctx.cache.ag = ctx.cache.ag || { seg: null, f: 'tudo' }; ctx.cache.agD = { cal, R: (rea && rea.registros) || [], copom: M.copomDatas(cc), hoje };
            // no fim de semana, abre já na semana que vem
            if (!E.seg || E.dia !== hoje) { const w = new Date(ms(hoje)).getUTCDay(); E.seg = segunda(w === 0 || w === 6 ? mais(hoje, 2) : hoje); E.dia = hoje; E.base = E.seg; }
            return `<div class="page-h"><h1>Mercado<span class="dot">·</span><em>Agenda e juros</em></h1></div><div class="fx" id="fx-ag"><div class="fx-bar"><div class="seg fx-sem" role="group" aria-label="Semana"><button type="button" data-sem="-1" aria-label="Semana anterior">‹</button><button type="button" data-sem="0" id="ag-sem"></button><button type="button" data-sem="1" aria-label="Próxima semana">›</button></div><div class="fx-chips" role="group" aria-label="O que mostrar">${FIL.map(([k, t]) => `<button type="button" class="fx-chip ${E.f === k ? 'on' : ''}" data-f="${k}" aria-pressed="${E.f === k}">${t}</button>`).join('')}</div></div>
                <div class="fx-2"><section class="panel" id="ag-lista"><div class="sk sk-alto"></div></section><div class="fx">${proximas(ctx, hoje, ctx.cache.agD.copom)}${mexe(ctx, ctx.cache.agD.R)}</div></div>
                <div id="ag-macro"><div class="sk sk-alto"></div></div></div>`;
        },
        ligar(ctx) {
            const raiz = ctx.$('fx-ag'), D = ctx.cache.agD, E = ctx.cache.ag, el = ctx.$('ag-lista'); if (!raiz || !D) return;
            const H = Object.assign(window.LXPregao.agora(), { br: new Date().getTimezoneOffset() === 180 });
            const des = async () => {
                const seg = E.seg, S = await semana(ctx, seg, D.cal, D.copom); if (!raiz.isConnected || seg !== E.seg) return;
                ctx.$('ag-sem').textContent = seg === E.base ? 'Esta semana' : `${U.dm(seg)} a ${U.dm(mais(seg, 4))}`;
                const L = S.L.filter(e => E.f === 'tudo' || (E.f === 'mexe' ? (e.importancia || 1) >= 2 : E.f === 'datas' ? fixo(e) : e.pais === E.f)), dias = [...new Set(L.map(e => e.data))];
                el.innerHTML = `<div class="fx-ev cab"><span>Hora</span><span>O que sai</span><span class="v">Saiu</span><span class="v">Esperado</span><span class="v">Anterior</span><span class="r">Ibovespa depois</span></div>${dias.map(d => `<h3 class="fx-dia ${d === D.hoje ? 'hoje' : ''}">${d === D.hoje ? 'Hoje, ' + SEM[new Date(ms(d)).getUTCDay()].toLowerCase() : SEM[new Date(ms(d)).getUTCDay()]} ${U.dm(d)}</h3>${L.filter(e => e.data === d).map(e => linha(ctx, e, D.R, H)).join('')}`).join('') || `<div class="empty">Nada com este filtro nesta semana.</div>`}<p class="small muted fx-n">${S.publicado ? 'Horário de Brasília. Toque em uma linha para ver o texto inteiro e as últimas vezes.' : 'A lista de dados desta semana ainda não foi publicada. Por enquanto, só as datas fixas: vencimentos, feriados da B3 e Copom.'}</p>`;
            };
            des();
            raiz.addEventListener('click', e => {
                const s = e.target.closest('[data-sem]'); if (s) { const n = +s.dataset.sem; E.seg = n ? mais(E.seg, 7 * n) : E.base; return des(); }
                const f = e.target.closest('[data-f]'); if (!f) return; E.f = f.dataset.f; raiz.querySelectorAll('[data-f]').forEach(x => { x.classList.toggle('on', x === f); x.setAttribute('aria-pressed', x === f); }); des();
            });
            const mb = ctx.$('ag-macro'); window.LXPRO_MERCADO.macroBlocos(ctx).then(h => { if (mb.isConnected) mb.innerHTML = h; }).catch(e => { mb.innerHTML = `<div class="panel"><p class="small muted">Selic, Focus e curva não carregaram: ${ctx.esc(e.message || e)}.</p></div>`; });
        }
    });
    window.LXPRO_AGENDA = { datasFixas, segunda, minutos };
})();
