/* Lectnex PRO · conversa flutuante com o Lectnex AI (Gemini, plano gratuito).
   Botão redondo no canto; ao clicar abre um painel de conversa (no celular, tela cheia).
   Só vai para o Google o que você digita, com as últimas mensagens da conversa; nada da carteira. */
(function () {
    'use strict';
    const K = 'lxpro-chat', MAX = 30;
    const BRILHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.5 4.9 4.6 9 9.5 9.5-4.9.5-9 4.6-9.5 9.5-.5-4.9-4.6-9-9.5-9.5 4.9-.5 9-4.6 9.5-9.5Z" fill="currentColor"/><path d="M19 2.8c.2 1.3 1.2 2.3 2.5 2.5-1.3.2-2.3 1.2-2.5 2.5-.2-1.3-1.2-2.3-2.5-2.5 1.3-.2 2.3-1.2 2.5-2.5Z" fill="currentColor" opacity=".7"/></svg>';
    const FECHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const SUGESTOES = ['O que é ajuste diário do WIN?', 'Por que o payroll mexe no dólar?', 'Como funciona o come-cotas?', 'O que o Copom decide e como afeta o DI?'];
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = t => esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/^\s*[*-] (.+)$/gm, '• $1').replace(/\n/g, '<br>');
    const ler = () => { try { return JSON.parse(sessionStorage.getItem(K) || '[]'); } catch (_) { return []; } };
    const gravar = m => { try { sessionStorage.setItem(K, JSON.stringify(m.slice(-MAX))); } catch (_) { } };

    window.LXPRO_CHAT = function (ctx) {
        if (document.getElementById('ia-fab')) return;
        let msgs = ler(), ocupado = false;
        const fab = document.createElement('button');
        fab.id = 'ia-fab'; fab.type = 'button'; fab.className = 'ia-fab'; fab.setAttribute('aria-label', 'Conversar com o Lectnex AI'); fab.title = 'Lectnex AI · Gemini';
        fab.innerHTML = BRILHO;
        const box = document.createElement('section');
        box.id = 'ia-chat'; box.className = 'ia-chat'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Conversa com o Lectnex AI');
        box.innerHTML = `<header class="ia-ch"><span class="ia-av">${BRILHO}</span><div class="ia-tt"><b>Lectnex AI</b><span>Gemini · plano gratuito</span></div>
            <button type="button" class="ia-hb" data-ia="novo" title="Nova conversa" aria-label="Nova conversa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>
            <button type="button" class="ia-hb" data-ia="fechar" title="Fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
            <div class="ia-msgs" id="ia-msgs" aria-live="polite"></div>
            <form class="ia-form" id="ia-form"><textarea id="ia-in" rows="1" maxlength="600" placeholder="Pergunte ao Lectnex AI…" aria-label="Sua mensagem"></textarea>
            <button type="submit" class="ia-env" aria-label="Enviar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></form>
            <div class="ia-rod">Não escreva dados pessoais (carteira, valores, CPF). Respostas educacionais; confira dados que mudam.</div>`;
        document.body.append(fab, box);
        // v2.1: no celular o assistente fica no cabeçalho (nenhum botão flutuante sobre valores)
        const topo = document.querySelector('.top-actions'), priv = document.getElementById('privacy-btn');
        if (topo && !document.getElementById('ia-top')) { const b = document.createElement('button'); b.id = 'ia-top'; b.type = 'button'; b.className = 'icon-btn ia-top'; b.setAttribute('aria-label', 'Conversar com o Lectnex AI'); b.title = 'Lectnex AI'; b.innerHTML = BRILHO; b.onclick = () => fab.click(); topo.insertBefore(b, priv || topo.firstChild); }
        const $m = box.querySelector('#ia-msgs'), $in = box.querySelector('#ia-in'), $f = box.querySelector('#ia-form');

        function desenhar() {
            $m.innerHTML = msgs.length ? msgs.map(m => `<div class="ia-b ia-${m.r}${m.erro ? ' ia-err' : ''}">${m.r === 'm' ? fmt(m.t) : esc(m.t).replace(/\n/g, '<br>')}${m.r === 'm' && m.mod ? `<small>${m.mem ? 'da memória · ' : ''}${esc(m.mod)}</small>` : ''}</div>`).join('') + (ocupado ? '<div class="ia-b ia-m ia-dig"><i></i><i></i><i></i></div>' : '')
                : `<div class="ia-vazio"><span class="ia-av ia-av-g">${BRILHO}</span><b>Olá! Sou o Lectnex AI.</b><p>Tire dúvidas de mercado, futuros, renda fixa e imposto. Para contas da sua carteira, use as telas do PRO: elas calculam sem IA.</p>
                   <div class="ia-sug">${SUGESTOES.map(s => `<button type="button" data-ia-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
            $m.scrollTop = $m.scrollHeight;
        }
        function abrir(sim) {
            box.hidden = !sim; fab.classList.toggle('on', sim); fab.innerHTML = sim ? FECHA : BRILHO; document.documentElement.classList.toggle('ia-aberto', sim);
            if (sim) { desenhar(); if (innerWidth > 860) setTimeout(() => $in.focus(), 50); }
        }
        // mostra: o que aparece no balão; corpo: o que vai para o servidor (manchete sem conversa anterior usa a memória compartilhada)
        async function enviar(texto, extra) {
            texto = String(texto || '').trim(); if (texto.length < 2 || ocupado) return;
            const historico = msgs.filter(m => !m.erro).slice(-8).map(m => ({ r: m.r, t: m.t }));
            const corpo = extra && extra.manchete && !historico.length ? { tarefa: 'manchete', texto: extra.manchete } : { tarefa: 'pergunta', texto, historico };
            msgs.push({ r: 'u', t: texto }); ocupado = true; $in.value = ''; ajustar(); desenhar(); gravar(msgs);
            let r = {};
            try {
                const { data, error } = await ctx.sb.functions.invoke('gemini', { body: corpo });
                if (error) { try { r = await error.context.json(); } catch (_) { r = { mensagem: 'Não consegui falar com o assistente agora.' }; } } else r = data || {};
            } catch (_) { r = { mensagem: 'Sem conexão com o servidor.' }; }
            ocupado = false;
            if (r.resposta) msgs.push({ r: 'm', t: r.resposta, mod: r.modelo || '', mem: !!r.memoria });
            else msgs.push({ r: 'm', erro: true, t: r.erro === 'chave' ? 'A chave do Gemini ainda não está salva no Supabase.' : (r.mensagem || 'O assistente não respondeu agora. Tente de novo.') });
            gravar(msgs); desenhar();
        }
        const ajustar = () => { $in.style.height = 'auto'; $in.style.height = Math.min($in.scrollHeight, 120) + 'px'; };
        fab.onclick = () => abrir(box.hidden);
        box.addEventListener('click', e => {
            const a = e.target.closest('[data-ia]'); if (a) { if (a.dataset.ia === 'fechar') abrir(false); else { msgs = []; gravar(msgs); desenhar(); $in.focus(); } return; }
            const s = e.target.closest('[data-ia-s]'); if (s) enviar(s.dataset.iaS);
        });
        $f.onsubmit = e => { e.preventDefault(); enviar($in.value); };
        $in.addEventListener('input', ajustar);
        $in.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar($in.value); } });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) abrir(false); });
        window.LXPRO_CHAT_MANCHETE = n => {
            const t = `${n.titulo}${n.fonte ? ' (' + n.fonte + ')' : ''}`;
            abrir(true); enviar(`Explique esta manchete e como ela costuma mexer no WIN, no WDO e no DI: "${t}"`, { manchete: t });
        };
    };
})();
