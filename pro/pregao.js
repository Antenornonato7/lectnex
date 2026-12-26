/* Lectnex PRO · calendário do pregão da B3: feriados, vésperas sem pregão e a Quarta-feira de Cinzas, sempre em horário de Brasília.
   Regra única do PRO: relógio do topo, Central, cotação automática, painel do LECTNEX, contratos vigentes e avisos de cotação parada perguntam aqui.
   As datas são as mesmas do site (LX.b3Holidays em assets/lectnex-core.js). tests/pro/pregao.test.cjs compara as listas dia a dia e com os
   ofícios da B3 (2026: 003/2026-VNC; 2027: 057/2026-VNC) e barra a publicação se alguma divergir.
   Ações e futuros (WIN, WDO) param nos mesmos dias. Na Quarta-feira de Cinzas os dois abrem às 13h e o fechamento não muda.
   Horários em vigor (páginas de horário da B3, conferidas em 26/12/2026): WIN 9h às 18h25, WDO 9h às 18h30, ações 10h às 17h55 com leilão até as 18h.
   No vencimento, o WIN que vence negocia só até as 18h. O relógio e a agenda seguem o WIN e o WDO; a cotação automática segue as ações (sessao().abre).
   A B3 costuma mudar a grade em março e novembro, com o horário de verão dos EUA: se mudar, é só trocar os minutos abaixo. */
