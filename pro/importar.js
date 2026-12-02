/* Lectnex PRO · importação dos extratos da Área do Investidor da B3 (Negociação e Movimentação, .xlsx ou .csv).
   Tudo acontece no navegador: o arquivo não sai do aparelho. Sem biblioteca externa: o .xlsx é um zip de XML,
   aberto com DecompressionStream (nativo do navegador). Saída: linhas propostas para conferência antes de gravar. */
(function () {
    'use strict';
    const dec = new TextDecoder();
    async function inflar(bytes) {
        const ds = new DecompressionStream('deflate-raw');
        const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
        return new Uint8Array(await out.arrayBuffer());
    }
    // lê os arquivos de um zip (só os que interessam) pelo diretório central
    async function unzip(buf, quer) {
        const u = new Uint8Array(buf), v = new DataView(buf), files = {};
        let eocd = -1;
        for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        if (eocd < 0) throw new Error('arquivo .xlsx inválido');
        let p = v.getUint32(eocd + 16, true); const n = v.getUint16(eocd + 10, true);
        for (let k = 0; k < n; k++) {
            if (v.getUint32(p, true) !== 0x02014b50) break;
            const met = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
            const nome = dec.decode(u.subarray(p + 46, p + 46 + nl));
            if (quer(nome)) {
                const lnl = v.getUint16(off + 26, true), lel = v.getUint16(off + 28, true), ini = off + 30 + lnl + lel, dados = u.subarray(ini, ini + csize);
                files[nome] = dec.decode(met === 0 ? dados : await inflar(dados));
            }
            p += 46 + nl + el + cl;
        }
        return files;
    }
    const xmlDoc = t => new DOMParser().parseFromString(t, 'application/xml');
    const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
    // primeira planilha → matriz de células (texto; datas do Excel viram dd/mm/aaaa)
    async function lerXlsx(buf) {
        const f = await unzip(buf, n => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet1\.xml$/.test(n) || n === 'xl/styles.xml');
        const sh = f['xl/worksheets/sheet1.xml']; if (!sh) throw new Error('planilha não encontrada no arquivo');
        const ss = f['xl/sharedStrings.xml'] ? [...xmlDoc(f['xl/sharedStrings.xml']).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
        // estilos de data (numFmt 14–22 ou formatos com d/m/y)
        const datas = new Set();
        if (f['xl/styles.xml']) {
            const st = xmlDoc(f['xl/styles.xml']), custom = {};
            [...st.getElementsByTagName('numFmt')].forEach(n => { custom[n.getAttribute('numFmtId')] = n.getAttribute('formatCode') || ''; });
            const xfs = st.getElementsByTagName('cellXfs')[0];
            if (xfs) [...xfs.getElementsByTagName('xf')].forEach((x, i) => { const id = +x.getAttribute('numFmtId'); if ((id >= 14 && id <= 22) || /d.*m.*y|y.*m.*d/i.test(custom[id] || '')) datas.add(i); });
        }
        const linhas = [];
        for (const r of xmlDoc(sh).getElementsByTagName('row')) {
            const L = [];
            for (const c of r.getElementsByTagName('c')) {
                const t = c.getAttribute('t'), s = +c.getAttribute('s'), vEl = c.getElementsByTagName('v')[0], isEl = c.getElementsByTagName('is')[0];
                let val = isEl ? isEl.textContent : vEl ? vEl.textContent : '';
                if (t === 's') val = ss[+val] ?? '';
                else if (!t && val !== '' && datas.has(s)) { const d = new Date(Math.round((+val - 25569) * 864e5)); val = d.toISOString().slice(0, 10).split('-').reverse().join('/'); }
                L[colIdx(c.getAttribute('r') || 'A1')] = val;
            }
            linhas.push(Array.from(L, x => x ?? ''));
        }
        return linhas;
    }
    function lerCsv(txt) {
        const sep = (txt.split('\n')[0].match(/;/g) || []).length >= (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
        const out = []; let lin = [], cel = '', q = false;
        for (let i = 0; i < txt.length; i++) {
            const ch = txt[i];
            if (q) { if (ch === '"' && txt[i + 1] === '"') { cel += '"'; i++; } else if (ch === '"') q = false; else cel += ch; continue; }
            if (ch === '"') q = true; else if (ch === sep) { lin.push(cel); cel = ''; } else if (ch === '\n') { lin.push(cel.replace(/\r$/, '')); out.push(lin); lin = []; cel = ''; } else cel += ch;
        }
        if (cel || lin.length) { lin.push(cel); out.push(lin); }
        return out;
    }
    const sa = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const numBR = v => { if (v == null || v === '' || v === '-') return null; if (typeof v === 'number') return v; let s = String(v).replace(/R\$|\s/g, ''); if (/,\d{1,8}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); const n = Number(s); return isFinite(n) ? n : null; };
    const dataISO = v => { const s = String(v || '').trim(); if (/^\d{5}(\.\d+)?$/.test(s) && +s > 30000 && +s < 70000) return new Date(Math.round((+s - 25569) * 864e5)).toISOString().slice(0, 10); let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : null; };
    // acha a linha de cabeçalho e devolve objetos {coluna normalizada: valor}
    function tabela(M) {
        const k = M.findIndex(l => l.filter(x => String(x).trim()).length >= 4 && l.some(x => /^data/.test(sa(x))));
        if (k < 0) return { cab: [], linhas: [] };
        const cab = M[k].map(sa);
        return { cab, linhas: M.slice(k + 1).filter(l => l.some(x => String(x).trim())).map(l => Object.fromEntries(cab.map((c, i) => [c, l[i] ?? '']))) };
    }
    const pega = (o, ...nomes) => { for (const n of nomes) { const k = Object.keys(o).find(c => c === n || c.startsWith(n)); if (k && String(o[k]).trim() !== '') return o[k]; } return ''; };
    // "HGLG11 - CSHG LOGÍSTICA FII" → HGLG11 · "PETR4F" (fracionário) → PETR4 · "Tesouro IPCA+ 2035" fica como está
    function codigoDe(prod) {
        const s = String(prod || '').trim();
        if (/^tesouro/i.test(s)) return s.replace(/\s+/g, ' ').toUpperCase();
        const m = s.match(/^([A-Z]{4}\d{1,2}B?)F?\b/i) || s.match(/^([A-Z0-9]{4,12})\s*-/);
        return m ? m[1].toUpperCase().replace(/^([A-Z]{4}\d{1,2})F$/, '$1') : s.split(' - ')[0].trim().toUpperCase();
    }
    // linhas da B3 → propostas {data, tipo, codigo, quantidade, preco, valor, instituicao, origem, ignorar?}
    function mapear(M) {
        const { cab, linhas } = tabela(M), out = [];
        const ehNeg = cab.some(c => /codigo de negociacao/.test(c)), ehMov = cab.some(c => c === 'movimentacao') || cab.some(c => /entrada\/saida/.test(c));
        if (ehNeg) {
            for (const o of linhas) {
                const tipo = sa(pega(o, 'tipo de movimentacao', 'tipo')), data = dataISO(pega(o, 'data do negocio', 'data'));
                const r = { data, codigo: codigoDe(pega(o, 'codigo de negociacao')), quantidade: numBR(pega(o, 'quantidade')), preco: numBR(pega(o, 'preco')), valor: numBR(pega(o, 'valor')), instituicao: String(pega(o, 'instituicao')).trim(), origem: 'Negociação' };
                if (/compra/.test(tipo)) r.tipo = 'compra'; else if (/venda/.test(tipo)) r.tipo = 'venda'; else { r.ignorar = 'tipo de negócio não reconhecido'; r.tipo = tipo; }
                if (!data || !r.codigo || !r.quantidade) r.ignorar = r.ignorar || 'linha incompleta';
                out.push(r);
            }
            return { formato: 'Negociação (B3)', linhas: out };
        }
        if (ehMov) {
            for (const o of linhas) {
                const es = sa(pega(o, 'entrada/saida')), mov = sa(pega(o, 'movimentacao')), prod = pega(o, 'produto');
                const r = { data: dataISO(pega(o, 'data')), codigo: codigoDe(prod), quantidade: numBR(pega(o, 'quantidade')), preco: numBR(pega(o, 'preco unitario', 'preco')), valor: numBR(pega(o, 'valor da operacao', 'valor')), instituicao: String(pega(o, 'instituicao')).trim(), origem: 'Movimentação', mov: pega(o, 'movimentacao') };
                const tes = /^TESOURO/.test(r.codigo);
                if (/^rendimento/.test(mov)) r.tipo = 'rendimento';
                else if (/^dividendo/.test(mov)) r.tipo = 'dividendo';
                else if (/juros sobre capital/.test(mov)) r.tipo = 'jcp';
                else if (/amortizacao/.test(mov)) r.tipo = 'amortizacao';
                else if (tes && /^compra/.test(mov)) r.tipo = 'compra';
                else if (tes && /venda|resgate/.test(mov)) r.tipo = 'venda';
                else if (/transferencia - liquidacao/.test(mov)) { r.tipo = /credito/.test(es) ? 'compra' : 'venda'; r.liquidacao = true; }
                else if (/^bonificacao em ativos/.test(mov)) r.tipo = 'bonificacao';
                else { r.tipo = mov; r.ignorar = /desdobro|grupamento/.test(mov) ? 'desdobro/grupamento: lance em Nova movimentação com o fator' : /cessao|direito|leilao|fracao|atualizacao|transferencia/.test(mov) ? 'evento sem efeito no custo (ou já coberto por outra linha)' : 'movimentação não reconhecida'; }
                if (['rendimento', 'dividendo', 'jcp', 'amortizacao'].includes(r.tipo) && /debito/.test(es)) r.ignorar = 'lançamento de débito (estorno)';
                if (!r.data || !r.codigo) r.ignorar = r.ignorar || 'linha incompleta';
                if (['compra', 'venda', 'bonificacao'].includes(r.tipo) && !r.quantidade) r.ignorar = r.ignorar || 'sem quantidade';
                if (['rendimento', 'dividendo', 'jcp', 'amortizacao'].includes(r.tipo) && !r.valor) r.ignorar = r.ignorar || 'sem valor';
                out.push(r);
            }
            return { formato: 'Movimentação (B3)', linhas: out };
        }
        return { formato: null, linhas: [] };
    }
    /* ---------- notas de operação de renda fixa em PDF (ex.: nota de aplicação/resgate de CDB do C6) ---------- */
    let pdfjs = null, senhaPdf = '';   // senha só na memória desta aba; nunca é gravada nem enviada
    // linhas do PDF com a posição de cada pedaço de texto: [{ itens: [[x, largura, texto]], texto }]
    async function linhasPdf(buf, maxPag = 5) {
        if (!pdfjs) { pdfjs = await import('./vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', document.baseURI).href; }
        let doc;
        try { doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, password: senhaPdf || undefined }).promise; }
        catch (e) {   // nota protegida (muitas corretoras usam parte do CPF): quem chama pede a senha e tenta de novo
            if (e && e.name === 'PasswordException') { const x = new Error(senhaPdf ? 'senha da nota não confere' : 'nota protegida por senha'); x.senha = true; throw x; }
            throw e;
        }
        const linhas = [];
        for (let n = 1; n <= Math.min(doc.numPages, maxPag); n++) {
            const pg = await doc.getPage(n), tc = await pg.getTextContent(), porY = new Map();
            tc.items.forEach(it => { if (!it.str || !it.str.trim()) return; const y = Math.round(it.transform[5] / 3) * 3; if (!porY.has(y)) porY.set(y, []); porY.get(y).push([it.transform[4], it.width || it.str.length * 4, it.str.trim()]); });
            [...porY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, L]) => { L.sort((a, b) => a[0] - b[0]); linhas.push({ pag: n, itens: L, texto: L.map(x => x[2]).join('  ') }); });
        }
        return linhas;
    }
    async function textoPdf(buf) { return (await linhasPdf(buf)).map(l => l.texto).join('\n'); }
    const numPt = v => { let t = String(v || '').replace(/R\$|\s/g, ''); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); const n = Number(t); return isFinite(n) ? n : null; };
    function lerNota(txt) {
        const T = txt.replace(/\u00a0/g, ' '), up = T.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!/NOTA DE (APLICACAO|RESGATE|OPERAC)/.test(up)) return null;
        const resgate = /NOTA DE RESGATE|\bRESGATE\b/.test(up) && !/NOTA DE APLICACAO/.test(up);
        const cetip = (up.match(/CODIGO DO ATIVO[^:]*:\s*([A-Z0-9]{6,14})/) || [])[1] || null;
        // o tipo vem do código CETIP ou da linha do produto (o rodapé lista vários tipos e não serve)
        const prod = (T.match(/^\s*((?:CDB|LCI|LCA|LC|RDB|CRI|CRA|DEB[EÊ]NTURE)\b[^\n]{0,50}?)(?:\s{2,}|$)/mi) || [])[1] || '';
        const ref = ((cetip || '').slice(0, 3) + ' ' + prod).toUpperCase();
        const classe = /\bLCI|\bLCA/.test(ref) ? 'lci_lca' : /\bCDB|\bRDB/.test(ref) ? 'cdb' : /\bLC\b|^LC/.test(ref) ? 'lc' : /\bCRI|\bCRA/.test(ref) ? 'cri_cra' : /DEB/.test(ref) ? 'debenture' : 'cdb';
        const emissor = ((T.match(/(Banco [A-Za-z0-9][^\n]{0,40}?S\.?\s?A\.?)/) || [])[1] || '').trim() || null;
        let idx = null, taxa = null, m;
        if ((m = up.match(/(\d{1,3}(?:[.,]\d{1,4})?)\s*%\s*(?:DO\s*)?(?:CDI|DI)\b/))) { idx = 'cdi'; taxa = numPt(m[1]); }
        else if ((m = up.match(/IPCA\s*\+\s*(\d{1,2}(?:[.,]\d{1,4})?)\s*%/))) { idx = 'ipca'; taxa = numPt(m[1]); }
        else if ((m = up.match(/(\d{1,2}(?:[.,]\d{1,4})?)\s*%\s*(?:A\.?\s?A\.?|AO ANO|PRE)/))) { idx = 'pre'; taxa = numPt(m[1]); }
        // datas: aquisição = a mais antiga, vencimento = a mais distante
        const ds = [...T.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{2})\/(\d{2})\/(\d{4})\b/g)].map(x => x[1] ? `${x[1]}-${x[2]}-${x[3]}` : `${x[6]}-${x[5]}-${x[4]}`).filter(d => d > '1990' && d < '2100').sort();
        const aq = (up.match(/AQUISICAO[\s\S]{0,200}?(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/) || [])[1];
        const data = aq ? (aq.includes('/') ? aq.split('/').reverse().join('-') : aq) : ds[0], venc = ds.length > 1 ? ds[ds.length - 1] : null;
        const valor = numPt((T.match(/(?:Aplica[cç][aã]o|Valor (?:l[ií]quido|bruto|do resgate|resgatado))\s+R\$\s*([\d.,]+)/i) || [])[1]);
        if (!data || !valor) return null;
        const banco = emissor ? emissor.replace(/^Banco\s+/i, '').replace(/\s*S\.?\s?A\.?$/i, '').trim() : '';
        const venAno = venc ? venc.slice(0, 4) : '';
        const codigo = [classe === 'lci_lca' ? (/\bLCA/.test(ref) ? 'LCA' : 'LCI') : classe.toUpperCase().replace('_', '/'), banco, idx === 'cdi' && taxa ? `${String(taxa).replace('.', ',')}% CDI` : idx === 'ipca' ? `IPCA+${String(taxa).replace('.', ',')}%` : idx === 'pre' ? `${String(taxa).replace('.', ',')}% a.a.` : '', venAno].filter(Boolean).join(' ').toUpperCase();
        return { data, tipo: resgate ? 'venda' : 'compra', codigo, quantidade: 1, preco: valor, valor, instituicao: emissor || '', origem: 'Nota de operação', cetip,
            ativo: { classe, nome: `${(prod || classe.toUpperCase()).trim()}${cetip ? ' · CETIP ' + cetip : ''}`.slice(0, 120), rf_indexador: idx, rf_taxa: taxa, rf_vencimento: venc, rf_emissor: emissor, rf_fgc: ['cdb', 'lci_lca', 'lc'].includes(classe) ? true : null } };
    }
    /* ---------- nota de corretagem de futuros (padrão SINACOR / BM&F: XP, Clear, Rico, Genial, Toro…) → operações do Diário ----------
       Linhas "C/V  Mercadoria  Vencimento  Quantidade  Preço/Ajuste  Tipo do negócio  Vlr de operação  D/C  Taxa operacional".
       A nota não diz a ordem das execuções: compras e vendas do mesmo contrato são casadas na ordem (FIFO) e o resultado
       (venda − compra) é o mesmo da operação real. Custos da nota (taxas da B3, corretagem, ISS…) rateados por contrato. */
    const MULT = { WIN: 0.2, IND: 1, WDO: 10, DOL: 50, BIT: 0.1, WSP: 2.5, ISP: 50 };
    // valor da coluna embaixo de um rótulo (notas em que o rótulo e o valor ficam em linhas separadas)
    function valorAbaixo(linhas, re) {
        // nota com várias folhas: o resumo só vem preenchido na última, então vale a ÚLTIMA ocorrência do rótulo
        let achado = null;
        for (let i = 0; i < linhas.length - 1; i++) {
            const it = linhas[i].itens.find(x => re.test(x[2].toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))); if (!it) continue;
            const cx = it[0] + it[1] / 2, ehNum = x => /^-?[\d.]+,\d{2}$/.test(x[2]);
            const rotulos = linhas[i].itens.filter(x => !ehNum(x) && !/^[CD]$/.test(x[2])), pos = rotulos.indexOf(it);
            for (const prox of linhas.slice(i + 1, i + 3)) {
                const nums = prox.itens.filter(ehNum); if (!nums.length) continue;
                const v = nums.length === rotulos.length ? nums[pos][2]   // uma coluna por rótulo: casa pela ordem
                    : nums.map(x => [Math.abs(x[0] + x[1] / 2 - cx), x[2]]).sort((a, b) => a[0] - b[0])[0][1];
                achado = Number(v.replace(/\./g, '').replace(',', '.'));
                break;
            }
        }
        return achado;
    }
    function lerNotaBMF(txt, linhas) {
        const T = txt.replace(/\u00a0/g, ' '), up = T.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!/NOTA DE (NEGOCIACAO|CORRETAGEM)/.test(up) || !/(BM&F|BMF|C\/V\s+MERCADORIA|MERCADORIA)/.test(up)) return null;
        // data do pregão: rótulo "Data pregão"; senão, entre as datas do cabeçalho (antes de "C/V"), a que não é a de liquidação
        const cabec = up.split(/C\/V\s+MERCADORIA/)[0];
        let dm = up.match(/DATA\s*(?:DO\s*)?PREGAO[^0-9]{0,40}(\d{2}\/\d{2}\/\d{4})/);
        if (!dm) {
            const liq = (cabec.match(/LIQ[^0-9]{0,15}(\d{2}\/\d{2}\/\d{4})/) || [])[1];
            const ds = [...cabec.matchAll(/(\d{2}\/\d{2}\/\d{4})/g)].map(x => x[1]).filter(d => d !== liq);
            const iso = d => d.split('/').reverse().join('-');
            if (ds.length) dm = [null, ds.sort((a, b) => iso(a).localeCompare(iso(b)))[0]]; else if (liq) dm = [null, liq];
        }
        if (!dm) return null;
        const data = dm[1].split('/').reverse().join('-'), num = v => Number(String(v).replace(/\./g, '').replace(',', '.'));
        const ops = [];
        for (const linha of up.split('\n')) {
            const m = linha.match(/(?:^|\s)([CV])\s+(WIN|WDO|IND|DOL|BIT|WSP|ISP)\s*([FGHJKMNQUVXZ])\s*(\d{2})\b(?:\s+\d{2}\/\d{2}\/\d{4})?\s+(\d{1,5})\s+([\d.]+,\d{1,4})(?:\s+(DAY\s*TRADE|NORMAL))?/);
            if (m) ops.push({ cv: m[1], merc: m[2], cod: `${m[2]}${m[3]}${m[4]}`, q: +m[5], p: num(m[6]), dt: !m[7] || /DAY/.test(m[7]) });
        }
        if (!ops.length) return null;
        // custos: soma das linhas de taxa da nota (ou "total de custos/despesas" quando existir)
        const val = re => { const x = up.match(re); return x ? num(x[1]) : 0; };
        const abx = re => linhas ? valorAbaixo(linhas, re) : null;
        const totalCustos = abx(/^TOTAL\s+(DAS\s+)?DESPESAS$|^TOTAL\s+(DE\s+)?CUSTOS/) ?? (val(/TOTAL\s+(?:DE\s+)?(?:CUSTOS\s+OPERACIONAIS|DESPESAS)[^0-9\n]{0,30}([\d.]+,\d{2})/) ||
            [/TAXA\s+(?:DE\s+)?REGISTRO\s+BM&?F[^0-9]{0,20}([\d.]+,\d{2})/, /TAXAS?\s+BM&?F\s*\(EMOL\+F\.?\s*GAR\)[^0-9]{0,20}([\d.]+,\d{2})/, /TAXA\s+OPERACIONAL[^0-9]{0,20}([\d.]+,\d{2})/, /\bISS\b[^0-9]{0,20}([\d.]+,\d{2})/, /\bCORRETAGEM\b[^0-9]{0,20}([\d.]+,\d{2})/, /OUTROS\s+CUSTOS[^0-9]{0,20}([\d.]+,\d{2})/]
                .reduce((x, re) => x + val(re), 0));
        const irrf = abx(/^IRRF\s+DAY\s*TRADE/) ?? val(/I\.?R\.?R\.?F\.?\s*(?:DAY\s*TRADE)?[^0-9\n]{0,40}([\d.]+,\d{2})/);
        const ajusteDT = abx(/^AJUSTE\s+DE\s+DAY\s*TRADE$/);
        const trades = [], sobras = [];
        for (const cod of [...new Set(ops.map(o => o.cod))]) {
            const C = ops.filter(o => o.cod === cod && o.cv === 'C').map(o => ({ ...o })), V = ops.filter(o => o.cod === cod && o.cv === 'V').map(o => ({ ...o }));
            while (C.length && V.length) {
                const c = C[0], v = V[0], q = Math.min(c.q, v.q);
                trades.push({ data, ativo: cod, multiplicador: MULT[c.merc] || 1, direcao: 'compra', contratos: q, entrada: c.p, saida: v.p });
                c.q -= q; v.q -= q; if (!c.q) C.shift(); if (!v.q) V.shift();
            }
            [...C, ...V].forEach(o => sobras.push(`${o.cv === 'C' ? 'compra' : 'venda'} de ${o.q} ${cod} a ${o.p}`));
        }
        const totQ = trades.reduce((x, t) => x + t.contratos, 0) || 1;
        trades.forEach(t => { t.custos = Math.round(totalCustos * t.contratos / totQ * 100) / 100; });
        // conferência: soma dos resultados casados × "Ajuste de day trade" da nota (quando a nota informa)
        const bruto = Math.round(trades.reduce((x, t) => x + (t.saida - t.entrada) * t.multiplicador * t.contratos, 0) * 100) / 100;
        return { data, trades, sobras, totalCustos, irrf, ops: ops.length, bruto, ajusteDT };
    }
    // um PDF pode trazer várias notas (o extrato mensal da corretora: uma por pregão). Cada página é lida à parte e as páginas
    // da mesma nota (mesmo número, "Folha 2"…) são juntadas antes de ler. Devolve uma lista de notas.

    /* ---------- ZIP: abre no aparelho e devolve os PDFs de dentro (sem biblioteca: diretório central + DecompressionStream) ---------- */
    async function abrirZip(file) {
        const b = new Uint8Array(await file.arrayBuffer()), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder();
        let fim = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
        if (fim < 0) throw new Error('não parece um arquivo .zip');
        const n = dv.getUint16(fim + 10, true); let p = dv.getUint32(fim + 16, true); const out = [];
        for (let k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
            const flag = dv.getUint16(p + 8, true), met = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true),
                ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
            const nome = dec.decode(b.subarray(p + 46, p + 46 + ln)); p += 46 + ln + le + lc;
            const base = nome.split('/').pop();
            if (!/\.pdf$/i.test(base) || base.startsWith('._') || nome.includes('__MACOSX/')) continue;
            if (flag & 1) throw new Error(`${base}: o .zip tem senha; extraia no aparelho e escolha os PDFs`);
            const ini = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true), dados = b.subarray(ini, ini + tam);
            let bytes;
            if (met === 0) bytes = dados;
            else if (met === 8) {
                if (typeof DecompressionStream === 'undefined') throw new Error('este navegador não abre .zip; atualize ou extraia os PDFs');
                bytes = new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
            } else throw new Error(`${base}: compressão não suportada`);
            out.push(new File([bytes], base, { type: 'application/pdf' }));
        }
        return out;
    }
    async function lerNotasCorretagem(file) {
        const L = await linhasPdf(await file.arrayBuffer(), 120), grupos = [], porChave = new Map();
        for (const pg of [...new Set(L.map(l => l.pag))]) {
            const lp = L.filter(l => l.pag === pg), up = lp.map(l => l.texto).join('\n').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (!/NOTA DE (NEGOCIACAO|CORRETAGEM)/.test(up)) { if (grupos.length) grupos[grupos.length - 1].push(...lp); continue; }
            const nr = (up.match(/(?:NR\.?|N[º°O]\.?|NUMERO)\s*(?:DA\s*)?NOTA[\s\S]{0,200}?(?<![\d\/.,])(\d{3,12})(?![\d\/.,])/) || [])[1] || `p${pg}`;
            if (porChave.has(nr)) porChave.get(nr).push(...lp); else { const g = [...lp]; porChave.set(nr, g); grupos.push(g); }
        }
        return grupos.map(g => lerNotaBMF(g.map(l => l.texto).join('\n'), g)).filter(Boolean);
    }
    async function lerNotaCorretagem(file) { return (await lerNotasCorretagem(file))[0] || null; }
    async function lerArquivo(file) {
        const buf = await file.arrayBuffer(), u = new Uint8Array(buf.slice(0, 4));
        if (u[0] === 0x25 && u[1] === 0x50 && u[2] === 0x44 && u[3] === 0x46) {   // %PDF
            const r = lerNota(await textoPdf(buf));
            return r ? { formato: 'Nota de operação (renda fixa)', linhas: [r] } : { formato: null, linhas: [], motivo: 'PDF sem os dados de uma nota de aplicação ou resgate' };
        }
        const M = u[0] === 0x50 && u[1] === 0x4b ? await lerXlsx(buf) : lerCsv(new TextDecoder(/\uFFFD/.test(new TextDecoder().decode(buf.slice(0, 2000))) ? 'windows-1252' : 'utf-8').decode(buf));
        return mapear(M);
    }
    const definirSenhaPdf = v => { senhaPdf = String(v || ''); };
    window.LXImport = { definirSenhaPdf, lerArquivo, lerNota, lerNotaBMF, lerNotaCorretagem, lerNotasCorretagem, abrirZip, mapear, lerCsv, lerXlsx, codigoDe, numBR, dataISO };
})();
