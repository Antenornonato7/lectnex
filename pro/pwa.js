/* Lectnex PRO · instalação como app (PWA), indicador de conexão e atualização controlada de versão. */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    // sem internet: marca a página (o aviso com o horário dos números é do pro.js)
    const con = () => { document.documentElement.classList.toggle('offline', !navigator.onLine); };
    window.addEventListener('online', con); window.addEventListener('offline', con); con();
    // instalar na tela inicial (Android/Chrome/Edge); no iPhone a instalação é pelo menu Compartilhar
    let evInst = null;
    const botaoInstalar = () => {
        const m = $('user-menu'); if (!m || $('pwa-inst')) return;
        const b = document.createElement('button'); b.id = 'pwa-inst'; b.textContent = 'Instalar o app no aparelho';
        b.onclick = async () => { if (!evInst) return; evInst.prompt(); try { await evInst.userChoice; } catch (_) { } evInst = null; b.remove(); };
        m.insertBefore(b, m.querySelector('#logout'));
    };
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evInst = e; botaoInstalar(); });
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    // atualização controlada: a versão nova espera até a pessoa tocar em "Atualizar"
    const aviso = reg => {
        if ($('pwa-nova')) return;
        const d = document.createElement('div'); d.id = 'pwa-nova'; d.className = 'pwa-nova'; d.setAttribute('role', 'status');
        d.innerHTML = '<span>Nova versão do Lectnex PRO disponível.</span><button type="button">Atualizar</button>';
        d.querySelector('button').onclick = () => { if (reg.waiting) reg.waiting.postMessage('ATUALIZAR'); else location.reload(); };
        document.body.appendChild(d);
    };
    let recarregou = false, havia = !!navigator.serviceWorker.controller;   // primeira visita: o app só começa a guardar, sem recarregar a tela
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!havia) { havia = true; return; } if (recarregou) return; recarregou = true; location.reload(); });
    // abriu a cópia do aparelho e a versão nova terminou de baixar depois (sw.js)
    navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'PAGINA_NOVA') navigator.serviceWorker.getRegistration().then(r => aviso(r || {})).catch(() => { }); });
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { scope: './' }).then(reg => {
            if (reg.waiting && navigator.serviceWorker.controller) aviso(reg);
            reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) aviso(reg); }); });
            setInterval(() => reg.update().catch(() => { }), 60 * 60 * 1000);
        }).catch(() => { });
    });
})();