(function (raiz) {
    'use strict';
    const DIA = 864e5, SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const ACOES = 600, FECHA = 1080, FUT = 540, CINZAS = 780;   // minutos do dia: 10h, 18h, 9h e 13h
    const FECHA_WIN = 1105, FECHA_WDO = 1110, FECHA_VENC = 1080;   // 18h25, 18h30 e 18h (WIN que vence no dia)
    const ms = iso => Date.parse(iso + 'T12:00:00Z'), isoDe = t => new Date(t).toISOString().slice(0, 10);
    const mais = (iso, n) => isoDe(ms(iso) + n * DIA), semana = iso => new Date(ms(iso)).getUTCDay();
    function pascoa(y) {
        const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
            i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114;
        return `${y}-${String(Math.floor(x / 31)).padStart(2, '0')}-${String(x % 31 + 1).padStart(2, '0')}`;
    }
    const anos = {};
    function ano(y) {
        if (anos[y]) return anos[y];
        const p = pascoa(y), F = { [mais(p, -48)]: 'Carnaval', [mais(p, -47)]: 'Carnaval', [mais(p, -2)]: 'Sexta-feira Santa', [mais(p, 60)]: 'Corpus Christi' };
        [['01-01', 'Ano Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência do Brasil'], ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'],
            ['12-24', 'Véspera de Natal'], ['12-25', 'Natal'], ['12-31', 'Véspera de Ano Novo']].forEach(([d, n]) => { F[`${y}-${d}`] = n; });
        if (y >= 2024) F[`${y}-11-20`] = 'Consciência Negra';
        return (anos[y] = { F, cinzas: mais(p, -46) });
    }
    const feriado = iso => ano(+iso.slice(0, 4)).F[iso] || null;          // nome do feriado, também quando cai no fim de semana
    const fds = iso => { const w = semana(iso); return w === 0 || w === 6; };
    const temPregao = iso => !fds(iso) && !feriado(iso);
    // horário do dia (em minutos): ações e futuros abrem em horas diferentes; null = sem pregão
    function sessao(iso) {
        if (!temPregao(iso)) return null;
        const c = ano(+iso.slice(0, 4)).cinzas === iso;
        return { abre: c ? CINZAS : ACOES, fecha: FECHA, abreFut: c ? CINZAS : FUT, fechaWin: FECHA_WIN, fechaWdo: FECHA_WDO, especial: c ? 'Quarta-feira de Cinzas' : null };
    }
    const proximo = iso => { do iso = mais(iso, 1); while (!temPregao(iso)); return iso; };      // primeiro pregão depois do dia
    const anterior = iso => { do iso = mais(iso, -1); while (!temPregao(iso)); return iso; };    // último pregão antes do dia
    const agora = d => { const s = (d ? new Date(d) : new Date()).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }); return { iso: s.slice(0, 10), min: +s.slice(11, 13) * 60 + +s.slice(14, 16) }; };
    const h = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
    const dm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    // "seg 9h" (abertura do WIN e do WDO); com a data quando há feriado no caminho ("seg 28/12 9h"), porque aí o próximo pregão não é o óbvio
    function volta(iso) {
        const p = proximo(iso); let pula = !!feriado(iso) && !fds(iso);
        for (let d = mais(iso, 1); d < p; d = mais(d, 1)) if (feriado(d) && !fds(d)) pula = true;
        const dia = `${SEM[semana(p)]}${pula ? ' ' + dm(p) : ''}`, hora = h(sessao(p).abreFut);
        return { iso: p, txt: `${dia} ${hora}`, frase: `${dia} às ${hora}` };   // selo curto e frase do aviso
    }
    /* Estado do pregão do WIN e do WDO agora. fase: antes | aberto | depois | sem. motivo: feriado de hoje (null no fim de semana).
       soWdo: entre 18h25 e 18h30 o WIN já fechou e só o WDO negocia. */
    function estado(d) {
        const { iso, min } = agora(d), s = sessao(iso), v = volta(iso), nome = fds(iso) ? null : feriado(iso);
        const fase = !s ? 'sem' : min < s.abreFut ? 'antes' : min < s.fechaWdo ? 'aberto' : 'depois', soWdo = fase === 'aberto' && min >= s.fechaWin;
        return { iso, min, fase, aberto: fase === 'aberto', soWdo, sessao: s, motivo: nome, volta: v, abre: s && h(s.abreFut), faltaAbrir: fase === 'antes' ? s.abreFut - min : null, faltaFechar: fase === 'aberto' ? (soWdo ? s.fechaWdo : s.fechaWin) - min : null };
    }
    /* Contratos vigentes de WIN e WDO, pela mesma regra do site (LX.liveContracts): valem até as 18h25 do último dia de negociação.
       WIN vence na quarta-feira mais próxima do dia 15 dos meses pares; WDO, no 1º dia de pregão do mês, e negocia até o pregão anterior.
       Se a data cair em dia sem pregão, passa para o pregão seguinte. */
    function contratos(d) {
        const { iso, min } = agora(d), y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1, util = x => temPregao(x) ? x : proximo(x);
        const vale = ult => ult > iso || (ult === iso && min < 1105);
        const acha = (serie, venc, ultimo) => { for (let k = 0; k < 15; k++) {
            const mm = (m + k) % 12, yy = y + Math.floor((m + k) / 12); if (serie === 'WIN' && mm % 2 === 0) continue;
            const v = venc(`${yy}-${String(mm + 1).padStart(2, '0')}`), u = ultimo(v);
            if (vale(u)) return { c: 'FGHJKMNQUVXZ'[mm] + String(yy).slice(2), v, ultimo: u }; } return null; };
        return {
            win: acha('WIN', k => { const o = (3 - semana(k + '-15') + 7) % 7; return util(mais(k + '-15', o <= 3 ? o : o - 7)); }, v => v),
            wdo: acha('WDO', k => util(k + '-01'), anterior)
        };
    }
    // WIN que vence no dia ("WING27") e a hora em que ele para; null nos outros dias
    const vencimentoWin = iso => { const w = temPregao(iso) ? contratos(iso + 'T12:00:00-03:00').win : null; return w && w.v === iso ? { cod: 'WIN' + w.c, fecha: FECHA_VENC } : null; };
    // dias sem pregão entre uma data e hoje (sem contar as pontas): folga do aviso de cotação parada
    const diasSemPregao = (de, ate) => { let n = 0; for (let d = mais(de, 1); d < ate; d = mais(d, 1)) if (!temPregao(d)) n++; return n; };
    const api = { feriado, temPregao, sessao, proximo, anterior, agora, volta, estado, contratos, vencimentoWin, diasSemPregao, hora: h };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.LXPregao = api;
})(typeof window !== 'undefined' ? window : globalThis);
