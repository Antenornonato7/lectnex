/* Lectnex PRO · Nota do site (18/12/2026).
   Escreve a "Nota do Antenor" (bloco com nome e foto na home do site) e a frase da "Abertura em 1 minuto" (8h45).
   Grava na tabela public.site_notas (supabase/migrations/0022_site_notas.sql): o site lê só o que está publicado,
   e só o e-mail autorizado do PRO escreve. O texto vai para o site do jeito que está aqui: nada é reescrito. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const LIM = { nota: 400, abertura: 160 };
    const NOME = { nota: 'Nota do Antenor', abertura: 'Frase da Abertura' };
    const ONDE = { nota: 'Aparece na home do site, com seu nome, até você publicar a próxima.', abertura: 'Aparece só hoje, na Abertura das 8h45 (dias de pregão, até 10h30).' };
    const horaAgora = () => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':'); return `${+p[0]}h${p[1]}`; };

    async function lista(ctx) {
        const r = await ctx.sb.from('site_notas').select('id,tipo,data,hora,texto,publicada,criado_em').order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(20);
        if (r.error) throw r.error;
        return r.data || [];
    }

    MODS.push({
        id: 'site',
        async html(ctx) {
            let L = [], erro = null;
            try { L = await lista(ctx); } catch (e) { erro = e; }
            const semTabela = erro && /site_notas|relation|does not exist|schema cache/i.test(erro.message || '');
            const tipo = ctx.PREFS.siteTipo === 'abertura' ? 'abertura' : 'nota';
            const linha = n => `<div class="sn-item" style="padding:10px 0;border-bottom:1px solid var(--line)">
                <div class="small mono muted">${ctx.esc(NOME[n.tipo])} · ${ctx.dBR(n.data)}${n.hora ? ' · ' + ctx.esc(n.hora) : ''} · ${n.publicada ? '<span class="pos">no ar</span>' : '<span class="muted">fora do ar</span>'}</div>
                <div style="margin:4px 0 6px;white-space:pre-wrap">${ctx.esc(n.texto)}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="button" class="btn" data-sn-pub="${n.id}" data-v="${n.publicada ? '0' : '1'}">${n.publicada ? 'Tirar do ar' : 'Pôr no ar'}</button>
                    <button type="button" class="btn" data-sn-del="${n.id}">Apagar</button></div></div>`;
            return `<div class="page-h"><h1>Site<span class="dot">·</span><em>Nota do site</em></h1></div>
            ${semTabela ? `<div class="alert"><b>Falta criar a tabela das notas no banco.</b> Abra o Supabase › SQL Editor, cole o arquivo <span class="mono">supabase/migrations/0022_site_notas.sql</span> do repositório e rode uma vez.</div>` : erro ? `<div class="alert">Não foi possível ler as notas: ${ctx.esc(erro.message || String(erro))}</div>` : ''}
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Escrever</h2>
                <div class="seg" role="group" aria-label="Tipo" style="margin:0 0 10px">
                    <button type="button" data-sn-tipo="nota" class="${tipo === 'nota' ? 'on' : ''}">Nota do Antenor</button>
                    <button type="button" data-sn-tipo="abertura" class="${tipo === 'abertura' ? 'on' : ''}">Frase da Abertura</button></div>
                <p class="small muted" style="margin:0 0 8px" id="sn-onde">${ONDE[tipo]}</p>
                <form id="sn-form" autocomplete="off">
                    <label class="full">Texto<textarea id="sn-texto" rows="5" maxlength="${LIM[tipo]}" required style="width:100%;font-size:16px" placeholder="${tipo === 'nota' ? 'Duas ou três frases sobre o pregão, do seu jeito.' : 'Ex.: Dia de IPCA-15 cedo. Prefiro esperar o número sair.'}"></textarea></label>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:6px">
                        <span class="small mono muted" id="sn-conta">0/${LIM[tipo]}</span>
                        <label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="sn-agora" checked> Publicar agora</label></div>
                    <div style="margin-top:10px"><button class="btn btn-gold" type="submit" style="width:100%;min-height:44px">Publicar no site</button></div>
                    <p class="small muted" style="margin:8px 0 0">Educacional: nada de recomendação de compra ou venda. O texto vai exatamente como está aqui.</p>
                </form></div>
            <div class="panel"><h2>Publicadas <span class="src">ÚLTIMAS 20</span></h2>
                ${L.length ? L.map(linha).join('') : '<p class="small muted">Nenhuma nota ainda.</p>'}
                <p class="small muted" style="margin:10px 0 0"><a href="../index.html#ed-nota" target="_blank" rel="noopener">Ver no site →</a> (aparece em até 1 minuto)</p></div>
            </div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('sn-form'); if (!f) return;
            const tipo = () => ctx.PREFS.siteTipo === 'abertura' ? 'abertura' : 'nota';
            const t = $('sn-texto'), conta = () => { $('sn-conta').textContent = `${t.value.length}/${LIM[tipo()]}`; };
            t.oninput = conta;
            document.querySelectorAll('[data-sn-tipo]').forEach(b => b.onclick = () => { ctx.PREFS.siteTipo = b.dataset.snTipo; ctx.salvarPrefs(); ctx.render(); });
            f.onsubmit = async e => {
                e.preventDefault();
                const texto = t.value.trim(); if (texto.length < 3) return;
                const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Publicando…';
                const r = await ctx.sb.from('site_notas').insert({ tipo: tipo(), texto: texto.slice(0, LIM[tipo()]), data: ctx.hoje(), hora: horaAgora(), publicada: $('sn-agora').checked });
                if (r.error) { btn.disabled = false; btn.textContent = 'Publicar no site'; return ctx.alertar('Não publicou: ' + r.error.message); }
                const msg = $('sn-agora').checked ? '✓ Publicada. Aparece no site em até 1 minuto.' : '✓ Guardada fora do ar.'; ctx.render(); (ctx.aviso || ctx.alertar)(msg);
            };
            document.querySelectorAll('[data-sn-pub]').forEach(b => b.onclick = async () => {
                const r = await ctx.sb.from('site_notas').update({ publicada: b.dataset.v === '1' }).eq('id', b.dataset.snPub);
                if (r.error) return ctx.alertar(r.error.message); ctx.render();
            });
            document.querySelectorAll('[data-sn-del]').forEach(b => b.onclick = async () => {
                if (!confirm('Apagar esta nota de vez? Não dá para desfazer.')) return;
                const r = await ctx.sb.from('site_notas').delete().eq('id', b.dataset.snDel);
                if (r.error) return ctx.alertar(r.error.message); ctx.render();
            });
        }
    });
})();
