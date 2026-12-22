/* Lectnex PRO · prévia: treino de DEMONSTRAÇÃO do Lectnex Fit (só na prévia; nunca vai para /pro).
   Só grava se o aparelho ainda não tiver nada do Fit, para a Central mostrar o card "Treino de hoje". */
(function () {
    try {
        if (/[?&]papel=membro/.test(location.search)) { localStorage.removeItem('lectnexfit.v1'); return; }   // a 2ª pessoa começa sem treino (no aparelho dela não há nada do Fit)
        if (localStorage.getItem('lectnexfit.v1')) return;
        const d = 864e5, seg = (() => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.getTime(); })();
        const ex = (e, s, r, rest) => ({ e, s, r, rest, slot: e });
        const A = { id: 'a', l: 'A', name: 'Superior', ex: [ex('supino-reto', 3, '6-10', 120), ex('remada-curvada', 3, '6-10', 120), ex('crossover', 3, '10-15', 60), ex('desenv-halter', 3, '6-10', 90), ex('puxada-frontal', 3, '6-10', 90), ex('rosca-direta', 3, '8-12', 60)] };
        const B = { id: 'b', l: 'B', name: 'Inferior', ex: [ex('agachamento', 3, '6-10', 150), ex('leg-press', 3, '8-12', 90), ex('stiff', 3, '8-12', 90), ex('panturrilha-pe', 3, '12-15', 45)] };
        const ses = [0, 2].filter(k => seg + k * d < Date.now() - d / 2).map((k, i) => ({ id: 's' + i, date: seg + k * d + 18 * 36e5, end: seg + k * d + 18.8 * 36e5, name: i ? 'Inferior' : 'Superior', l: i ? 'B' : 'A', ex: [] }));
        localStorage.setItem('lectnexfit.v1', JSON.stringify({ v: 1, unit: 'kg', rest: 90, prof: { days: 4 }, plan: { days: [A, B, Object.assign({}, A, { id: 'c', l: 'C' }), Object.assign({}, B, { id: 'd', l: 'D' })], next: 0, phase: 0 }, custom: [], sessions: ses, gone: [], delq: [], cur: null, upd: Date.now() }));
    } catch (_) { }
})();
