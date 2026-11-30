/* Lectnex PRO · Indicador LECTNEX PRO 3.6 (SMC + Âncora + Elefante num só script) ligado ao TradingView por webhook privado.
   Endereço = função "tradingview" do Supabase + token aleatório gerado AQUI no navegador; o banco guarda só o hash SHA-256.
   O token aparece uma única vez. Os alertas chegam mesmo com o site fechado e ficam no histórico (pro_sinais).
   O script 3.6.1 (regras iguais às da 3.6, só com os alertas em JSON) é entregue ao dono em particular: o código não fica no site. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const TIPOS = [['entrada_smc', 'Entrada SMC', 'A+ / A++, varredura ou reteste (na abertura do candle, com candles já fechados)'],
        ['entrada_ancora_4h', 'Âncora 4H', 'continuação depois do 4H fechado além da zona e reteste da borda'],
        ['ancora_rompimento', 'Rompimento da Âncora', 'só se os sinais próprios da Âncora estiverem ligados no script'],
        ['dia_encerrado', 'Dia encerrado', 'limite de perda do dia em R atingido'],
        ['elefante', 'Barra Elefante', 'desligado por padrão no script (muitos alertas)'],
        ['elefante_volume', 'Elefante + volume', 'Elefante com volume acima da média']];
    const NOME = Object.assign(Object.fromEntries(TIPOS.map(t => [t[0], t[1]])), { teste: 'TESTE' });
    const PADRAO = ['entrada_smc', 'entrada_ancora_4h', 'ancora_rompimento', 'dia_encerrado'];
    const b64url = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
    const quando = (ctx, s) => s ? new Date(s).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT)) : '—';
    const copiar = async (txt, btn) => { try { await navigator.clipboard.writeText(txt); btn.textContent = 'Copiado'; } catch (_) { btn.textContent = 'Selecione e copie'; } setTimeout(() => { btn.textContent = 'Copiar'; }, 1800); };
    const extra = (x, k) => x && x.bruto && typeof x.bruto[k] === 'string' ? x.bruto[k] : '';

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
    const prefsPush = ctx => { const P = Object.assign({ ativo: true, ini: '08:45', fim: '18:30', tipos: PADRAO }, ctx.PREFS.sinaisPush || {}); if (!Array.isArray(P.tipos)) P.tipos = PADRAO; return P; };

    MODS.push({
        id: 'sinais',
        async html(ctx) {
            const [t, s, f] = await Promise.all([
                ctx.sb.from('pro_webhook_tokens').select('id,nome,final,ativo,criado_em,ultimo_uso').order('criado_em', { ascending: false }),
                ctx.sb.from('pro_sinais').select('*').order('recebido_em', { ascending: false }).limit(200),
                ctx.sb.from('pro_webhook_falhas').select('*').order('quando', { ascending: false }).limit(20)]);
            if (t.error || s.error) return `<div class="page-h"><h1>Trading Desk<span class="dot">·</span><em>Indicador LECTNEX</em></h1></div><div class="alert">Não foi possível ler os alertas (${ctx.esc((t.error || s.error).message || '')}).</div>`;
            const toks = t.data || [], sin = s.data || [], fal = f.data || [], hoje = new Date().toLocaleDateString('sv-SE', ctx.BRT);
            const ativos = toks.filter(x => x.ativo), deHoje = sin.filter(x => new Date(x.recebido_em).toLocaleDateString('sv-SE', ctx.BRT) === hoje), f24 = fal.filter(x => Date.now() - new Date(x.quando) < 864e5);
            const filtro = ctx.cache.sinFiltro || '', L = filtro ? sin.filter(x => x.tipo === filtro) : sin;
            const card = (lbl, v, sub, cor) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val" ${cor ? `style="color:${cor}"` : ''}>${v}</div><div class="sub">${sub}</div></div></div>`;
            const P = prefsPush(ctx), ios = /iphone|ipad|ipod/i.test(navigator.userAgent), inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
            const evento = x => `${ctx.esc(NOME[x.tipo] || x.tipo)}${extra(x, 'grau') && extra(x, 'grau') !== '4H' && x.tipo.startsWith('entrada') ? ` <b class="gold">${ctx.esc(extra(x, 'grau'))}</b>` : ''}`;
            return `<div class="page-h"><h1>Trading Desk<span class="dot">·</span><em>Indicador LECTNEX</em></h1></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:14px">
                ${card('Webhook', ativos.length ? 'Ativo' : 'Sem endereço', ativos.length ? `${ativos.length} endereço(s) válido(s)` : 'gere o endereço abaixo', ativos.length ? 'var(--pos)' : 'var(--gold2)')}
                ${card('Último alerta', sin[0] ? quando(ctx, sin[0].recebido_em) : '—', sin[0] ? `${ctx.esc(NOME[sin[0].tipo] || sin[0].tipo)} · ${ctx.esc(sin[0].contrato || sin[0].ticker)}` : 'nenhum recebido ainda')}
                ${card('Alertas hoje', String(deHoje.length), `${deHoje.filter(x => x.tipo.startsWith('entrada')).length} entrada(s) · ${sin.length} no histórico`)}
                ${card('Recusas em 24 h', String(f24.length), f24[0] ? ctx.esc(f24[0].motivo).slice(0, 60) : 'nenhuma', f24.length ? 'var(--warn)' : '')}
            </div>
            <div class="panel" style="margin-bottom:14px;border-color:rgba(212,175,55,.45)"><h2>LECTNEX PRO 3.6 <span class="src">WIN · 9 MIN · SMC + ÂNCORA + ELEFANTE</span></h2>
                <p class="small muted" style="margin:0 0 10px">Um script só. Motor SMC (setup em [2], confirmação fechada em [1], sinal na abertura); grau A+ = SMC + Elefante ou Âncora, A++ = SMC + Elefante + Âncora; Âncora 4H; viés diário como filtro; breakeven em 1R; trava diária em R. A versão <b>3.6.1</b> tem as mesmas regras e só envia os eventos para cá.</p>
                <div style="display:flex;flex-wrap:wrap;gap:6px">${TIPOS.map(([k, n]) => { const q = sin.filter(x => x.tipo === k).length; return `<span class="pill ${q ? 'forte' : ''}">${n}: ${q}</span>`; }).join('')}</div></div>
            <div class="grid g2" style="align-items:start;margin-bottom:14px">
                <div class="panel"><h2>Conexão com o TradingView</h2>
                    <p class="small muted" style="margin:0 0 10px">O endereço leva um código aleatório (não é senha de nenhuma conta). Ele aparece <b>uma vez só</b>: cole no campo <b>Webhook URL</b> do alerta. Se vazar, revogue e gere outro.</p>
                    <div id="sg-novo"></div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn btn-gold" id="sg-gerar">${ativos.length ? 'Gerar outro endereço' : 'Gerar endereço do webhook'}</button>${ativos.length ? '<button type="button" class="btn btn-ghost" id="sg-teste">Enviar alerta de teste</button>' : ''}</div>
                    <div id="sg-teste-res" aria-live="polite"></div>
                    ${toks.length ? `<table style="margin-top:14px"><thead><tr><th>Endereço</th><th>Criado</th><th>Último uso</th><th></th></tr></thead><tbody>${toks.map(x => `<tr><td class="num">…${ctx.esc(x.final)} ${x.ativo ? '<span class="pill forte">ativo</span>' : '<span class="pill">revogado</span>'}</td><td class="num">${quando(ctx, x.criado_em)}</td><td class="num">${quando(ctx, x.ultimo_uso)}</td><td class="r">${x.ativo ? `<button class="btn btn-ghost" style="min-height:32px;padding:0 10px" data-sg-revogar="${x.id}">Revogar</button>` : `<button class="btn btn-ghost" style="min-height:32px;padding:0 10px" data-sg-apagar="${x.id}">Apagar</button>`}</td></tr>`).join('')}</tbody></table>` : ''}
                </div>
                <div class="panel"><h2>Configurar no TradingView</h2>
                    <ol class="small" style="margin:0;padding-left:18px;line-height:1.7">
                        <li>No editor Pine, troque o script pela versão <b>LECTNEX PRO 3.6.1</b> (o arquivo que eu te mandei; o código não fica no site). As regras são as mesmas da 3.6.</li>
                        <li>No gráfico do WIN em <b>9 minutos</b>, crie <b>um</b> alerta: condição <b>LECTNEX 3</b> → <b>"Qualquer chamada de função alert()"</b>. A frequência de cada evento já vem do script.</li>
                        <li>Em <b>Notificações</b>, ligue <b>Webhook URL</b> e cole o endereço gerado ao lado. O campo Mensagem pode ficar como está: o script manda o próprio JSON.</li>
                        <li>Webhook exige plano pago e <b>autenticação em dois fatores</b> ligada no TradingView.</li>
                        <li>No grupo <b>10. Lectnex PRO (webhook)</b> das configurações do indicador, escolha o que enviar (entradas, Âncora, Elefante, dia encerrado).</li>
                        <li>Os alertas de <b>alertcondition</b> antigos continuam funcionando; para não duplicar, use só o alerta novo para o PRO.</li></ol>
                </div>
            </div>
            <div class="panel" style="margin-bottom:14px"><h2>Aviso no celular</h2>
                <p class="small muted" style="margin:0 0 10px">Quando um evento escolhido chega dentro do horário, o aparelho ligado à sua conta recebe uma notificação. Alertas atrasados não avisam e o mesmo alerta nunca avisa duas vezes.</p>
                <div class="fgrid" style="max-width:760px">
                    <label class="full" style="flex-direction:row;align-items:center;gap:8px;color:var(--text)"><input type="checkbox" id="sp-ativo" ${P.ativo ? 'checked' : ''}> Avisar no celular</label>
                    <label>Das<input type="time" id="sp-ini" value="${ctx.esc(P.ini)}"></label><label>Até<input type="time" id="sp-fim" value="${ctx.esc(P.fim)}"></label>
                    <p class="full small" style="margin:0;display:flex;flex-wrap:wrap;gap:6px 16px">${TIPOS.map(([k, n]) => `<label style="flex-direction:row;align-items:center;gap:6px;color:var(--text)"><input type="checkbox" data-sp-tipo="${k}" ${P.tipos.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</p>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px"><button type="button" class="btn btn-ghost" id="sp-salvar">Salvar preferências</button><button type="button" class="btn btn-gold" id="sp-ligar">Ativar neste aparelho</button><span id="sp-msg" class="small muted"></span></div>
                ${ios && !inst ? '<p class="small gold" style="margin:10px 0 0">No iPhone, a notificação só funciona com o PRO instalado na Tela de Início (Compartilhar → Adicionar à Tela de Início). Abra por lá e toque em "Ativar neste aparelho".</p>' : ''}
                <p class="small muted" style="margin:8px 0 0">Dias úteis (feriados da B3 não são descontados), horário de Brasília. Ative em cada aparelho que deve receber.</p></div>
            <div class="panel" style="overflow-x:auto;margin-bottom:14px"><h2>Histórico de alertas <div class="seg">${[['', 'Todos'], ...TIPOS.filter(x => x[0] !== 'elefante_volume').map(x => [x[0], x[1]])].map(([k, n]) => `<button type="button" data-sg-f="${k}" class="${filtro === k ? 'on' : ''}">${n}</button>`).join('')}</div></h2>
                ${L.length ? `<table><thead><tr><th>Recebido</th><th>Evento</th><th>Setup</th><th>Ativo</th><th>Direção</th><th class="r">Entrada</th><th class="r">Stop</th><th class="r">Alvo</th><th>Viés</th><th>Estado</th></tr></thead><tbody>${L.map(x => `<tr><td class="num">${quando(ctx, x.recebido_em)}</td><td>${evento(x)}</td><td class="small">${ctx.esc(extra(x, 'setup') || '—')}</td><td>${ctx.esc(x.contrato || x.ticker)} <span class="muted small">${ctx.esc(x.timeframe)}m</span></td><td>${x.direcao === 'neutro' ? '—' : `<span class="d-dir ${x.direcao === 'compra' ? 'compra' : 'venda'}">${ctx.esc(x.direcao)}</span>`}</td><td class="r num">${x.preco == null ? '—' : ctx.num(x.preco, 0)}</td><td class="r num">${x.stop == null ? '—' : ctx.num(x.stop, 0)}</td><td class="r num">${x.alvo == null ? '—' : ctx.num(x.alvo, 0)}</td><td class="small">${ctx.esc(extra(x, 'vies') || '—')}</td><td class="small">${x.atrasado ? '<span class="neg">atrasado</span>' : 'no horário'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum alerta recebido ainda. Gere o endereço, crie o alerta no TradingView com a versão 3.6.1 e o primeiro evento aparece aqui.</div>'}</div>
            <div class="panel" style="overflow-x:auto"><h2>Recusas recentes <span class="src">ORIGEM, TOKEN, FORMATO, REPLAY, LIMITE</span></h2>
                ${fal.length ? `<table><thead><tr><th>Quando</th><th>Motivo</th><th>IP</th></tr></thead><tbody>${fal.map(x => `<tr><td class="num">${quando(ctx, x.quando)}</td><td>${ctx.esc(x.motivo)}</td><td class="num">${ctx.esc(x.ip || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted" style="margin:0">Nenhuma recusa ligada à sua conta.</p>'}
                <p class="small muted" style="margin:10px 0 0">O servidor só aceita os 4 IPs oficiais de webhook do TradingView, até 30 alertas por minuto, JSON de até 4 KB, envio com no máximo 5 min de diferença do relógio (anti-replay) e ignora alerta repetido. Nada aqui executa ordens.</p></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$;
            document.querySelectorAll('[data-sg-f]').forEach(b => b.onclick = () => { ctx.cache.sinFiltro = b.dataset.sgF; ctx.render(); });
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
            // alerta de teste: passa pelo servidor real (validação, gravação e aviso no celular), confere o histórico e apaga o teste
            const te = $('sg-teste'); if (te) te.onclick = async () => {
                const box = $('sg-teste-res'), linha = (ok, t) => `<div class="small" style="margin-top:6px">${ok === null ? '⏳' : ok ? '✅' : '❌'} ${t}</div>`;
                te.disabled = true; box.innerHTML = linha(null, 'Enviando alerta de teste ao servidor…');
                try {
                    const { data, error } = await ctx.sb.functions.invoke('tradingview?teste=1', { body: { teste: true } });
                    if (error) { let m = error.message; try { const j = await error.context.json(); if (j && j.erro) m = j.erro; } catch (_) { } throw new Error(m); }
                    let achou = null; for (let i = 0; i < 8 && !achou; i++) { await new Promise(r => setTimeout(r, 600)); const q = await ctx.sb.from('pro_sinais').select('id').eq('evento_id', data.evento_id).maybeSingle(); achou = q.data; }
                    const pushTxt = { 'enviado': 'Notificação enviada: confira o celular em alguns segundos.', 'nenhum aparelho ativado': 'Nenhum aparelho ligado: toque em "Ativar neste aparelho" no celular e teste de novo.', 'segredos do OneSignal ausentes': 'Aviso no celular desligado no servidor (faltam os segredos do OneSignal).' }[data.push] || ('Aviso no celular: ' + data.push);
                    box.innerHTML = linha(true, 'Servidor recebeu e validou o alerta.') + linha(!!achou, achou ? 'Gravado no histórico.' : 'Não apareceu no histórico.') + linha(data.push === 'enviado', ctx.esc(pushTxt))
                        + '<div class="small muted" style="margin-top:6px">O teste é apagado sozinho em 20 s.</div>';
                    if (achou) setTimeout(async () => { await ctx.sb.from('pro_sinais').delete().eq('id', achou.id); if (ctx.$('sg-teste')) ctx.render(); }, 20000);
                } catch (e) { box.innerHTML = linha(false, 'Teste falhou: ' + ctx.esc(e.message || String(e))); }
                te.disabled = false;
            };
            const sv = $('sp-salvar'); if (sv) sv.onclick = () => {
                ctx.PREFS.sinaisPush = { ativo: $('sp-ativo').checked, ini: $('sp-ini').value || '08:45', fim: $('sp-fim').value || '18:30', tipos: [...document.querySelectorAll('[data-sp-tipo]:checked')].map(x => x.dataset.spTipo) };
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
