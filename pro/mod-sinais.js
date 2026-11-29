/* Lectnex PRO · Indicadores Lectnex: conexão com o TradingView por webhook privado (Fase 3, estrutura).
   Endereço = função "tradingview" do Supabase + token aleatório gerado AQUI no navegador; o banco guarda só o hash SHA-256.
   O token aparece uma única vez. Os alertas chegam mesmo com o site fechado e ficam no histórico (pro_sinais).
   As regras dos indicadores (Âncora PRO, SMC PRO, Barra Elefante, Âncora + SMC 3.0) entram quando o dono enviar os códigos Pine originais. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const IND = [['ancora', 'LECTNEX ÂNCORA PRO', 'Máxima, mínima e 50% da âncora, projeções, alvos, stops, rompimentos e invalidações'],
        ['smc', 'LECTNEX SMC PRO', 'BOS, CHoCH, order blocks, FVG, liquidez e estrutura'],
        ['elefante', 'LECTNEX BARRA ELEFANTE', 'Barra compradora/vendedora, expansão de volatilidade, confirmação e invalidação'],
        ['ancora_smc', 'ÂNCORA + SMC PRO 3.0', 'Versão combinada: sinais que repetem a lógica do Âncora ou do SMC não contam em dobro']];
    const NOME = Object.fromEntries(IND.map(i => [i[0], i[1]]));
    const b64url = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
    const modelo = (ind, tipo, dir) => `{"id":"{{ticker}}-{{interval}}-{{time}}-${ind}-${tipo}","indicador":"${ind}","versao":"PRO","ticker":"{{ticker}}","timeframe":"{{interval}}","tipo":"${tipo}","direcao":"${dir}","preco":{{close}},"barra_em":"{{time}}","enviado_em":"{{timenow}}","confirmado":true}`;
    const quando = (ctx, s) => s ? new Date(s).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT)) : '—';
    const copiar = async (txt, btn) => { try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copiado'; } catch (_) { btn.textContent = 'Selecione e copie'; } setTimeout(() => { btn.textContent = 'Copiar'; }, 1800); };

    // aviso no celular: o aparelho é ligado à conta pelo OneSignal (mesmo app de notificações do site), com o id do usuário como external_id.
    // O SDK do OneSignal só é carregado quando o dono toca em "Ativar neste aparelho".
    const OS_APP = 'c0be7d93-6afb-4bb0-bf56-6f9171302071', OS_SAFARI = 'web.onesignal.auto.201c9c11-2835-4563-82b9-55a6f9094e87';
    let osPronto = null;
    function oneSignal() {
        if (osPronto) return osPronto;
        osPronto = new Promise((ok, falha) => {
            window.OneSignalDeferred = window.OneSignalDeferred || [];
            window.OneSignalDeferred.push(async OS => { try { await OS.init({ appId: OS_APP, safari_web_id: OS_SAFARI, serviceWorkerPath: 'push/OneSignalSDKWorker.js', serviceWorkerParam: { scope: '/push/' }, notifyButton: { enable: false } }); ok(OS); } catch (e) { falha(e); } });
            const sc = document.createElement('script'); sc.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; sc.defer = true; sc.onerror = () => falha(new Error('não foi possível carregar o serviço de notificações')); document.head.appendChild(sc);
        });
        return osPronto;
    }
    const prefsPush = ctx => Object.assign({ ativo: true, ini: '08:45', fim: '18:30', indicadores: ['ancora', 'smc', 'ancora_smc'] }, ctx.PREFS.sinaisPush || {});

    MODS.push({
        id: 'sinais',
        async html(ctx) {
            const [t, s, f] = await Promise.all([
                ctx.sb.from('pro_webhook_tokens').select('id,nome,final,ativo,criado_em,ultimo_uso').order('criado_em', { ascending: false }),
                ctx.sb.from('pro_sinais').select('*').order('recebido_em', { ascending: false }).limit(200),
                ctx.sb.from('pro_webhook_falhas').select('*').order('quando', { ascending: false }).limit(20)]);
            if (t.error || s.error) return `<div class="page-h"><h1>Trading Desk<span class="dot">·</span><em>Indicadores Lectnex</em></h1></div><div class="alert">A estrutura do webhook ainda não está no banco (${ctx.esc((t.error || s.error).message || '')}). Ela entra quando a Fase 3 for aprovada e aplicada.</div>`;
            const toks = t.data || [], sin = s.data || [], fal = f.data || [], hoje = new Date().toLocaleDateString('sv-SE', ctx.BRT);
            const ativos = toks.filter(x => x.ativo), deHoje = sin.filter(x => new Date(x.recebido_em).toLocaleDateString('sv-SE', ctx.BRT) === hoje), f24 = fal.filter(x => Date.now() - new Date(x.quando) < 864e5);
            const filtro = ctx.cache.sinFiltro || '', L = filtro ? sin.filter(x => x.indicador === filtro) : sin;
            const card = (lbl, v, sub, cor) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val" ${cor ? `style="color:${cor}"` : ''}>${v}</div><div class="sub">${sub}</div></div></div>`;
            const url = ((window.LX_PRO_CONFIG || {}).supabaseUrl || '') + '/functions/v1/tradingview?t=';
            return `<div class="page-h"><h1>Trading Desk<span class="dot">·</span><em>Indicadores Lectnex</em></h1></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:14px">
                ${card('Webhook', ativos.length ? 'Ativo' : 'Sem endereço', ativos.length ? `${ativos.length} endereço(s) válido(s)` : 'gere o endereço abaixo', ativos.length ? 'var(--pos)' : 'var(--gold2)')}
                ${card('Último alerta', sin[0] ? quando(ctx, sin[0].recebido_em) : '—', sin[0] ? `${ctx.esc(NOME[sin[0].indicador] || sin[0].indicador)} · ${ctx.esc(sin[0].ticker)}` : 'nenhum recebido ainda')}
                ${card('Alertas hoje', String(deHoje.length), `${sin.length} no histórico`)}
                ${card('Recusas em 24 h', String(f24.length), f24[0] ? ctx.esc(f24[0].motivo).slice(0, 60) : 'nenhuma', f24.length ? 'var(--warn)' : '')}
            </div>
            <div class="grid g2" style="align-items:start;margin-bottom:14px">
                <div class="panel"><h2>Conexão com o TradingView</h2>
                    <p class="small muted" style="margin:0 0 10px">O endereço leva um código aleatório (não é senha de nenhuma conta). Ele aparece <b>uma vez só</b>: cole no campo <b>Webhook URL</b> do alerta. Se vazar, revogue e gere outro.</p>
                    <div id="sg-novo"></div>
                    <button type="button" class="btn btn-gold" id="sg-gerar">${ativos.length ? 'Gerar outro endereço' : 'Gerar endereço do webhook'}</button>
                    ${toks.length ? `<table style="margin-top:14px"><thead><tr><th>Endereço</th><th>Criado</th><th>Último uso</th><th></th></tr></thead><tbody>${toks.map(x => `<tr><td class="num">…${ctx.esc(x.final)} ${x.ativo ? '<span class="pill forte">ativo</span>' : '<span class="pill">revogado</span>'}</td><td class="num">${quando(ctx, x.criado_em)}</td><td class="num">${quando(ctx, x.ultimo_uso)}</td><td class="r">${x.ativo ? `<button class="btn btn-ghost" style="min-height:32px;padding:0 10px" data-sg-revogar="${x.id}">Revogar</button>` : `<button class="btn btn-ghost" style="min-height:32px;padding:0 10px" data-sg-apagar="${x.id}">Apagar</button>`}</td></tr>`).join('')}</tbody></table>` : ''}
                </div>
                <div class="panel"><h2>Mensagem do alerta (JSON)</h2>
                    <p class="small muted" style="margin:0 0 8px">Cole no campo <b>Message</b> do alerta. Troque TIPO pelo evento (ex.: rompimento, invalidacao, bos, choch) e a direção (compra, venda ou neutro). Os campos entre chaves duplas o TradingView preenche sozinho.</p>
                    <select id="sg-ind" style="width:100%;min-height:40px;background:var(--bg2,var(--bg));color:var(--text);border:1px solid var(--line2);border-radius:6px;padding:0 8px;margin-bottom:8px">${IND.map(i => `<option value="${i[0]}">${i[1]}</option>`).join('')}</select>
                    <pre id="sg-json" class="mono" style="white-space:pre-wrap;word-break:break-all;background:var(--bg2,var(--bg));border:1px solid var(--line2);border-radius:8px;padding:10px;font-size:12px;margin:0">${ctx.esc(modelo('ancora', 'TIPO', 'compra'))}</pre>
                    <button type="button" class="btn btn-ghost" id="sg-copiar-json" style="margin-top:8px">Copiar</button>
                    <details class="como"><summary>Passo a passo no TradingView</summary><ol class="small" style="margin:8px 0 0;padding-left:18px;line-height:1.6">
                        <li>Webhook exige plano pago e <b>autenticação em dois fatores</b> ligada no TradingView.</li>
                        <li>No gráfico do WIN, crie o alerta no indicador (condição do Lectnex).</li>
                        <li>Frequência: <b>Uma vez por fechamento de barra</b> quando a regra precisa de barra confirmada (evita repintura). Use "confirmado":false só para avisos de barra aberta.</li>
                        <li>Em <b>Notificações</b>, ligue <b>Webhook URL</b> e cole o endereço gerado aqui.</li>
                        <li>Em <b>Mensagem</b>, cole o JSON acima (sem senha, sem chave, sem dados pessoais).</li>
                        <li>Crie o alerta. O primeiro disparo aparece no histórico abaixo; no TradingView, a coluna "Webhook status" do log mostra se chegou.</li></ol></details>
                </div>
            </div>
            ${(() => { const P = prefsPush(ctx), ios = /iphone|ipad|ipod/i.test(navigator.userAgent), inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone; return `<div class="panel" style="margin-bottom:14px"><h2>Aviso no celular</h2>
                <p class="small muted" style="margin:0 0 10px">Quando um alerta <b>confirmado</b> (barra fechada) e no horário chega, o aparelho ligado à sua conta recebe uma notificação. Alertas atrasados ou de barra aberta não avisam. O mesmo alerta nunca avisa duas vezes.</p>
                <div class="fgrid" style="max-width:760px">
                    <label class="full" style="flex-direction:row;align-items:center;gap:8px;color:var(--text)"><input type="checkbox" id="sp-ativo" ${P.ativo ? 'checked' : ''}> Avisar no celular</label>
                    <label>Das<input type="time" id="sp-ini" value="${ctx.esc(P.ini)}"></label><label>Até<input type="time" id="sp-fim" value="${ctx.esc(P.fim)}"></label>
                    <p class="full small" style="margin:0;display:flex;flex-wrap:wrap;gap:6px 16px">${IND.map(i => `<label style="flex-direction:row;align-items:center;gap:6px;color:var(--text)"><input type="checkbox" data-sp-ind="${i[0]}" ${P.indicadores.includes(i[0]) ? 'checked' : ''}> ${i[1].replace('LECTNEX ', '')}</label>`).join('')}</p>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px"><button type="button" class="btn btn-ghost" id="sp-salvar">Salvar preferências</button><button type="button" class="btn btn-gold" id="sp-ligar">Ativar neste aparelho</button><span id="sp-msg" class="small muted"></span></div>
                ${ios && !inst ? '<p class="small gold" style="margin:10px 0 0">No iPhone, a notificação só funciona com o PRO instalado na Tela de Início (Compartilhar → Adicionar à Tela de Início). Abra por lá e toque em "Ativar neste aparelho".</p>' : ''}
                <p class="small muted" style="margin:8px 0 0">Dias úteis (feriados da B3 não são descontados), horário de Brasília. Ative em cada aparelho que deve receber.</p></div>`; })()}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-bottom:14px">${IND.map(([k, n, d]) => { const q = sin.filter(x => x.indicador === k).length; return `<div class="panel"><h2 style="font-size:13.5px">${n}</h2><p class="small muted" style="margin:0 0 8px">${d}</p><span class="pill">${q ? q + ' alerta(s) recebido(s)' : 'aguardando o código Pine original'}</span></div>`; }).join('')}</div>
            <div class="panel" style="overflow-x:auto;margin-bottom:14px"><h2>Histórico de alertas <div class="seg">${[['', 'Todos'], ...IND.map(i => [i[0], i[1].replace('LECTNEX ', '').replace(' PRO 3.0', ' 3.0').replace(' PRO', '')])].map(([k, n]) => `<button type="button" data-sg-f="${k}" class="${filtro === k ? 'on' : ''}">${n}</button>`).join('')}</div></h2>
                ${L.length ? `<table><thead><tr><th>Recebido</th><th>Indicador</th><th>Ativo</th><th>TF</th><th>Evento</th><th>Direção</th><th class="r">Preço</th><th class="r">Stop</th><th class="r">Alvo</th><th>Estado</th></tr></thead><tbody>${L.map(x => `<tr><td class="num">${quando(ctx, x.recebido_em)}</td><td>${ctx.esc(NOME[x.indicador] || x.indicador)}</td><td>${ctx.esc(x.contrato || x.ticker)}</td><td class="num">${ctx.esc(x.timeframe)}</td><td>${ctx.esc(x.tipo)}</td><td><span class="d-dir ${x.direcao === 'compra' ? 'compra' : x.direcao === 'venda' ? 'venda' : ''}">${ctx.esc(x.direcao)}</span></td><td class="r num">${x.preco == null ? '—' : ctx.num(x.preco, 0)}</td><td class="r num">${x.stop == null ? '—' : ctx.num(x.stop, 0)}</td><td class="r num">${x.alvo == null ? '—' : ctx.num(x.alvo, 0)}</td><td class="small">${x.confirmado ? 'barra fechada' : '<span class="gold">barra aberta (pode repintar)</span>'}${x.atrasado ? ' · <span class="neg">atrasado</span>' : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum alerta recebido ainda. Gere o endereço, crie o alerta no TradingView e o primeiro disparo aparece aqui.</div>'}</div>
            <div class="panel" style="overflow-x:auto"><h2>Recusas recentes <span class="src">ORIGEM, TOKEN, FORMATO, REPLAY, LIMITE</span></h2>
                ${fal.length ? `<table><thead><tr><th>Quando</th><th>Motivo</th><th>IP</th></tr></thead><tbody>${fal.map(x => `<tr><td class="num">${quando(ctx, x.quando)}</td><td>${ctx.esc(x.motivo)}</td><td class="num">${ctx.esc(x.ip || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted" style="margin:0">Nenhuma recusa ligada à sua conta.</p>'}
                <p class="small muted" style="margin:10px 0 0">O servidor só aceita os 4 IPs oficiais de webhook do TradingView, até 30 alertas por minuto, JSON de até 4 KB, envio com no máximo 5 min de diferença do relógio (anti-replay) e ignora "id" repetido. Nada aqui executa ordens.</p></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$;
            document.querySelectorAll('[data-sg-f]').forEach(b => b.onclick = () => { ctx.cache.sinFiltro = b.dataset.sgF; ctx.render(); });
            const ind = $('sg-ind'); if (ind) ind.onchange = () => { $('sg-json').textContent = modelo(ind.value, 'TIPO', 'compra'); };
            const cj = $('sg-copiar-json'); if (cj) cj.onclick = () => copiar($('sg-json').textContent, cj);
            const g = $('sg-gerar'); if (g) g.onclick = async () => {
                g.disabled = true;
                try {
                    const tok = b64url(crypto.getRandomValues(new Uint8Array(32))), hash = await sha256(tok);
                    const { error } = await ctx.sb.from('pro_webhook_tokens').insert({ token_hash: hash, final: tok.slice(-4), nome: 'TradingView' });
                    if (error) throw error;
                    const url = ((window.LX_PRO_CONFIG || {}).supabaseUrl || '') + '/functions/v1/tradingview?t=' + tok;
                    await ctx.render();
                    const box = $('sg-novo'); if (box) {
                        box.innerHTML = `<div class="note" style="margin-bottom:10px"><b>Novo endereço (copie agora, ele não aparece de novo):</b><code id="sg-url" class="mono" style="display:block;word-break:break-all;margin:8px 0;font-size:12px">${ctx.esc(url)}</code><button type="button" class="btn btn-gold" id="sg-copiar-url">Copiar</button></div>`;
                        $('sg-copiar-url').onclick = e => copiar(url, e.target);
                    }
                } catch (e) { ctx.alertar('Não foi possível gerar: ' + (e.message || e)); g.disabled = false; }
            };
            const sv = $('sp-salvar'); if (sv) sv.onclick = () => {
                ctx.PREFS.sinaisPush = { ativo: $('sp-ativo').checked, ini: $('sp-ini').value || '08:45', fim: $('sp-fim').value || '18:30', indicadores: [...document.querySelectorAll('[data-sp-ind]:checked')].map(x => x.dataset.spInd) };
                ctx.salvarPrefs(); $('sp-msg').textContent = 'Preferências salvas.';
            };
            const lg = $('sp-ligar'); if (lg) lg.onclick = async () => {
                const msg = $('sp-msg'); lg.disabled = true; msg.textContent = 'Ligando…';
                try {
                    const id = ctx.usuario(); if (!id) throw new Error('sessão não encontrada');
                    const OS = await oneSignal();
                    await OS.Notifications.requestPermission();
                    if (!OS.Notifications.permission) throw new Error('as notificações estão bloqueadas neste navegador; libere nas configurações do site');
                    await OS.login(id);
                    msg.textContent = 'Este aparelho vai receber os avisos.';
                } catch (e) { msg.textContent = 'Não ativou: ' + (e.message || e); lg.disabled = false; }
            };
            document.querySelectorAll('[data-sg-revogar]').forEach(b => b.onclick = async () => { const { error } = await ctx.sb.from('pro_webhook_tokens').update({ ativo: false }).eq('id', b.dataset.sgRevogar); if (error) return ctx.alertar(error.message); ctx.render(); });
            document.querySelectorAll('[data-sg-apagar]').forEach(b => b.onclick = async () => { const { error } = await ctx.sb.from('pro_webhook_tokens').delete().eq('id', b.dataset.sgApagar); if (error) return ctx.alertar(error.message); ctx.render(); });
        }
    });
})();
