/* Lectnex · tela de abertura do PRO e do Fit.
   Aparece só no app instalado (tela inicial do celular), uma vez por sessão, e some quando a página termina de carregar.
   No iPhone, as imagens apple-touch-startup-image mostram a mesma arte antes do app abrir, então a troca é contínua.
   ?abertura=1 mostra a tela no navegador comum (para prévia); um toque fecha. */
(function () {
    var el = document.getElementById('lx-abre'); if (!el) return;
    var previa = /[?&]abertura=1/.test(location.search);
    var instalado = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    var ja = false; try { ja = sessionStorage.getItem('lx-abre') === '1'; } catch (e) { }
    if (!previa && (!instalado || ja)) { el.parentNode.removeChild(el); return; }
    try { sessionStorage.setItem('lx-abre', '1'); } catch (e) { }
    el.hidden = false;
    var t0 = Date.now(), fechou = false;
    function fechar(rapido) {
        if (fechou) return; fechou = true;
        setTimeout(function () { el.classList.add('sai'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 450); }, rapido ? 0 : Math.max(0, 900 - (Date.now() - t0)));
    }
    el.addEventListener('click', function () { fechar(true); });
    if (previa) return;
    if (document.readyState === 'complete') fechar(); else addEventListener('load', function () { fechar(); });
    setTimeout(function () { fechar(); }, 3500);
})();
