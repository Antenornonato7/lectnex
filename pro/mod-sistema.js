/* Lectnex PRO · Sistema: Backups (exportar e restaurar tudo) e Central de alertas (calculada no próprio terminal).
   Nada sai do navegador sem você clicar: o backup é um arquivo baixado no seu aparelho. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const TABELAS = [['pro_carteiras', 'Carteiras'], ['pro_ativos', 'Ativos'], ['pro_movimentacoes', 'Movimentações'], ['pro_trades', 'Diário operacional']];

    async function lerTudo(ctx, t) {
        const out = []; for (let i = 0; ; i += 1000) {
            const { data, error } = await ctx.sb.from(t).select('*').range(i, i + 999);
            if (error) throw new Error(`${t}: ${error.message}`); out.push(...(data || [])); if (!data || data.length < 1000) break;
        } return out;
    }
    function baixar(nome, conteudo, tipo) {
        const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo })), a = document.createElement('a');
        a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    const csv = (cab, linhas) => '﻿' + [cab, ...linhas].map(l => l.map(v => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');


    /* ---------- planilha Excel (.xlsx) sem biblioteca: zip "store" + CRC32, planilhas com strings inline, datas e números formatados ---------- */
    const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    function zipStore(arqs) {   // arqs: [{nome, txt}]
        const enc = new TextEncoder(), partes = [], centrais = []; let off = 0;
        const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
        arqs.forEach(({ nome, txt }) => {
            const n = enc.encode(nome), d = enc.encode(txt), c = crc32(d);
            const loc = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)]);
            partes.push(loc, n, d);
            centrais.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), n);
            off += loc.length + n.length + d.length;
        });
        const tamC = centrais.reduce((a, b) => a + b.length, 0);
        const fim = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(arqs.length), ...u16(arqs.length), ...u32(tamC), ...u32(off), ...u16(0)]);
        return new Blob([...partes, ...centrais, fim], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    const xesc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const colL = i => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
    const serial = d => (Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5;
    // colunas: [titulo, tipo('t' texto | 'n' número | 'd' data | 'm' dinheiro | 'b' sim/não), largura]
    function planilha(cols, linhas) {
        const cel = (v, tp, r, c) => { const ref = colL(c) + r; if (v == null || v === '') return '';
            if (tp === 'd' && /^\d{4}-\d{2}-\d{2}/.test(v)) return `<c r="${ref}" s="2"><v>${serial(String(v))}</v></c>`;
            if ((tp === 'n' || tp === 'm') && isFinite(Number(v))) return `<c r="${ref}" s="${tp === 'm' ? 3 : 4}"><v>${Number(v)}</v></c>`;
            if (tp === 'b') v = v === true ? 'sim' : v === false ? 'não' : v;
            return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`; };
        const cab = `<row r="1">${cols.map(([t], c) => `<c r="${colL(c)}1" t="inlineStr" s="1"><is><t>${xesc(t)}</t></is></c>`).join('')}</row>`;
        const corpo = linhas.map((l, i) => `<row r="${i + 2}">${l.map((v, c) => cel(v, cols[c][1], i + 2, c)).join('')}</row>`).join('');
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols.map(([, , w], c) => `<col min="${c + 1}" max="${c + 1}" width="${w || 14}" customWidth="1"/>`).join('')}</cols><sheetData>${cab}${corpo}</sheetData>${linhas.length ? `<autoFilter ref="A1:${colL(cols.length - 1)}${linhas.length + 1}"/>` : ''}</worksheet>`;
    }
    function xlsx(abas) {   // abas: [{nome, cols, linhas}]
        const A = abas.map((a, i) => ({ ...a, i: i + 1, nome: a.nome.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31) }));
        return zipStore([
            { nome: '[Content_Types].xml', txt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${A.map(a => `<Override PartName="/xl/worksheets/sheet${a.i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
            { nome: '_rels/.rels', txt: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
            { nome: 'xl/workbook.xml', txt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${A.map(a => `<sheet name="${xesc(a.nome)}" sheetId="${a.i}" r:id="rId${a.i}"/>`).join('')}</sheets></workbook>` },
            { nome: 'xl/_rels/workbook.xml.rels', txt: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${A.map(a => `<Relationship Id="rId${a.i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${a.i}.xml"/>`).join('')}<Relationship Id="rId${A.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
            { nome: 'xl/styles.xml', txt: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0C1A2A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
            ...A.map(a => ({ nome: `xl/worksheets/sheet${a.i}.xml`, txt: planilha(a.cols, a.linhas) }))]);
    }
    async function montarPlanilha(ctx) {
        const [mv, at, ca, tr] = await Promise.all(['pro_movimentacoes', 'pro_ativos', 'pro_carteiras', 'pro_trades'].map(t => lerTudo(ctx, t)));
        const A = Object.fromEntries(at.map(x => [x.id, x])), C = Object.fromEntries(ca.map(x => [x.id, x]));
        const pos = window.LXCalc.posicoes(mv), R = ctx.resumoPat ? ctx.resumoPat() : null, val = {};
        if (R) R.linhas.forEach(l => { val[l.a.id] = l.val; });
        const liq = t => (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos - (Number(t.custos) || 0);
        const PROV = ['dividendo', 'jcp', 'rendimento'];
        return xlsx([
            { nome: 'Posições', cols: [['Ativo', 't', 14], ['Nome', 't', 30], ['Classe', 't', 16], ['Moeda', 't', 8], ['Quantidade', 'n', 14], ['Preço médio', 'm', 14], ['Custo', 'm', 16], ['Valor hoje (R$)', 'm', 16]],
                linhas: [...pos.entries()].filter(([, p]) => p.qtd > 0).map(([id, p]) => { const a = A[id] || {}; return [a.codigo, a.nome, a.classe, a.moeda, p.qtd, p.pm, p.custo, val[id] != null ? Math.round(val[id] * 100) / 100 : null]; }).sort((x, y) => (y[7] || 0) - (x[7] || 0)) },
            { nome: 'Movimentações', cols: [['Data', 'd', 12], ['Carteira', 't', 16], ['Ativo', 't', 14], ['Classe', 't', 14], ['Tipo', 't', 16], ['Quantidade', 'n', 12], ['Preço', 'm', 12], ['Valor', 'm', 14], ['Taxas', 'm', 10], ['Fator', 'n', 8], ['Observação', 't', 30]],
                linhas: mv.slice().sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, (C[x.carteira_id] || {}).nome, (A[x.ativo_id] || {}).codigo, (A[x.ativo_id] || {}).classe, x.tipo, x.quantidade, x.preco, x.valor, x.taxas, x.fator, x.observacao]) },
            { nome: 'Proventos', cols: [['Data', 'd', 12], ['Ativo', 't', 14], ['Tipo', 't', 12], ['Valor', 'm', 14]],
                linhas: mv.filter(x => PROV.includes(x.tipo)).sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, (A[x.ativo_id] || {}).codigo, x.tipo, x.valor]) },
            { nome: 'Ativos', cols: [['Código', 't', 14], ['Nome', 't', 30], ['Classe', 't', 14], ['Moeda', 't', 8], ['Indexador', 't', 10], ['Taxa', 'n', 10], ['Vencimento', 'd', 12], ['CNPJ do fundo', 't', 18]],
                linhas: at.map(a => [a.codigo, a.nome, a.classe, a.moeda, a.rf_indexador, a.rf_taxa, a.rf_vencimento, a.cnpj_fundo]) },
            { nome: 'Diário de trades', cols: [['Data', 'd', 12], ['Entrada', 't', 9], ['Saída', 't', 9], ['Ativo', 't', 9], ['Direção', 't', 9], ['Contratos', 'n', 10], ['Preço entrada', 'n', 13], ['Preço saída', 'n', 13], ['Stop', 'n', 10], ['Alvo', 'n', 10], ['Custos', 'm', 10], ['Resultado líquido', 'm', 16], ['Estratégia', 't', 18], ['Regras ok', 'b', 10], ['Nota', 't', 30]],
                linhas: tr.slice().sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, (x.hora_entrada || '').slice(0, 5), (x.hora_saida || '').slice(0, 5), x.ativo, x.direcao, x.contratos, x.entrada, x.saida, x.stop, x.alvo, x.custos, Math.round(liq(x) * 100) / 100, x.estrategia, x.regras_ok, x.nota]) },
            { nome: 'Carteiras', cols: [['Nome', 't', 24], ['Instituição', 't', 24]], linhas: ca.map(c => [c.nome, c.instituicao]) }]);
    }
    /* ---------- Backups ---------- */
    MODS.push({
        id: 'backups',
        html(ctx) {
            const ult = ctx.PREFS.ultimoBackup;
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Backups</em></h1></div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Exportar <span class="src">${ult ? 'ÚLTIMO: ' + ctx.dBR(ult) : 'NUNCA EXPORTADO'}</span></h2>
                <p>Baixa um arquivo com <b>tudo</b>: carteiras, ativos, movimentações, diário operacional e preferências (favoritos, regras de risco, alertas). Guarde em lugar seguro: o arquivo tem os seus valores.</p>
                <button class="btn btn-gold" id="bk-json" type="button">Baixar backup completo (.json)</button>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-ghost" id="bk-xlsx" type="button">Planilha completa (.xlsx)</button><button class="btn btn-ghost" id="bk-csv-mov" type="button">Movimentações (.csv)</button><button class="btn btn-ghost" id="bk-csv-tr" type="button">Diário (.csv)</button></div>
                <div id="bk-msg" style="margin-top:10px"></div>
                <p class="small muted" style="margin:10px 0 0">A planilha .xlsx traz 6 abas (Posições, Movimentações, Proventos, Ativos, Diário de trades e Carteiras) com datas e valores já formatados. O CSV abre no Excel e no Google Planilhas (separador ponto e vírgula). O banco já guarda o histórico de alterações; este arquivo é a sua cópia fora dele.</p></div>
            <div class="panel"><h2>Restaurar</h2>
                <p>Escolha um backup .json do Lectnex PRO. Primeiro aparece uma prévia; nada é gravado antes de você confirmar. A restauração <b>só adiciona o que falta</b> (o que já existe com o mesmo identificador fica como está).</p>
                <input id="bk-file" type="file" accept="application/json,.json" style="margin-top:6px">
                <div id="bk-prev" style="margin-top:10px"></div></div>
            </div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, msg = h => { $('bk-msg').innerHTML = h; };
            const hoje = ctx.hoje();
            $('bk-json').onclick = async () => {
                try {
                    msg('<p class="muted small">Lendo o banco…</p>');
                    const tabelas = {}; for (const [t] of TABELAS) tabelas[t] = await lerTudo(ctx, t);
                    const prefs = Object.assign({}, ctx.PREFS); delete prefs.ultimoBackup;
                    baixar(`lectnex-pro-backup-${hoje}.json`, JSON.stringify({ app: 'Lectnex PRO', formato: 1, gerado_em: new Date().toISOString(), tabelas, prefs }, null, 1), 'application/json');
                    ctx.PREFS.ultimoBackup = hoje; ctx.salvarPrefs(); if (ctx.contarAlertas) ctx.contarAlertas();
                    msg(`<div class="note">Backup baixado: ${TABELAS.map(([t, n]) => `${tabelas[t].length} ${n.toLowerCase()}`).join(' · ')}.</div>`);
                } catch (e) { msg(`<div class="alert">${ctx.esc(e.message)}</div>`); }
            };
            $('bk-xlsx').onclick = async () => {
                try { msg('<p class="muted small">Montando a planilha…</p>'); const b = await montarPlanilha(ctx); baixar(`lectnex-pro-${hoje}.xlsx`, b, b.type);
                    ctx.PREFS.ultimoBackup = hoje; ctx.salvarPrefs(); msg('<div class="note">Planilha baixada: abre no Excel, no Numbers e no Google Planilhas.</div>'); }
                catch (e) { msg(`<div class="alert">${ctx.esc(e.message)}</div>`); }
            };
            $('bk-csv-mov').onclick = async () => {
                const [m, a, c] = await Promise.all([lerTudo(ctx, 'pro_movimentacoes'), lerTudo(ctx, 'pro_ativos'), lerTudo(ctx, 'pro_carteiras')]);
                const A = Object.fromEntries(a.map(x => [x.id, x])), C = Object.fromEntries(c.map(x => [x.id, x]));
                baixar(`lectnex-movimentacoes-${hoje}.csv`, csv(['data', 'carteira', 'ativo', 'classe', 'tipo', 'quantidade', 'preco', 'valor', 'taxas', 'fator', 'observacao'],
                    m.sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, (C[x.carteira_id] || {}).nome, (A[x.ativo_id] || {}).codigo, (A[x.ativo_id] || {}).classe, x.tipo, x.quantidade, x.preco, x.valor, x.taxas, x.fator, x.observacao])), 'text/csv');
            };
            $('bk-csv-tr').onclick = async () => {
                const t = await lerTudo(ctx, 'pro_trades');
                baixar(`lectnex-diario-${hoje}.csv`, csv(['data', 'hora_entrada', 'hora_saida', 'ativo', 'direcao', 'contratos', 'entrada', 'saida', 'stop', 'alvo', 'multiplicador', 'custos', 'estrategia', 'regras_ok', 'nota'],
                    t.sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, x.hora_entrada, x.hora_saida, x.ativo, x.direcao, x.contratos, x.entrada, x.saida, x.stop, x.alvo, x.multiplicador, x.custos, x.estrategia, x.regras_ok, x.nota])), 'text/csv');
            };
            $('bk-file').onchange = async e => {
                const f = e.target.files[0], box = $('bk-prev'); if (!f) return;
                let j; try { j = JSON.parse(await f.text()); } catch (_) { box.innerHTML = '<div class="alert">Arquivo inválido (não é JSON).</div>'; return; }
                if (!j || j.app !== 'Lectnex PRO' || !j.tabelas) { box.innerHTML = '<div class="alert">Este arquivo não é um backup do Lectnex PRO.</div>'; return; }
                const exist = {}; for (const [t] of TABELAS) exist[t] = new Set((await lerTudo(ctx, t)).map(x => x.id));
                const novos = Object.fromEntries(TABELAS.map(([t]) => [t, (j.tabelas[t] || []).filter(x => x && x.id && !exist[t].has(x.id))]));
                const total = Object.values(novos).reduce((a, l) => a + l.length, 0);
                box.innerHTML = `<table><thead><tr><th>Tabela</th><th class="r">No arquivo</th><th class="r">Faltam no banco</th></tr></thead><tbody>${TABELAS.map(([t, n]) => `<tr><td>${n}</td><td class="r num">${(j.tabelas[t] || []).length}</td><td class="r num">${novos[t].length}</td></tr>`).join('')}</tbody></table>
                    <p class="small muted">Backup de ${ctx.esc(String(j.gerado_em || '').slice(0, 10).split('-').reverse().join('/'))}.</p>
                    ${j.prefs ? '<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="bk-prefs" style="width:auto"> Também substituir as preferências (favoritos, regras de risco, alertas)</label>' : ''}
                    <button class="btn btn-gold" id="bk-go" type="button" ${total || j.prefs ? '' : 'disabled'}>${total ? `Restaurar ${total} registro(s)` : 'Nada a restaurar'}</button><div id="bk-res" style="margin-top:8px"></div>`;
                const go = $('bk-go'); if (!go) return;
                go.onclick = async () => {
                    go.disabled = true; const res = $('bk-res'), falhas = [];
                    for (const [t, n] of TABELAS) {
                        const linhas = novos[t].map(x => { const y = Object.assign({}, x); delete y.user_id; delete y.assinatura; return y; });
                        for (let i = 0; i < linhas.length; i += 300) {
                            const parte = linhas.slice(i, i + 300);
                            const { error } = await ctx.sb.from(t).upsert(parte, { onConflict: 'id', ignoreDuplicates: true });
                            if (error) for (const l of parte) { const r = await ctx.sb.from(t).insert(l); if (r.error && !/duplicate|assinatura/i.test(r.error.message)) falhas.push(`${n}: ${r.error.message}`); }
                        }
                    }
                    if ($('bk-prefs') && $('bk-prefs').checked && j.prefs) { const ult = ctx.PREFS.ultimoBackup; Object.keys(ctx.PREFS).forEach(k => delete ctx.PREFS[k]); Object.assign(ctx.PREFS, j.prefs, { ultimoBackup: ult }); ctx.salvarPrefs(); }
                    ctx.cache.trades = null; await ctx.recarregarPatrimonio();
                    res.innerHTML = falhas.length ? `<div class="alert">Restaurado com ${falhas.length} falha(s): ${ctx.esc(falhas.slice(0, 3).join(' · '))}</div>` : '<div class="note">Restauração concluída.</div>';
                };
            };
        }
    });

    /* ---------- Central de alertas ---------- */
    const semanaDe = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toISOString().slice(0, 10); };
    const diasAte = (d, hoje) => Math.round((new Date(d + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
    async function levantar(ctx, comPreco) {
        const A = [], hoje = ctx.hoje(), DB = ctx.DB, P = ctx.PREFS, r = P.risco || {};
        const add = (nivel, chave, titulo, texto, ir) => A.push({ nivel, chave, titulo, texto, ir });
        // risco do dia e da semana (diário)
        if (r.dia || r.semana || r.maxOps) {
            const sem = semanaDe(hoje), { data } = await ctx.sb.from('pro_trades').select('data,entrada,saida,multiplicador,contratos,custos,direcao').gte('data', sem).lte('data', hoje);
            const liq = t => (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos - (Number(t.custos) || 0);
            const L = data || [], dH = L.filter(t => t.data === hoje), rH = dH.reduce((a, t) => a + liq(t), 0), rS = L.reduce((a, t) => a + liq(t), 0);
            if (r.dia && rH <= -Math.abs(r.dia)) add('alto', 'risco-dia-' + hoje, 'Limite de perda do dia atingido', `Resultado de hoje ${ctx.brl(rH)}; limite ${ctx.brl(-Math.abs(r.dia))}. Sua regra diz para parar.`, '#/risco');
            else if (r.dia && rH <= -Math.abs(r.dia) * 0.7) add('medio', 'risco-dia70-' + hoje, 'Perto do limite do dia', `Resultado de hoje ${ctx.brl(rH)} (70% do limite).`, '#/risco');
            if (r.semana && rS <= -Math.abs(r.semana)) add('alto', 'risco-sem-' + sem, 'Limite de perda da semana atingido', `Semana em ${ctx.brl(rS)}; limite ${ctx.brl(-Math.abs(r.semana))}.`, '#/risco');
            if (r.maxOps && dH.length >= r.maxOps) add('medio', 'risco-ops-' + hoje, `Máximo de ${r.maxOps} operações no dia`, `${dH.length} operações lançadas hoje.`, '#/risco');
        }
        // renda fixa: vencimentos
        DB.ativos.filter(a => a.rf_vencimento && (DB.pos.get(a.id) || {}).qtd > 0).forEach(a => {
            const d = diasAte(a.rf_vencimento, hoje);
            if (d < 0) add('alto', 'rf-venceu-' + a.id, `${a.codigo} venceu`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}. Lance o resgate em Movimentações.`, '#/renda-fixa');
            else if (d <= 30) add('medio', 'rf-30-' + a.id, `${a.codigo} vence em ${d} dia(s)`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}.`, '#/renda-fixa');
            else if (d <= 90) add('info', 'rf-90-' + a.id, `${a.codigo} vence em ${d} dias`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}.`, '#/renda-fixa');
            if (a.rf_carencia && diasAte(a.rf_carencia, hoje) >= 0 && diasAte(a.rf_carencia, hoje) <= 15) add('info', 'rf-car-' + a.id, `Carência de ${a.codigo} termina em ${diasAte(a.rf_carencia, hoje)} dia(s)`, `Fim da carência: ${ctx.dBR(a.rf_carencia)}.`, '#/renda-fixa');
        });
        // proventos já pagos e não lançados (com o lançamento automático ligado, eles entram sozinhos)
        const sg = ctx.provAuto() ? [] : ctx.sugestoesFII().filter(s => !s.futuro);
        if (sg.length) add('medio', 'fii-' + sg.map(s => s.a.codigo + s.e.com).join(',').slice(0, 80), `${sg.length} provento(s) para lançar`, `Total ${ctx.brl(sg.reduce((a, s) => a + s.total, 0))}, calculado com as suas cotas na data com.`, '#/dividendos');
        // patrimônio: erros, valores velhos, sem cotação, concentração
        const R = ctx.resumoPat();
        R.erros.slice(0, 5).forEach((e, i) => add('alto', 'erro-' + i + '-' + e.slice(0, 40), 'Lançamento inconsistente', e, '#/movimentacoes'));
        if (R.velhos.length) add('info', 'velhos-' + R.velhos.length, 'Valores informados desatualizados', `Atualize o saldo do extrato: ${R.velhos.join(', ')}.`, '#/ativos');
        if (R.semCot) add('info', 'semcot-' + R.semCot, `${R.semCot} ativo(s) pelo custo`, 'Sem cotação nem valor informado. Use "Atualizar valor" em Meus ativos.', '#/ativos');
        if (R.mercado > 0) R.linhas.filter(l => l.val / R.mercado > 0.25 && R.linhas.length > 2).forEach(l => add('info', 'conc-' + l.a.id, `${l.a.codigo} é ${ctx.num(l.val / R.mercado * 100, 0)}% do patrimônio`, 'Concentração acima de 25% em um só ativo.', '#/patrimonio'));
        // carteira satélite do bloco EUA (regra do dono: satélite até X% do bloco e até Y% por empresa; valores do bloco EUA em US$, nunca somados ao Brasil)
        satelite(ctx).forEach(x => add(x.nivel, x.chave, x.titulo, x.texto, x.ir));
        // backup
        if ((DB.movs.length || ctx.cache.trades && ctx.cache.trades.length) && (!P.ultimoBackup || diasAte(P.ultimoBackup, hoje) < -30)) add('info', 'backup-' + hoje.slice(0, 7), P.ultimoBackup ? `Último backup há ${-diasAte(P.ultimoBackup, hoje)} dias` : 'Nenhum backup baixado ainda', 'Baixe uma cópia completa dos seus dados.', '#/backups');
        // alertas de preço
        const AP = Array.isArray(P.alertasPreco) ? P.alertasPreco : [];
        if (comPreco && AP.length) {
            const simb = c => /^[A-Z]{4}\d{1,2}B?$/.test(c) ? c + '.SA' : c;
            let q = {}; try { const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: [...new Set(AP.map(x => simb(x.cod)))] } }); q = (data && data.cotacoes) || {}; } catch (_) { }
            ctx.cache.precosAlerta = q;
            AP.forEach(x => { const c = q[simb(x.cod)]; if (!c || !c.preco) return; const bateu = x.cond === 'abaixo' ? c.preco <= x.preco : c.preco >= x.preco;
                if (bateu) add('alto', `preco-${x.cod}-${x.cond}-${x.preco}-${hoje}`, `${x.cod} ${x.cond === 'abaixo' ? 'abaixo de' : 'acima de'} ${ctx.num(x.preco, 2)}`, `Cotação ${ctx.num(c.preco, 2)} (Yahoo, atraso de ~15 min).${x.nota ? ' Nota: ' + x.nota : ''}`, '#/favoritos'); });
        }
        const ordem = { alto: 0, medio: 1, info: 2 };
        return A.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
    }
    function registrar(ctx, A) {
        const H = ctx.PREFS.alertasHist = ctx.PREFS.alertasHist && typeof ctx.PREFS.alertasHist === 'object' ? ctx.PREFS.alertasHist : {};
        let mudou = false; const agora = new Date().toISOString();
        A.filter(a => a.nivel !== 'info').forEach(a => { if (!H[a.chave]) { H[a.chave] = { q: agora, t: a.titulo, x: a.texto.slice(0, 160) }; mudou = true; } });
        const ks = Object.keys(H).sort((a, b) => H[b].q.localeCompare(H[a].q));
        if (ks.length > 150) { ks.slice(150).forEach(k => delete H[k]); mudou = true; }
        if (mudou) ctx.salvarPrefs();
        return ks.slice(0, 40).map(k => H[k]);
    }
    /* carteira satélite: PREFS.satelite = { carteira, max, maxAtivo } (percentuais do bloco EUA) */
    const EMPRESA = ['acao_us', 'reit', 'acao', 'bdr'];
    function sateliteConta(ctx) {
        const S = ctx.PREFS.satelite, DB = ctx.DB;
        if (!S || !S.carteira || !ctx.temUS || !ctx.temUS()) return null;
        const cart = DB.carteiras.find(c => c.id === S.carteira); if (!cart) return null;
        const R = ctx.resumoPat('US'); if (!(R.mercado > 0)) return null;
        const fora = S.fora && S.fora !== S.carteira ? DB.carteiras.find(c => c.id === S.fora) : null, naCart = (l, id) => { const q = (l.p.porCarteira || {})[id] || 0; return q > 0 && l.p.qtd > 0 ? l.val * q / l.p.qtd : 0; };
        const total = R.mercado - (fora ? R.linhas.reduce((t, l) => t + naCart(l, fora.id), 0) : 0); if (!(total > 0)) return null;
        let sat = 0; const emp = [];
        R.linhas.forEach(l => { const v = naCart(l, S.carteira); if (!(v > 0)) return; sat += v; if (EMPRESA.includes(l.a.classe)) emp.push({ cod: l.a.codigo, v, pct: v / total * 100 }); });
        emp.forEach(e => e.pct = e.v / total * 100);
        return { nome: cart.nome, base: fora ? `bloco EUA sem ${fora.nome}` : 'bloco EUA', total, sat, pct: sat / total * 100, max: Number(S.max) > 0 ? Number(S.max) : 20, maxAtivo: Number(S.maxAtivo) > 0 ? Number(S.maxAtivo) : 5, emp: emp.sort((a, b) => b.pct - a.pct) };
    }
    function satelite(ctx) {
        const c = sateliteConta(ctx); if (!c) return [];
        const out = [], mes = ctx.hoje().slice(0, 7), us = v => ctx.dinB(v, 'US');
        if (c.pct > c.max) out.push({ nivel: 'medio', chave: `sat-${ctx.PREFS.satelite.carteira}-${mes}`, titulo: `${c.nome} é ${ctx.num(c.pct, 0)}% do ${c.base}`, texto: `Sua regra para a carteira satélite é até ${ctx.num(c.max, 0)}%. Hoje ela tem ${us(c.sat)} de ${us(c.total)} no ${c.base}.`, ir: '#/patrimonio' });
        const acima = c.emp.filter(e => e.pct > c.maxAtivo);
        if (acima.length) out.push({ nivel: 'medio', chave: `sat-emp-${acima.map(e => e.cod).join(',').slice(0, 60)}-${mes}`, titulo: acima.length === 1 ? `${acima[0].cod} passou de ${ctx.num(c.maxAtivo, 0)}% do ${c.base}` : `${acima.length} empresas da ${c.nome} passaram de ${ctx.num(c.maxAtivo, 0)}% do ${c.base}`, texto: acima.map(e => `${e.cod} ${ctx.num(e.pct, 1)}%`).join(' · ') + `. Sua regra é até ${ctx.num(c.maxAtivo, 0)}% por empresa.`, ir: '#/patrimonio' });
        return out;
    }
    function sateliteHTML(ctx) {
        const S = ctx.PREFS.satelite || {}, c = sateliteConta(ctx), esc = ctx.esc, us = v => ctx.dinB(v, 'US');
        const op = ctx.DB.carteiras.map(x => `<option value="${x.id}" ${S.carteira === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('');
        const bar = (v, lim) => `<span style="display:block;height:8px;background:var(--surface);border-radius:2px;position:relative;margin:6px 0 2px"><span style="position:absolute;inset:0 auto 0 0;width:${Math.min(100, v).toFixed(1)}%;background:${v > lim ? 'var(--neg)' : 'var(--gold)'};border-radius:2px"></span><span style="position:absolute;top:-3px;bottom:-3px;left:${Math.min(100, lim)}%;width:2px;background:var(--text)"></span></span>`;
        return `<div class="panel" id="sat-panel" style="margin-bottom:14px"><h2>Carteira satélite · bloco EUA <span class="src">US$</span></h2>
            ${c ? `<div class="small"><b>${esc(c.nome)}</b>: ${us(c.sat)} de ${us(c.total)} no ${esc(c.base)} · <b class="${c.pct > c.max ? 'neg' : ''}">${ctx.num(c.pct, 1)}%</b> (limite ${ctx.num(c.max, 0)}%)</div>${bar(c.pct, c.max)}
            ${c.emp.length ? `<table style="margin-top:8px"><thead><tr><th>Empresa</th><th class="r">Valor</th><th class="r">% da base</th></tr></thead><tbody>${c.emp.map(e => `<tr><td class="mono">${esc(e.cod)}</td><td class="r num">${us(e.v)}</td><td class="r num ${e.pct > c.maxAtivo ? 'neg' : ''}">${ctx.num(e.pct, 1)}%</td></tr>`).join('')}</tbody></table>` : ''}` : `<p class="small muted" style="margin:0 0 8px">${S.carteira ? 'A carteira escolhida não tem ativos em dólar ainda.' : 'Escolha a carteira satélite para o terminal avisar quando ela passar do limite.'}</p>`}
            <form id="sat-form" class="fgrid" autocomplete="off" style="margin-top:12px"><label>Carteira satélite<select id="sat-cart"><option value="">nenhuma</option>${op}</select></label>
                <label>Deixar fora do total<select id="sat-fora"><option value="">nada (bloco EUA inteiro)</option>${ctx.DB.carteiras.map(x => `<option value="${x.id}" ${S.fora === x.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
                <label>Limite da carteira (% do total)<input id="sat-max" type="number" min="1" max="100" step="1" inputmode="numeric" value="${Number(S.max) > 0 ? Number(S.max) : 20}"></label>
                <label>Limite por empresa (% do total)<input id="sat-ativo" type="number" min="0.5" max="100" step="0.5" inputmode="decimal" value="${Number(S.maxAtivo) > 0 ? Number(S.maxAtivo) : 5}"></label>
                <div class="full"><button class="btn btn-gold" type="submit">Salvar regra</button></div></form>
            <p class="small muted" style="margin:10px 0 0">Conta só o bloco EUA (ações, ETFs, 401(k) e caixa em dólar), nunca somado ao Brasil. Se quiser, deixe uma carteira fora do total, como a do 401(k). Empresas são ações e REITs; ETFs e caixa ficam de fora do limite por empresa.</p></div>`;
    }
    const COR = { alto: 'var(--neg)', medio: '#E8A04C', info: 'var(--muted)' }, NOME = { alto: 'URGENTE', medio: 'ATENÇÃO', info: 'INFO' };
    MODS.push({
        id: 'alertas',
        async contar(ctx) { return (await levantar(ctx, true)).filter(a => a.nivel !== 'info').length; },
        listar(ctx) { return levantar(ctx, false); },
        async html(ctx) {
            const A = await levantar(ctx, true), hist = registrar(ctx, A), AP = Array.isArray(ctx.PREFS.alertasPreco) ? ctx.PREFS.alertasPreco : [], q = ctx.cache.precosAlerta || {};
            if (ctx.contarAlertas) ctx.contarAlertas();
            const simb = c => /^[A-Z]{4}\d{1,2}B?$/.test(c) ? c + '.SA' : c;
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Central de alertas</em></h1></div>
            <div class="panel" style="margin-bottom:14px"><h2>Agora <span class="src">${A.length} ALERTA(S)</span></h2>
            ${A.length ? A.map(a => `<a href="${a.ir}" style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);text-decoration:none;color:inherit">
                <span class="mono small" style="flex:none;min-width:74px;color:${COR[a.nivel]};font-weight:700">${NOME[a.nivel]}</span><span><b>${ctx.esc(a.titulo)}</b><div class="small muted">${ctx.esc(a.texto)}</div></span></a>`).join('') : (window.LXVazio ? window.LXVazio('alertas', 'Tudo calmo por aqui', 'Nenhum alerta agora. Quando algo pedir atenção (DARF, vencimento, preço-alvo, backup), aparece nesta lista.', '', '') : '<div class="empty">Nenhum alerta agora.</div>')}
            </div>
            ${ctx.temUS && ctx.temUS() ? sateliteHTML(ctx) : ''}
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Alertas de preço</h2>
                <form id="al-form" class="fgrid" autocomplete="off"><label>Código<input id="al-cod" required maxlength="12" style="text-transform:uppercase" placeholder="PETR4, AAPL…"></label>
                    <label>Condição<select id="al-cond"><option value="abaixo">Cotação abaixo de</option><option value="acima">Cotação acima de</option></select></label>
                    <label>Preço<input id="al-preco" type="number" step="any" min="0" required inputmode="decimal"></label><label>Nota (opcional)<input id="al-nota" maxlength="100"></label>
                    <div class="full"><button class="btn btn-gold" type="submit">Criar alerta</button></div></form>
                ${AP.length ? `<table style="margin-top:12px"><thead><tr><th>Ativo</th><th>Condição</th><th class="r">Cotação</th><th></th></tr></thead><tbody>${AP.map((x, i) => { const c = q[simb(x.cod)]; return `<tr><td class="mono">${ctx.esc(x.cod)}</td><td>${x.cond === 'abaixo' ? 'abaixo de' : 'acima de'} ${ctx.num(x.preco, 2)}${x.nota ? `<div class="small muted">${ctx.esc(x.nota)}</div>` : ''}</td><td class="r num">${c && c.preco ? ctx.num(c.preco, 2) : '—'}</td><td class="r"><button class="icon-btn" data-al-del="${i}" aria-label="Apagar alerta" title="Apagar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></td></tr>`; }).join('')}</tbody></table>` : '<p class="small muted" style="margin-top:10px">Nenhum alerta de preço.</p>'}
                <p class="small muted" style="margin:10px 0 0">Conferidos quando você abre o terminal ou esta página (cotação com atraso de ~15 min). Aviso no Telegram exigiria um robô com acesso ao banco: fica para quando você autorizar.</p></div>
            <div class="panel"><h2>Histórico <span class="src">SEM REPETIDOS</span></h2>
                ${hist.length ? hist.map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="small mono muted">${new Date(h.q).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT))}</div><b>${ctx.esc(h.t)}</b><div class="small muted">${ctx.esc(h.x)}</div></div>`).join('') : '<p class="muted small">Os alertas urgentes e de atenção ficam registrados aqui, com o horário em que apareceram pela primeira vez.</p>'}</div>
            </div>
            <p class="small muted" style="margin:10px 0 0">O que entra: limites de risco do Diário, vencimentos e carências da renda fixa, proventos a lançar, lançamentos inconsistentes, valores desatualizados, ativos sem cotação, concentração acima de 25%, carteira satélite do bloco EUA acima do limite, backup e alertas de preço. O número no sino conta os urgentes e de atenção.</p>`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('al-form');
            const sf = $('sat-form'); if (sf) sf.onsubmit = e => {
                e.preventDefault();
                const carteira = $('sat-cart').value, fora = $('sat-fora').value, max = Math.min(100, Math.max(1, Number($('sat-max').value) || 20)), maxAtivo = Math.min(100, Math.max(0.5, Number($('sat-ativo').value) || 5));
                ctx.PREFS.satelite = carteira ? Object.assign({ carteira, max, maxAtivo }, fora && fora !== carteira ? { fora } : {}) : null; ctx.salvarPrefs(true); ctx.render();
            };
            if (!f) return;
            f.onsubmit = e => {
                e.preventDefault();
                const cod = $('al-cod').value.trim().toUpperCase().replace(/\.SA$/, ''), preco = Number($('al-preco').value);
                if (!/^[A-Z0-9.\-]{1,12}$/.test(cod) || !(preco > 0)) return;
                const L = Array.isArray(ctx.PREFS.alertasPreco) ? ctx.PREFS.alertasPreco : [];
                if (L.length >= 50) return ctx.alertar('Limite de 50 alertas de preço.');
                ctx.PREFS.alertasPreco = [...L, { cod, cond: $('al-cond').value, preco, nota: $('al-nota').value.trim().slice(0, 100) }]; ctx.salvarPrefs(true); ctx.render();
            };
            document.querySelectorAll('[data-al-del]').forEach(b => b.onclick = () => { const L = (ctx.PREFS.alertasPreco || []).slice(); L.splice(+b.dataset.alDel, 1); ctx.PREFS.alertasPreco = L; ctx.salvarPrefs(); ctx.render(); });
        }
    });
})();
