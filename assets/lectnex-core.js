/* =====================================================================================
   LECTNEX CORE — núcleo compartilhado por todas as páginas
   - Dados reais: Banco Central (SGS / PTAX / Focus, via data/bcb.json, data/ptax.json e data/focus.json gravados pelos robôs) e AwesomeAPI (câmbio, cripto)
   - Calendário B3: feriados, dias úteis, vencimentos de WIN, WDO, DI1 e opções
   - Status dos pregões, relógio, tema claro/escuro e widgets TradingView
   Nenhuma dependência externa. Carregue com <script src="assets/lectnex-core.js?v=20261220f"></script>
   ===================================================================================== */
(function () {
    'use strict';

    const LX = (window.LX = window.LX || {});

    /* ------------------------------------------------------------------ CONFIG */
    LX.config = Object.assign({}, LX.config || {}, {
        // Valores de referência usados até a resposta das APIs (ou se elas falharem).
        // Atualize aqui quando necessário — a página mostra a data de referência.
        fallback: {
            refDate: '09/12/2026',
            selic: 13.75,          // Meta Selic — mantida pelo Copom na 283ª reunião (09/12/2026)
            cdi: 13.65,            // Taxa DI / Selic efetiva (% a.a.)
            ipca12m: 4.82,         // IPCA acumulado 12 meses até nov/2026 (IBGE, 11/12/2026)
            ipcaMes: 0.36,         // IPCA nov/2026
            ipcaRef: 'nov/2026'
        }
    });
    // Sem token de API aqui: este arquivo é público. Cotações de ações vêm de data/cotacoes.json (robô no GitHub Actions,
    // token da brapi só no Secret BRAPI_TOKEN). tests/segredos_guarda.py barra qualquer token no código público.
    // Newsletter (Buttondown): usuário da conta. Vazio = formulários de inscrição ficam escondidos.
    LX.config.newsletter = 'lectnex';
    LX.config.telegram = 'lectnex';   // canal público t.me/lectnex
    LX.config.discord = 'https://discord.gg/kM6YcQA82P';
    LX.config.whatsapp = '';   // link do canal do WhatsApp (https://whatsapp.com/channel/...); vazio = o link não aparece no topo   // convite permanente do servidor (criado pelo bot, entra em #boas-vindas)
    LX.config.onesignal = 'c0be7d93-6afb-4bb0-bf56-6f9171302071';
    LX.config.ga = 'G-5D8GS46BN1';   // Google Analytics 4 (ID G-XXXXXXX). Vazio = desligado. Só grava cookies depois do "Aceitar" (LGPD).
    LX.config.onesignalSafari = 'web.onesignal.auto.201c9c11-2835-4563-82b9-55a6f9094e87';         // App ID do OneSignal (notificações no celular); vazio = desligado

    /* ------------------------------------------------------------------ FORMATOS */
    const nfCache = {};  // formatadores reaproveitados: criar um por número era o que mais pesava na montagem das tabelas
    const nf = (min, max) => nfCache[min + ':' + max] || (nfCache[min + ':' + max] = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max }));
    LX.num = (v, d = 2) => (v == null || isNaN(v)) ? '—' : nf(d, d).format(v);
    LX.brl = (v, d = 2) => (v == null || isNaN(v)) ? '—' : 'R$ ' + nf(d, d).format(v);
    LX.pct = (v, d = 2, sign = false) => (v == null || isNaN(v)) ? '—' : (sign && v > 0 ? '+' : '') + nf(d, d).format(v).replace(/^-/, '−') + '%';
    LX.signClass = (v) => v > 0 ? 'text-emerald-600 dark:text-emerald-400' : (v < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500');
    LX.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    /* ------------------------------------------------------------------ DATAS (fuso de Brasília) */
    const pad = (n) => String(n).padStart(2, '0');
    LX.iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    LX.br = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    LX.brShort = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
    LX.weekday = (d) => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()];

    // "Agora" em horário de Brasília, como objeto Date local com os campos de SP
    // O formatador é criado uma vez só: montar um Intl.DateTimeFormat a cada chamada custava ~90 ms na abertura no celular
    let fmtBRT, agoraSeg = -1, agoraBRT;
    LX.nowBRT = function () {
        const seg = Math.floor(Date.now() / 1000);  // mesma resposta dentro do mesmo segundo (é chamado dezenas de vezes na abertura)
        if (seg === agoraSeg) return new Date(agoraBRT);
        fmtBRT = fmtBRT || new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        });
        const parts = fmtBRT.formatToParts(new Date(seg * 1000)).reduce((a, p) => (a[p.type] = p.value, a), {});
        agoraSeg = seg; agoraBRT = +new Date(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
        return new Date(agoraBRT);
    };
    LX.todayBRT = function () { const n = LX.nowBRT(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

    // Hora/minuto num fuso qualquer
    const fmtFuso = {};
    function hmIn(tz) {
        const p = (fmtFuso[tz] = fmtFuso[tz] || new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }))
            .formatToParts(new Date()).reduce((a, x) => (a[x.type] = x.value, a), {});
        return { min: (+p.hour % 24) * 60 + +p.minute, wd: p.weekday };
    }

    /* ------------------------------------------------------------------ FERIADOS */
    function easter(y) {
        const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
            f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
            i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
            month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
        return new Date(y, month - 1, day);
    }
    const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    LX.addDays = addDays;

    const holidayCache = {};
    // Feriados nacionais (calendário ANBIMA — base da contagem de dias úteis do DI)
    LX.nationalHolidays = function (y) {
        if (holidayCache['n' + y]) return holidayCache['n' + y];
        const e = easter(y);
        const list = [
            [new Date(y, 0, 1), 'Confraternização Universal'],
            [addDays(e, -48), 'Carnaval'], [addDays(e, -47), 'Carnaval'],
            [addDays(e, -2), 'Sexta-feira Santa'],
            [new Date(y, 3, 21), 'Tiradentes'], [new Date(y, 4, 1), 'Dia do Trabalho'],
            [addDays(e, 60), 'Corpus Christi'],
            [new Date(y, 8, 7), 'Independência'], [new Date(y, 9, 12), 'N. Sra. Aparecida'],
            [new Date(y, 10, 2), 'Finados'], [new Date(y, 10, 15), 'Proclamação da República'],
            [new Date(y, 11, 25), 'Natal']
        ];
        if (y >= 2024) list.push([new Date(y, 10, 20), 'Consciência Negra']);
        const map = new Map(list.map(([d, n]) => [LX.iso(d), n]));
        return (holidayCache['n' + y] = map);
    };
    // Dias sem pregão na B3 = feriados nacionais + 24/12 e 31/12
    LX.b3Holidays = function (y) {
        if (holidayCache['b' + y]) return holidayCache['b' + y];
        const map = new Map(LX.nationalHolidays(y));
        map.set(`${y}-12-24`, 'Véspera de Natal (sem pregão)');
        map.set(`${y}-12-31`, 'Último dia do ano (sem pregão)');
        return (holidayCache['b' + y] = map);
    };
    LX.isBusinessDay = function (d, b3 = true) {
        const wd = d.getDay();
        if (wd === 0 || wd === 6) return false;
        return !(b3 ? LX.b3Holidays(d.getFullYear()) : LX.nationalHolidays(d.getFullYear())).has(LX.iso(d));
    };
    LX.nextBusinessDay = function (d, b3 = true) { let x = new Date(d); while (!LX.isBusinessDay(x, b3)) x = addDays(x, 1); return x; };
    // Dias úteis entre "from" (exclusive) e "to" (inclusive) — convenção do DI1 (base ANBIMA)
    // Contagem acumulada de dias úteis por ano (calculada uma vez por ano): a diferença entre duas datas sai na hora,
    // em vez de testar dia a dia (eram ~15 mil testes na abertura de Futuros).
    const duAno = {}, duBase = {};
    const duDoAno = (y, b3) => { const k = (b3 ? 'b' : 'n') + y; if (duAno[k]) return duAno[k];
        const arr = [], d = new Date(y, 0, 1); let c = 0;
        while (d.getFullYear() === y) { if (LX.isBusinessDay(d, b3)) c++; arr.push(c); d.setDate(d.getDate() + 1); }
        return (duAno[k] = arr); };
    const duAte = (dt, b3) => { const y = dt.getFullYear(), k = (b3 ? 'b' : 'n') + y;
        if (duBase[k] == null) { let s = 0; for (let a = 2000; a < y; a++) { const arr = duDoAno(a, b3); s += arr[arr.length - 1]; } duBase[k] = s; }
        return duBase[k] + duDoAno(y, b3)[Math.round((Date.UTC(y, dt.getMonth(), dt.getDate()) - Date.UTC(y, 0, 1)) / 864e5)]; };
    LX.businessDaysBetween = function (from, to, b3 = false) {
        if (!(to > from)) return 0;
        if (from.getFullYear() >= 2000 && to.getFullYear() <= 2100) return duAte(to, b3) - duAte(from, b3);
        let n = 0, d = addDays(from, 1);
        while (d <= to) { if (LX.isBusinessDay(d, b3)) n++; d = addDays(d, 1); }
        return n;
    };

    /* ------------------------------------------------------------------ VENCIMENTOS B3 */
    LX.monthCode = ['F', 'G', 'H', 'J', 'K', 'M', 'N', 'Q', 'U', 'V', 'X', 'Z'];
    LX.monthName = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

    // WIN / IND / opções de Ibovespa: quarta-feira mais próxima do dia 15; sem pregão → dia útil seguinte
    LX.winExpiry = function (y, m) {
        const d15 = new Date(y, m, 15);
        const diff = (3 - d15.getDay() + 7) % 7;              // dias até a próxima quarta
        const wed = diff <= 3 ? addDays(d15, diff) : addDays(d15, diff - 7);
        return LX.nextBusinessDay(wed);
    };
    // WDO / DOL / DI1: primeiro dia útil do mês de vencimento
    LX.firstBusinessDay = function (y, m) { return LX.nextBusinessDay(new Date(y, m, 1)); };
    // Opções sobre ações: terceira sexta-feira do mês; sem pregão → antecipado p/ o dia útil ANTERIOR
    // (ex.: nov/2026 — 20/11 é feriado, vencimento em 19/11)
    LX.optionExpiry = function (y, m) {
        const first = new Date(y, m, 1);
        let d = addDays(addDays(first, (5 - first.getDay() + 7) % 7), 14);
        while (!LX.isBusinessDay(d)) d = addDays(d, -1);
        return d;
    };

    function upcoming(kind, count, from) {
        const today = from || LX.todayBRT();
        const out = [];
        let y = today.getFullYear(), m = today.getMonth();
        for (let i = 0; out.length < count && i < 60; i++) {
            const yy = y + Math.floor((m + i) / 12), mm = (m + i) % 12;
            if (kind === 'WIN' && mm % 2 !== 1) continue;      // meses pares: fev, abr, jun, ago, out, dez
            const exp = kind === 'WIN' ? LX.winExpiry(yy, mm)
                : kind === 'OPC' ? LX.optionExpiry(yy, mm)
                    : LX.firstBusinessDay(yy, mm);
            if (exp < today) continue;
            const code = kind === 'OPC' ? null : `${kind}${LX.monthCode[mm]}${String(yy).slice(2)}`;
            out.push({
                kind, code, year: yy, month: mm, expiry: exp,
                callLetter: String.fromCharCode(65 + mm), putLetter: String.fromCharCode(77 + mm),
                du: LX.businessDaysBetween(today, exp, true),
                dc: Math.round((exp - today) / 86400000)
            });
        }
        return out;
    };
    LX.upcomingWIN = (n = 6) => upcoming('WIN', n);
    LX.upcomingWDO = (n = 6) => upcoming('WDO', n);
    LX.upcomingOptions = (n = 6) => upcoming('OPC', n);
    // Vértices de janeiro do DI1 (os mais líquidos), a partir do próximo janeiro
    LX.diJanuaryVertices = function (n = 8) {
        const today = LX.todayBRT(), out = [];
        for (let y = today.getFullYear() + 1; out.length < n; y++) {
            const exp = LX.firstBusinessDay(y, 0);
            if (exp < today) continue;
            out.push({ code: `DI1F${String(y).slice(2)}`, expiry: exp, du: LX.businessDaysBetween(today, exp, false) });
        }
        return out;
    };
    /* ------------------------------------------------------------------ STATUS DOS PREGÕES */
    // Horários aproximados (BRT). A B3 ajusta a grade quando os EUA entram/saem do horário de verão.
    LX.sessions = {
        b3: { label: 'B3 AÇÕES', tz: 'America/Sao_Paulo', open: 10 * 60, close: 17 * 60 + 55, pre: 9 * 60 + 45, holidays: true },
        b3f: { label: 'B3 FUTUROS', tz: 'America/Sao_Paulo', open: 9 * 60, close: 18 * 60 + 25, pre: 8 * 60 + 55, holidays: true },
        nyse: { label: 'NYSE', tz: 'America/New_York', open: 9 * 60 + 30, close: 16 * 60, pre: 4 * 60 },
        lse: { label: 'LONDRES', tz: 'Europe/London', open: 8 * 60, close: 16 * 60 + 30, pre: 7 * 60 + 50 },
        tse: { label: 'TÓQUIO', tz: 'Asia/Tokyo', open: 9 * 60, close: 15 * 60 + 30, pre: 8 * 60 }
    };
    LX.sessionStatus = function (key) {
        const s = LX.sessions[key];
        const { min, wd } = hmIn(s.tz);
        if (wd === 'Sat' || wd === 'Sun') return { state: 'closed', text: 'FECHADO' };
        if (s.holidays && !LX.isBusinessDay(LX.todayBRT())) return { state: 'closed', text: 'FERIADO' };
        if (min >= s.open && min < s.close) return { state: 'open', text: 'ABERTO' };
        if (min >= s.pre && min < s.open) return { state: 'pre', text: 'PRÉ-ABERTURA' };
        return { state: 'closed', text: 'FECHADO' };
    };
    /* Estado do mercado brasileiro (horário de Brasília e calendário da B3), usado pela home para escolher o que mostrar primeiro.
       fase: pre (dia de pregão, antes dos futuros abrirem) · aberto (futuros negociando) · pos (dia de pregão, depois do fechamento)
             sem (fim de semana ou feriado). reabre: próximo dia de pregão (quando hoje não tem pregão ou já fechou). */
    LX.estadoMercado = function () {
        const f = LX.sessions.b3f, a = LX.sessions.b3, { min } = hmIn('America/Sao_Paulo'), hoje = LX.todayBRT(), util = LX.isBusinessDay(hoje);
        const nome = LX.b3Holidays(hoje.getFullYear()).get(LX.iso(hoje)) || null, fds = hoje.getDay() === 0 || hoje.getDay() === 6;
        let fase = !util ? 'sem' : min < f.open ? 'pre' : min < f.close ? 'aberto' : 'pos';
        const reabre = fase === 'pre' ? hoje : LX.nextBusinessDay(addDays(hoje, 1));
        const hh = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
        // cedo: dia de pregão antes da pré-abertura dos futuros (8h55). Nessa janela a B3 está FECHADA em todo o site
        // (barra do topo, faixa e bloco do próximo evento), e só vira "Pré-abertura" a partir das 8h55.
        const cedo = fase === 'pre' && min < f.pre;
        return { fase, cedo, motivo: !util ? (fds ? 'fim de semana' : nome || 'feriado') : null, reabre, minAgora: min, abreFut: hh(f.open), abreAcoes: hh(a.open), fechaFut: hh(f.close), fechaAcoes: hh(a.close),
            faltaMin: fase === 'pre' ? f.open - min : null };
    };
    /* Status de um evento da agenda (o mesmo no topo da home, na agenda curta e no calendário completo).
       Horário em Brasília; "12h–15h30" vale o início; sem hora = o dia todo. */
    LX.eventoQuando = e => { const m = /^(\d{1,2})h(\d{2})?/.exec((e && e.hora) || ''); return new Date(`${e.data}T${m ? String(m[1]).padStart(2, '0') : '23'}:${m ? (m[2] || '00') : '59'}:00-03:00`).getTime(); };
    LX.statusEvento = function (e, agora) {
        agora = agora || Date.now();
        if (e && e.resultado != null && e.resultado !== '') return { estado: 'divulgado', rotulo: 'Resultado: ' + e.resultado, curto: String(e.resultado) };
        const t = LX.eventoQuando(e), temHora = /^\d{1,2}h/.test(e.hora || '');
        if (temHora && t <= agora) return { estado: 'aguardando', rotulo: 'Aguardando resultado', curto: 'aguardando resultado' };
        return { estado: 'futuro', rotulo: '', curto: '' };
    };
    // contagem por extenso: "1 acerto em 2 observações"
    LX.contagem = (ok, n, s1 = 'acerto', s2 = 'acertos') => `${ok} ${ok === 1 ? s1 : s2} em ${n} observaç${n === 1 ? 'ão' : 'ões'}`;
    /* ------------------------------------------------------------------ STATUS DE UMA COTAÇÃO (rótulo único em todo o site)
       quando: horário da cotação NA FONTE · lido: quando o site consultou · mercado: 'b3' (ações e Ibovespa) ou 'b3f' (câmbio/futuros)
       atraso: atraso conhecido da fonte em minutos (só aparece no rótulo se for conhecido) · intervalo: de quanto em quanto tempo o site atualiza
       Estados: aberto (cotação dentro do prazo) · fechado (último fechamento) · atrasado (atualização esperada não chegou)
                pendente (pregão fechou e o fechamento ainda não chegou) · sem (sem cotação) */
    let fmtParts; const brtParts = d => { const f = (fmtParts = fmtParts || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })).formatToParts(d), g = t => f.find(x => x.type === t).value; return { iso: `${g('year')}-${g('month')}-${g('day')}`, min: +g('hour') * 60 + +g('minute'), hh: g('hour'), mm: g('minute'), dm: `${g('day')}/${g('month')}` }; };
    LX.hBRT = d => { const p = brtParts(d); return `${p.hh}h${p.mm} BRT`; };
    LX.statusCotacao = function (o) {
        const q = o && o.quando ? new Date(o.quando) : null, s = LX.sessions[(o && o.mercado) || 'b3'];
        if (!q || isNaN(q)) return { estado: 'sem', rotulo: 'Cotação indisponível', curto: 'indisponível', alerta: true };
        const lido = o.lido ? new Date(o.lido) : null, agora = new Date(), A = brtParts(agora), Q = brtParts(q), hojeISO = A.iso;
        const hoje = LX.parseISO(hojeISO), util = LX.isBusinessDay(hoje), atraso = o.atraso || 0, intervalo = o.intervalo || 15;
        const hQ = `${Q.hh}h${Q.mm}`, dQ = Q.iso === hojeISO ? '' : Q.dm;
        const sec = lido && !isNaN(lido) ? `consultado às ${LX.hBRT(lido)}${brtParts(lido).iso !== hojeISO ? ' de ' + brtParts(lido).dm : ''}` : '';
        const atrasoTxt = o.atraso ? `Atraso de ~${o.atraso} min` : '';
        const aberto = util && A.min >= s.open && A.min < s.close;
        // último pregão já encerrado
        let ult = new Date(hoje); if (!(util && A.min >= s.close)) { ult = LX.addDays(ult, -1); while (!LX.isBusinessDay(ult)) ult = LX.addDays(ult, -1); }
        const ultISO = LX.iso(ult), ultDM = ultISO.slice(8, 10) + '/' + ultISO.slice(5, 7);
        const ehFechamento = (Q.iso === ultISO && (Q.min >= s.close - 60 || (lido && brtParts(lido).iso === ultISO && brtParts(lido).min >= s.close + atraso) || (lido && brtParts(lido).iso > ultISO)));
        const fech = () => ({ estado: 'fechado', rotulo: `Último fechamento · ${Q.iso === hojeISO ? '' : Q.dm + ' às '}${hQ} BRT`, curto: `fech. ${Q.iso === hojeISO ? '' : Q.dm + ' '}${hQ}`, secundario: sec });
        if (aberto) {
            const idade = (agora - q) / 6e4, limite = atraso + intervalo + 15;
            if (Q.iso === hojeISO && idade <= limite) return { estado: 'aberto', rotulo: `Cotação das ${hQ} BRT`, curto: `${hQ}${o.atraso ? ' · ~' + o.atraso + ' min' : ''}`, atraso: atrasoTxt, secundario: sec };
            // primeiros minutos do pregão: ainda vale o fechamento anterior
            if (A.min - s.open <= limite && ehFechamento) return Object.assign(fech(), { secundario: ['pregão aberto, aguardando a primeira cotação', sec].filter(Boolean).join(' · ') });
            return { estado: 'atrasado', rotulo: `Dados desatualizados · última cotação ${dQ ? 'em ' + dQ + ' ' : ''}às ${hQ} BRT`, curto: `desatualizado · ${dQ ? dQ + ' ' : ''}${hQ}`, alerta: true, secundario: sec };
        }
        if (ehFechamento) return fech();
        return { estado: 'pendente', rotulo: `Fechamento oficial ainda não publicado pela fonte · mostrando a última cotação, ${dQ ? 'de ' + dQ + ' ' : ''}às ${hQ} BRT`, curto: `última cotação ${dQ ? dQ + ' ' : ''}${hQ}`, alerta: true, secundario: sec };
    };
    /* ------------------------------------------------------------------ DÓLAR À VISTA: FECHAMENTO PROVISÓRIO (21/12/2026)
       O câmbio à vista fecha às 17h. Daí até a Leitura do Dia da manhã seguinte o site só tem a barra das 16h55 do Yahoo (aproximação);
       o fechamento oficial (o da imprensa) chega com a Leitura e coletor/cambio.py grava `dolar.oficial` na sessão (data/dias).
       Regra pela ORIGEM do número, não pelo relógio sozinho: sessão de um pregão, sem `dolar.oficial`, com o câmbio já fechado
       (17h daquele dia) e o pregão seguinte ainda não aberto (9h). Fim de semana e feriado: se o último pregão já tem o oficial, sem selo.
       sr = sessão { data, dolar: { pontos, oficial } } (ao vivo ou arquivada). */
    LX.CAMBIO_FECHA = '17:00';
    LX.dolarProvisorio = function (sr, agora) {
        const x = sr && sr.dolar;
        if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(String(sr.data || '')) || !Array.isArray(x.pontos) || !x.pontos.length) return false;
        if (x.oficial && x.oficial.valor) return false;
        const D = LX.parseISO(sr.data); if (!LX.isBusinessDay(D)) return false;
        const A = brtParts(agora || new Date());
        if (sr.data > A.iso || (sr.data === A.iso && A.min < 17 * 60)) return false; // câmbio ainda aberto: cotação do momento
        let P = LX.addDays(D, 1); while (!LX.isBusinessDay(P)) P = LX.addDays(P, 1);
        const pISO = LX.iso(P);
        return !(A.iso > pISO || (A.iso === pISO && A.min >= 9 * 60)); // pregão seguinte já abriu: vale o dia novo
    };
    // só as barras do câmbio à vista (até 16h55) e o ponto oficial das 17h; o Yahoo segue com o mercado internacional depois das 17h
    LX.dolarAteFechamento = function (pontos, oficial) {
        return (pontos || []).filter(p => p && (p[0] < LX.CAMBIO_FECHA || (oficial && p[0] === LX.CAMBIO_FECHA)));
    };
    LX.SELO_PROVISORIO_TXT = 'Fechamento provisório: barra das 16h55 (Yahoo Finance). O fechamento oficial do dólar à vista chega com a Leitura do Dia da manhã seguinte.';
    LX.seloProvisorio = () => `<span class="lx-prov" title="${LX.SELO_PROVISORIO_TXT}">provisório</span>`;
    /* Noticiário: "ao vivo" enquanto a coleta (6h às 23h59, a cada poucos minutos) está em dia */
    LX.statusNoticias = function (atualizado) {
        const t = atualizado ? new Date(atualizado) : null;
        if (!t || isNaN(t)) return { estado: 'sem', rotulo: 'Noticiário indisponível no momento', alerta: true };
        const A = brtParts(new Date()), T = brtParts(t), idade = (Date.now() - t) / 6e4, janela = A.min >= 6 * 60;
        const quando = `${T.iso === A.iso ? '' : T.dm + ' às '}${T.hh}h${T.mm} BRT`;
        if (janela && idade <= 25) return { estado: 'ao-vivo', rotulo: `Última atualização do noticiário · ${quando}` };
        // sem pregão (fim de semana ou feriado da B3): a coleta fica mais espaçada e isso não é atraso; só avisa se passar de 36 h
        if (LX.isBusinessDay && !LX.isBusinessDay(LX.todayBRT()) && idade <= 36 * 60) return { estado: 'sem-pregao', rotulo: `Sem pregão hoje · última atualização do noticiário ${quando}` };
        if (janela) { const h = idade >= 120 ? `há ${Math.floor(idade / 60)} h` : `há ${Math.round(idade)} min`; return { estado: 'atrasado', rotulo: `Noticiário atrasado · última atualização ${h} (${quando})`, alerta: true }; }
        if (idade > A.min + 60) { const h = `há ${Math.floor(idade / 60)} h`; return { estado: 'atrasado', rotulo: `Noticiário atrasado · última atualização ${h} (${quando})`, alerta: true }; }
        return { estado: 'pausa', rotulo: `Última atualização do noticiário · ${quando} · a coleta volta às 6h` };
    };
    function paintSessions() {
        document.querySelectorAll('[data-lx-session]').forEach(el => {
            const st = LX.sessionStatus(el.dataset.lxSession);
            const dot = st.state === 'open' ? 'bg-emerald-400' : st.state === 'pre' ? 'bg-amber-400' : 'bg-slate-500';
            el.innerHTML = `<span class="w-1.5 h-1.5 ${dot} inline-block"></span>${LX.sessions[el.dataset.lxSession].label}: <strong class="${st.state === 'open' ? 'text-white' : 'text-slate-400'}">${st.text}</strong>`;
        });
    }

    /* ------------------------------------------------------------------ RELÓGIO */
    function tickClock() {
        const t = LX.nowBRT();
        document.querySelectorAll('[data-lx-data]').forEach(el => {
            const dia = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][t.getDay()];
            const mes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][t.getMonth()];
            const txt = `<span class="hidden sm:inline">Brasília, ${dia}, ${t.getDate()} de ${mes} de ${t.getFullYear()}</span><span class="sm:hidden">${dia.charAt(0).toUpperCase() + dia.slice(1, 3)}, ${pad(t.getDate())}/${pad(t.getMonth() + 1)}</span> · ${pad(t.getHours())}:${pad(t.getMinutes())}`;
            if (el.innerHTML !== txt) el.innerHTML = txt;
        });
        document.querySelectorAll('[data-lx-clock]').forEach(el => {
            el.textContent = `${LX.weekday(t)} ${LX.brShort(t)} · ${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())} BRT`;
        });
    }

    /* ------------------------------------------------------------------ TEMA */
    LX.isDark = () => document.documentElement.classList.contains('dark');
    // 17/12/2026 (direção editorial v3): tema claro é o padrão; o escuro só quando o visitante escolheu
    try { if (localStorage.getItem('lectnex-theme') === 'dark') document.documentElement.classList.add('dark'); } catch (_) { }
    window.toggleTheme = function () {
        const dark = document.documentElement.classList.toggle('dark');
        try { localStorage.setItem('lectnex-theme', dark ? 'dark' : 'light'); } catch (_) { }
        LX._tvWidgets.forEach(w => { const h = document.getElementById(w.id); if (h && h.dataset.tvLoaded) LX.tv(w.id, w.type, w.cfg, true); });
        document.dispatchEvent(new CustomEvent('lx:theme', { detail: { dark } }));
    };

    /* ------------------------------------------------------------------ DADOS REAIS */
    LX.data = {
        selic: { value: LX.config.fallback.selic, src: 'ref', date: LX.config.fallback.refDate },
        cdi: { value: LX.config.fallback.cdi, src: 'ref', date: LX.config.fallback.refDate },
        ipca12m: { value: LX.config.fallback.ipca12m, src: 'ref', date: LX.config.fallback.ipcaRef },
        ipcaMes: { value: LX.config.fallback.ipcaMes, src: 'ref', date: LX.config.fallback.ipcaRef },
        fx: {}, ptax: null
    };

    /* Cache local: abre a página já com os últimos números e atualiza em seguida */
    const CACHE_KEY = 'lectnex-cache-v1';
    const CACHE_TTL = { macro: 7 * 864e5, ptax: 3 * 864e5, fx: 12 * 36e5 };
    function cacheAll() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch (_) { return {}; } }
    function cacheSet(k, v) { try { const c = cacheAll(); c[k] = { t: Date.now(), v }; localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (_) { } }
    (function hydrate() {
        const c = cacheAll(), now = Date.now(), fresh = k => c[k] && now - c[k].t < CACHE_TTL[k];
        let newest = 0;
        if (fresh('macro')) { Object.assign(LX.data, c.macro.v); newest = Math.max(newest, c.macro.t); }
        if (fresh('ptax')) LX.data.ptax = c.ptax.v;
        if (fresh('fx')) {
            Object.entries(c.fx.v).forEach(([k, q]) => { q.time = new Date(q.time); LX.data.fx[k] = q; });
            LX.data.fxOk = true; LX.data.fxCached = true; newest = Math.max(newest, c.fx.t);
        }
        if (newest) LX.data.cachedAt = new Date(newest).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
    })();

    async function getJSON(url, ms = 9000) {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), ms);
        try {
            const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return await r.json();
        } finally { clearTimeout(t); }
    }
    LX.getJSON = getJSON;

    async function sgs(code, n = 1) {
        const count = Math.min(n || 1, 20);
        const j = await getJSON(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${code}/dados/ultimos/${count}?formato=json`);
        return j.map(r => ({ date: r.data, value: parseFloat(String(r.valor).replace(',', '.')) }));
    }
    LX.sgs = sgs;

    /* 1º: data/bcb.json, gravado pelo robô "Dados do Banco Central" (coletor/bcb.py). A API do BCB recusa muitos navegadores
       fora do Brasil; o arquivo sai do mesmo endereço do site e funciona para todos. 2º (reserva): o BCB direto do navegador,
       só quando o arquivo falta ou tem mais de 5 dias (robô parado). */
    LX.bcbFresco = j => !!(j && j.gerado_em && Date.now() - Date.parse(j.gerado_em) < 5 * 864e5);
    LX.loadMacro = async function () {
        const arq = await LX.dados('bcb');
        let macroOk = false;
        const doArq = (k, src, mes) => {
            const x = arq && arq[k];
            if (x && x.valor != null && x.data) { LX.data[k] = { value: x.valor, src, date: mes ? x.data.slice(3) : x.data }; macroOk = true; }
        };
        doArq('selic', 'BCB · SGS 432'); doArq('cdi', 'BCB · SGS 4389');
        doArq('ipca12m', 'IBGE via BCB · SGS 13522', true); doArq('ipcaMes', 'IBGE via BCB · SGS 433', true);
        if (!macroOk || !LX.bcbFresco(arq)) {
            const jobs = [
                sgs(432).then(r => LX.data.selic = { value: r[0].value, src: 'BCB · SGS 432', date: r[0].date }),
                sgs(4389).then(r => LX.data.cdi = { value: r[0].value, src: 'BCB · SGS 4389', date: r[0].date }),
                sgs(13522).then(r => LX.data.ipca12m = { value: r[0].value, src: 'IBGE via BCB · SGS 13522', date: r[0].date.slice(3) }),
                sgs(433).then(r => LX.data.ipcaMes = { value: r[0].value, src: 'IBGE via BCB · SGS 433', date: r[0].date.slice(3) })
            ];
            const res = await Promise.allSettled(jobs);
            macroOk = macroOk || res.some(r => r.status === 'fulfilled');
        }
        LX.data.realRate = ((1 + LX.data.selic.value / 100) / (1 + LX.data.ipca12m.value / 100) - 1) * 100;
        if (macroOk) { LX.data.live = true; cacheSet('macro', { selic: LX.data.selic, cdi: LX.data.cdi, ipca12m: LX.data.ipca12m, ipcaMes: LX.data.ipcaMes }); }
        LX.fill();
        document.dispatchEvent(new CustomEvent('lx:macro', { detail: LX.data }));
    };

    LX.loadPTAX = async function () {
        // 1) data/ptax.json, gravado pelo robô "PTAX do Banco Central" (o BCB recusa chamadas feitas pelo navegador)
        try {
            const j = await getJSON('data/ptax.json?t=' + Math.floor(Date.now() / 6e5));
            const u = j && j.ultimo;
            if (u && u.venda) {
                const [a, m, dd] = u.data.split('-');
                LX.data.ptax = { buy: u.compra, sell: u.venda, date: `${dd}/${m}/${a}`, iso: u.data, hora: u.hora, tipo: u.tipo, pct: j.variacao_pct };
                cacheSet('ptax', LX.data.ptax);
                LX.data.ptaxTried = true; LX.fill();
                return;
            }
        } catch (_) { }
        // 2) reserva: direto no Banco Central (dia útil mais recente, até 7 dias para trás)
        let d = LX.todayBRT();
        for (let i = 0; i < 7; i++) {
            const s = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}`;
            try {
                const j = await getJSON(`https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarDia(dataCotacao=@dataCotacao)?@dataCotacao='${s}'&$format=json`);
                if (j.value && j.value.length) {
                    const v = j.value[j.value.length - 1];
                    LX.data.ptax = { buy: v.cotacaoCompra, sell: v.cotacaoVenda, date: LX.br(d) };
                    cacheSet('ptax', LX.data.ptax);
                    LX.data.ptaxTried = true; LX.fill();
                    return;
                }
            } catch (_) { break; }
            d = addDays(d, -1);
        }
        LX.data.ptaxTried = true; LX.fill();
    };

    // Texto de apoio do cartão PTAX: "fechamento de sex 18/12, 13h10 · −0,31% no dia"
    LX.ptaxNota = function (p) {
        if (!p) return '';
        if (!p.hora) return p.date;
        const dia = p.iso ? new Date(p.iso + 'T12:00:00-03:00') : null;
        const hoje = dia && p.iso === LX.iso(LX.todayBRT());
        const quando = hoje ? 'hoje' : dia ? `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dia.getDay()]} ${p.date.slice(0, 5)}` : p.date.slice(0, 5);
        const h = p.hora.replace(':', 'h');
        const base = p.tipo === 'Fechamento' ? `fechamento de ${quando}, ${h}` : `boletim das ${h} de ${quando} (parcial)`;
        return p.pct != null ? `${base} · ${LX.pct(p.pct, 2, true)} no dia` : base;
    };

    LX.fxPairs = ['USD-BRL', 'EUR-BRL', 'GBP-BRL', 'BTC-BRL', 'ETH-BRL', 'USD-JPY', 'EUR-USD', 'ARS-BRL', 'CNY-BRL'];
    LX.loadFX = async function () {
        try {
            const j = await getJSON('https://economia.awesomeapi.com.br/last/' + LX.fxPairs.join(','));
            Object.values(j).forEach(q => {
                LX.data.fx[q.code + q.codein] = {
                    bid: parseFloat(q.bid), ask: parseFloat(q.ask), pct: parseFloat(q.pctChange),
                    high: parseFloat(q.high), low: parseFloat(q.low), name: q.name,
                    time: new Date(+q.timestamp * 1000)
                };
            });
            LX.data.fxOk = true; LX.data.live = true; LX.data.fxCached = false;
            cacheSet('fx', LX.data.fx);
        } catch (_) { if (!LX.data.fxCached) LX.data.fxOk = false; }
        LX.data.fxTried = true;
        LX.fill();
        document.dispatchEvent(new CustomEvent('lx:fx', { detail: LX.data.fx }));
    };

    // Boletim Focus — mediana das expectativas anuais (base de cálculo 0 = todos os respondentes)
    LX.loadFocus = async function (indicators, years) {
        const out = {};
        await Promise.allSettled(indicators.map(async (ind) => {
            const filter = encodeURIComponent(`Indicador eq '${ind}' and baseCalculo eq 0`);
            const url = `https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$top=40&$filter=${filter}&$orderby=Data%20desc&$format=json&$select=Indicador,IndicadorDetalhe,Data,DataReferencia,Mediana,numeroRespondentes`;
            const j = await getJSON(url, 12000);
            const rows = (j.value || []).filter(r => !r.IndicadorDetalhe || r.IndicadorDetalhe === 'null');
            const latest = rows.length ? rows[0].Data : null;
            out[ind] = { date: latest, byYear: {}, prevByYear: {} };
            years.forEach(y => {
                const sameYear = rows.filter(r => r.DataReferencia === String(y));
                if (sameYear[0]) out[ind].byYear[y] = sameYear[0].Mediana;
                const prev = sameYear.find(r => r.Data < (sameYear[0] && sameYear[0].Data));
                if (prev) out[ind].prevByYear[y] = prev.Mediana;
            });
        }));
        return out;
    };

    // Preenche elementos declarativos: <span data-lx="selic"></span>
    LX.fill = function () {
        const d = LX.data, fx = d.fx.USDBRL, ref = LX.mesaAtivo && LX.mesaAtivo('USDBRL');
        // na home, o cabeçalho usa o mesmo registro do dólar da mesa (valor, variação, fonte e horário iguais em todos os blocos)
        const usd = ref && ref.preco != null ? { bid: ref.preco, pct: ref.var } : fx;
        const map = {
            selic: LX.pct(d.selic.value), 'selic-src': `${d.selic.src} · ${d.selic.date}`,
            cdi: LX.pct(d.cdi.value), 'cdi-src': `${d.cdi.src} · ${d.cdi.date}`,
            ipca12m: LX.pct(d.ipca12m.value), 'ipca-src': `${d.ipca12m.src} · ${d.ipca12m.date}`,
            ipcames: LX.pct(d.ipcaMes.value, 2, true),
            real: d.realRate != null ? LX.pct(d.realRate) : LX.pct(((1 + d.selic.value / 100) / (1 + d.ipca12m.value / 100) - 1) * 100),
            usd: usd ? LX.num(usd.bid, 4) : '—',
            'usd-pct': usd ? LX.pct(usd.pct, 2, true) : '',
            ptax: d.ptax ? `${LX.num(d.ptax.sell, 4)} (${d.ptax.date})` : '—',
            'ptax-v': d.ptax ? LX.num(d.ptax.sell, 4) : '—', 'ptax-d': d.ptax ? LX.ptaxNota(d.ptax) : ''
        };
        const waiting = { usd: !usd && !d.fxTried, 'usd-pct': !usd && !d.fxTried, ptax: !d.ptax && !d.ptaxTried, 'ptax-v': !d.ptax && !d.ptaxTried };
        Object.entries(map).forEach(([k, v]) => document.querySelectorAll(`[data-lx="${k}"]`).forEach(el => { el.textContent = v; el.classList.toggle('lx-skel', !!waiting[k]); }));
        if (d.fxTried || usd) document.querySelectorAll('[data-lx-skel="fx"]').forEach(el => el.classList.remove('lx-skel'));
        if (usd) document.querySelectorAll('[data-lx="usd-pct"]').forEach(el => el.className = LX.signClass(usd.pct));
        document.querySelectorAll('[data-lx-feed]').forEach(el => {
            el.innerHTML = d.live
                ? '<span class="w-2 h-2 bg-emerald-400 inline-block animate-pulse"></span>DADOS OFICIAIS CONECTADOS'
                : d.cachedAt
                    ? `<span class="w-2 h-2 bg-sky-400 inline-block"></span>ÚLTIMOS DADOS · ${d.cachedAt}`
                    : `<span class="w-2 h-2 bg-amber-400 inline-block"></span>VALORES DE REFERÊNCIA (${d.selic.date})`;
        });
    };

    /* ------------------------------------------------------------------ TRADINGVIEW */
    LX._tvWidgets = [];
    // Widgets só carregam quando chegam perto da tela (economiza dezenas de requisições no primeiro acesso)
    const tvIO = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(en => {
        if (!en.isIntersecting) return;
        tvIO.unobserve(en.target);
        const w = LX._tvWidgets.find(x => x.id === en.target.id); if (w) LX.tv(w.id, w.type, w.cfg, true);
    }), { rootMargin: '400px 0px' }) : null;
    LX.tv = function (id, type, cfg, now) {
        const host = document.getElementById(id);
        if (!host) return;
        // guarda sempre a configuração mais recente (ex.: trocar de ação troca o gráfico)
        const reg = LX._tvWidgets.find(w => w.id === id);
        if (reg) { reg.type = type; reg.cfg = cfg; } else LX._tvWidgets.push({ id, type, cfg });
        if (!now && host.dataset.tvLoaded) now = true;  // já carregado uma vez: recarrega na hora com o símbolo novo
        // Faixa de cotações (topo): carrega quando o navegador estiver livre, depois da primeira pintura
        if (!now && type === 'ticker-tape') {
            if (!host.dataset.tvWaiting) {
                host.dataset.tvWaiting = '1'; host.innerHTML = '<div class="lx-skel-block lx-lex-carrega" role="status" aria-label="Carregando gráfico"></div>';
                const go = () => LX.tv(id, type, cfg, true);
                const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200));
                if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
            }
            return;
        }
        if (!now && tvIO) {
            if (!host.dataset.tvWaiting) { host.dataset.tvWaiting = '1'; host.innerHTML = '<div class="lx-skel-block lx-lex-carrega" role="status" aria-label="Carregando gráfico"></div>'; tvIO.observe(host); }
            return;
        }
        host.dataset.tvLoaded = '1';
        host.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'tradingview-widget-container';
        wrap.style.height = '100%';
        wrap.innerHTML = '<div class="tradingview-widget-container__widget" style="height:100%"></div>';
        const s = document.createElement('script');
        s.src = `https://s3.tradingview.com/external-embedding/embed-widget-${type}.js`;
        s.async = true;
        // o gráfico avançado lê "theme"; os outros widgets, "colorTheme". cfg pode ser função, para refazer as cores quando o tema muda
        const tema = LX.isDark() ? 'dark' : 'light';
        s.text = JSON.stringify(Object.assign({ colorTheme: tema, theme: tema, isTransparent: true, locale: 'br' }, typeof cfg === 'function' ? cfg() : cfg));
        wrap.appendChild(s);
        host.appendChild(wrap);
    };

    /* ------------------------------------------------------------------ CURADORIA DE NOTÍCIAS */
    // A home é para quem opera WIN, WDO e DI: matéria em inglês, loteria, publieditorial e assunto leve não entram.
    LX.NOTICIA_EN_FONTES = /^(CNBC|Reuters|Bloomberg|Financial Times|FT|WSJ|Wall Street Journal|MarketWatch|AP|Associated Press|Barron's|Yahoo Finance)$/i;
    LX.NOTICIA_LEVE = /(bandeira tarif[aá]ria|conta de luz|Mega[- ]?Sena|Mega da Virada|loteria|sorteio|bol[aã]o|Descubra como|renda (semanal|extra|passiva)|ganhar dinheiro|o que bombou|divers[ai]|ranking|promo[cç]|celebridade|novela|futebol|carreira|LinkedIn|o que comprar|onde investir|carteira recomendada|a[cç][oõ]es para (comprar|investir)|melhores a[cç][oõ]es|filme|bilheteria)/i;
    LX.noticiaEmIngles = n => LX.NOTICIA_EN_FONTES.test(((n && n.fonte) || '').trim()) || (/\b(the|of|and|to|in|as|for|with|is|are)\b/i.test((n && n.titulo) || '') && !/[ãõçéáíóúâêô]/i.test((n && n.titulo) || ''));
    LX.noticiaNaHome = n => !!(n && n.titulo) && !LX.noticiaEmIngles(n) && !LX.NOTICIA_LEVE.test(n.titulo);

    /* ------------------------------------------------------------------ EVENTOS FIXOS 2026 */
    // Fontes: calendário oficial Copom 2026 (BCB, 24/06/2025) e calendário FOMC 2026 (Federal Reserve)
    LX.copom2026 = [
        ['2026-01-28', '15,00% (manutenção)'], ['2026-03-18', '14,75% (−0,25)'], ['2026-04-29', '14,50% (−0,25)'],
        ['2026-06-17', '14,25% (−0,25)'], ['2026-08-05', '14,00% (−0,25)'], ['2026-09-16', '13,75% (−0,25)'],
        ['2026-11-04', '13,75% (manutenção)'], ['2026-12-09', '13,75% (manutenção)']
    ];
    // Copom 2027: datas de decisão do calendário oficial (BCB, 23/06/2026), as mesmas de data/copom-calendario.json
    LX.copom2027 = ['2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16', '2027-08-04', '2027-09-22', '2027-10-27', '2027-12-08'];
    LX.proximoCopom = (hoje) => LX.copom2026.map(([d]) => d).concat(LX.copom2027).map(d => LX.parseISO(d)).find(d => d >= hoje) || null;
    LX.fomc2026 = ['2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-07-29', '2026-09-16', '2026-10-28', '2026-12-09'];
    // Agenda fixa (eventos que não são calculados por regra). Usada no Mercado Hoje e no Plano do Dia.
    // Formato: [data ISO, tipo, título, nota]. Tipos: copom, inflacao, global, feriado, focus, venc.
    LX.agendaFixed = [
        ['2026-11-02', 'feriado', 'Finados — B3 fechada', 'Sem pregão. Liquidações ficam para o dia útil seguinte.'],
        ['2026-11-03', 'global', 'Eleições de meio de mandato (EUA)', 'Composição do Congresso americano: impacto em Treasuries, dólar global e risco.'],
        ['2026-11-04', 'copom', 'Decisão do Copom (282ª reunião)', 'Comunicado após 18h30. Selic atual: 13,75%. Mercado acompanha ritmo de cortes.'],
        ['2026-11-06', 'global', 'Payroll — emprego nos EUA (out)', '10h30 BRT aprox. Mexe com Treasuries, DXY e, por tabela, WDO.'],
        ['2026-11-10', 'copom', 'Ata do Copom', '8h. Detalha o balanço de riscos e sinais para as próximas reuniões.'],
        ['2026-11-12', 'inflacao', 'IPCA de outubro (IBGE)', '9h. Inflação oficial — impacto direto nos vértices curtos do DI.'],
        ['2026-11-20', 'feriado', 'Consciência Negra — B3 fechada', 'Feriado nacional. Vencimento de opções de novembro antecipado para 19/11.'],
        ['2026-11-26', 'inflacao', 'IPCA-15 de novembro', '9h. Prévia da inflação.'],
        ['2026-12-09', 'copom', 'Superquarta: Copom + FOMC', 'Decisões de juros no Brasil (18h30) e nos EUA (16h BRT) no mesmo dia.'],
        ['2026-12-11', 'inflacao', 'IPCA de novembro (IBGE)', '9h.'],
        ['2026-12-24', 'feriado', 'Véspera de Natal — sem pregão', 'B3 fechada.'],
        ['2026-12-31', 'feriado', 'Último dia do ano — sem pregão', 'B3 fechada.']
    ];
    LX.parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

    /* ------------------------------------------------------------------ CABEÇALHO / RODAPÉ COMUNS */
    const LOGO = `<svg class="w-11 h-11 shrink-0" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <polygon points="60,8 106,34.5 106,85.5 60,112 14,85.5 14,34.5" stroke="#00756C" stroke-width="7.5" stroke-linejoin="round" class="fill-white dark:fill-[#0B1626]"/>
        <path d="M34 48.5 L60 34.5 L86 48.5" stroke="#F39200" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="60" cy="34.5" r="8.5" fill="#F39200"/>
        <path d="M34 49.5 L60 62 L60 91.5 L34 79 Z" fill="#00756C"/><path d="M60 62 L86 49.5 L86 79 L60 91.5 Z" fill="#00B4A2"/></svg>`;
    // Nomes das abas (24/12/2026): dizem o que a pessoa vai achar. Os endereços continuam os mesmos.
    // cel: nome na barra de baixo do celular (sem ele, a página fica em "Mais")
    const NAV = [
        { key: 'mercado', href: 'index.html', label: 'Mercado Hoje', cel: 'Mercado', icon: 'ph-pulse' },
        { key: 'futuros', href: 'futuros.html', label: 'WIN & WDO', cel: 'WIN & WDO', icon: 'ph-chart-line-up' },
        { key: 'macro', href: 'macro.html', label: 'Agenda & Juros', cel: 'Agenda', icon: 'ph-calendar-check' },
        { key: 'acoes', href: 'acoes.html', label: 'Bolsa', cel: 'Bolsa', icon: 'ph-chart-bar' },
        { key: 'lab', href: 'laboratorio.html', label: 'Academia', icon: 'ph-student' }
    ];
    const FERRAMENTAS_NAV = [
        ['futuros.html#risco', 'Calculadora de risco', 'ph-shield-check'], ['calculadora-ir-day-trade.html', 'Calculadora de IR do day trade', 'ph-calculator'],
        ['hoje.html', 'O que mexeu hoje', 'ph-pulse'], ['semana/', 'Agenda da semana', 'ph-calendar-check'], ['copom.html', 'Copom', 'ph-bank'],
        ['valor-do-ponto-mini-indice-mini-dolar.html', 'Valor do ponto (WIN/WDO)', 'ph-coins'],
        ['vencimento-mini-indice-mini-dolar.html', 'Vencimentos WIN e WDO', 'ph-calendar-check'], ['simulador.html', 'Simulador de pregão', 'ph-target'], ['glossario.html', 'Glossário do trader', 'ph-book-open']
    ];
    // Lectnex Flow: ondas estáticas, desenhadas uma vez, atrás do conteúdo das faixas de abertura (.lx-hero)
    LX.flow = function () {
        const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 800 320'); svg.setAttribute('class', 'lx-flow'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
        for (let i = 0; i < 20; i++) { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', `M -60 ${220 + i * 6} C 180 ${70 + i * 8}, 460 ${330 - i * 7}, 860 ${30 + i * 6}`); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1'); svg.appendChild(p); }
        return svg;
    };
    /* Faixa de cotações (abaixo do cabeçalho): Ibovespa, dólar, euro, bitcoin, as ações acompanhadas, Selic e CDI.
       No Mercado Hoje, Ibovespa e dólar vêm da mesma fonte dos outros blocos da página (LX.mesaAtivo), para os números baterem. */
    LX.ticker = function () {
        const el = document.getElementById('lx-ticker'); if (!el) return;
        const sinal = v => v > 0 ? '+' : v < 0 ? '−' : '';
        const it = (rot, val, v, href, titulo) => `<a class="lx-tk-it" href="${href}"${titulo ? ` title="${LX.esc(titulo)}"` : ''}><b>${rot}</b><span>${val}</span>${v != null && isFinite(v) ? `<span class="${LX.signClass(v)}">${sinal(v)}${LX.num(Math.abs(v), 2)}%</span>` : ''}</a>`;
        const pinta = c => {
            const D = LX.data || {}, fx = D.fx || {}, val = x => x && typeof x === 'object' ? x.value : x;
            const mIb = LX.mesaAtivo && LX.mesaAtivo('IBOV'), mUs = LX.mesaAtivo && LX.mesaAtivo('USDBRL');
            const ibC = c && (c.itens || []).find(x => x.ticker === 'IBOV');
            const ib = mIb && mIb.preco != null ? { p: mIb.preco, v: mIb.var } : ibC ? { p: ibC.preco, v: ibC.var_pct } : null;
            const us = mUs && mUs.preco != null ? { p: mUs.preco, v: mUs.var } : fx.USDBRL ? { p: +fx.USDBRL.bid, v: +fx.USDBRL.pct } : null;
            const h = [];
            if (ib) h.push(it('IBOV', LX.num(ib.p, 0), ib.v, 'index.html', 'Ibovespa à vista'));
            if (us) h.push(it('USD/BRL', LX.num(us.p, 4), us.v, 'index.html', mUs && mUs.prov ? 'Dólar comercial · ' + LX.SELO_PROVISORIO_TXT : 'Dólar comercial'));
            if (fx.EURBRL) h.push(it('EUR/BRL', LX.num(+fx.EURBRL.bid, 4), +fx.EURBRL.pct, 'index.html', 'Euro comercial'));
            if (fx.BTCBRL) h.push(it('BTC/BRL', LX.num(+fx.BTCBRL.bid, 0), +fx.BTCBRL.pct, 'index.html', 'Bitcoin em reais'));
            ((c && c.itens) || []).filter(x => x.ticker !== 'IBOV' && x.preco != null).forEach(x => h.push(it(LX.esc(x.ticker), LX.num(x.preco, 2), x.var_pct, `acoes.html?ticker=${encodeURIComponent(x.ticker)}`, x.nome || x.ticker)));
            if (val(D.selic) != null) h.push(it('SELIC', LX.num(val(D.selic), 2) + '%', null, 'copom.html', 'Meta Selic (Banco Central)'));
            if (val(D.cdi) != null) h.push(it('CDI', LX.num(val(D.cdi), 2) + '%', null, 'macro.html', 'CDI ao ano (Banco Central)'));
            if (!h.length) { el.innerHTML = ''; return; }
            const lista = h.join('<span class="lx-tk-sep" aria-hidden="true"></span>');
            // 17/12/2026 (direção editorial v3): rolagem manual, sem movimento automático
            const html = `<span class="lx-tk-rot" title="Cada fonte tem o seu atraso: ações e Ibovespa ~15 a 30 min, câmbio em segundos"><i class="ph ph-clock"></i><span class="hidden sm:inline">Cotações </span>com atraso</span>
                <div class="lx-tk-vp" tabindex="0" aria-label="Cotações (role para o lado para ver todas)"><div class="lx-tk-grupo">${lista}</div></div>`;
            if (el.dataset.html === html) return;
            const vp0 = el.querySelector('.lx-tk-vp'), x0 = vp0 ? vp0.scrollLeft : 0;
            el.dataset.html = html; el.innerHTML = html;
            const vp = el.querySelector('.lx-tk-vp'); if (vp) vp.scrollLeft = x0;
        };
        const carrega = fresco => LX.dados('cotacoes', fresco).then(c => { LX._tkCot = c; pinta(c); });
        carrega(false);
        if (!LX._tkOuvindo) {
            LX._tkOuvindo = true;
            const re = () => pinta(LX._tkCot);
            ['lx:fx', 'lx:macro', 'lx:mesa'].forEach(ev => document.addEventListener(ev, re));
            setInterval(() => carrega(true), 5 * 6e4);
            setInterval(re, 6e4);
        }
    };
    LX.renderChrome = function (active) {
        const top = document.getElementById('lx-topbar');
        // barra de utilidades: data por extenso (Brasília) e canais da comunidade
        const canais = [
            ['sobre.html#newsletter', 'ph-envelope-simple', 'Newsletter', ''],
            LX.config.whatsapp ? [LX.config.whatsapp, 'ph-whatsapp-logo', 'WhatsApp', 'lx-util-wa'] : null,
            LX.config.telegram ? ['https://t.me/' + LX.config.telegram, 'ph-telegram-logo', 'Telegram', 'lx-util-tg'] : null,
            LX.config.discord ? [LX.config.discord, 'ph-discord-logo', 'Discord', 'lx-util-dc'] : null
        ].filter(Boolean);
        if (top) top.innerHTML = `
        <div class="lx-util">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 lx-util-in">
            <span class="lx-util-data"><span data-lx-data></span><span class="lx-util-sep hidden md:inline">·</span><span data-lx-session="b3f" class="hidden md:inline-flex items-center gap-1"></span></span>
            <nav class="lx-util-links" aria-label="Canais do Lectnex">${canais.map(([h, ic, t, c]) => `<a href="${h}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''} class="${c}" aria-label="${t}"><i class="ph-bold ${ic}"></i><span>${t}</span></a>`).join('')}</nav>
          </div>
        </div>`;
        const head = document.getElementById('lx-header');
        if (head) {
            head.className = 'lx-head sticky top-0 z-40 bg-white/95 dark:bg-lect-bgDark/95 border-b border-slate-300 dark:border-lect-borderDark backdrop-blur-md';
            const badge = n => n.badge ? `<span class="lx-nav-badge">${n.badge}</span>` : '';
            const link = n => `<a href="${n.href}" data-nav="${n.key}" class="lx-nav-link${n.key === active ? ' on' : ''}"${n.key === active ? ' aria-current="page"' : ''}><i class="ph-bold ${n.icon}"></i><span>${n.label}</span>${badge(n)}</a>`;
            const ferr = FERRAMENTAS_NAV.map(([h, t, ic]) => `<a href="${h}" class="lx-drop-item"><i class="ph-bold ${ic}"></i><span>${t}</span></a>`).join('');
            head.innerHTML = `
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[64px] lg:h-[72px] flex items-center justify-between gap-4">
              <a href="index.html" class="flex items-center gap-3 min-w-0 lg:shrink-0 group" aria-label="Lectnex, página inicial">${LOGO}
                <div class="min-w-0"><div class="lx-wordmark">Lect<b>nex</b></div>
                <span class="lx-tag text-[12px] text-slate-500 dark:text-slate-400 block mt-1 truncate">Inteligência de Mercado &amp; Educação Financeira</span></div></a>
              <nav class="lx-nav" aria-label="Módulos">${NAV.map(link).join('')}
                <div class="lx-drop"><button type="button" class="lx-nav-link" aria-haspopup="true" aria-expanded="false" id="lx-drop-btn"><i class="ph-bold ph-wrench"></i><span>Ferramentas</span><i class="ph-bold ph-caret-down lx-caret"></i></button>
                  <div class="lx-drop-menu" id="lx-drop-menu" role="menu"><div class="lx-drop-tit lx-label text-slate-500">Ferramentas financeiras</div>${ferr}</div></div></nav>
              <div class="flex items-center gap-2">
                <button onclick="LX.openPalette()" title="Buscar (Ctrl K)" class="lx-busca hidden lg:inline-flex"><i class="ph ph-magnifying-glass text-lg"></i><span>Buscar</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl'} K</kbd></button>
                <button onclick="LX.openPalette()" title="Buscar" aria-label="Buscar ativo ou ferramenta" class="lx-hbtn lg:hidden"><i class="ph ph-magnifying-glass text-xl"></i></button>
                <button onclick="toggleTheme()" title="Alternar tema" aria-label="Alternar tema claro/escuro" class="lx-hbtn"><i class="ph ph-moon text-xl dark:hidden"></i><i class="ph ph-sun text-xl hidden dark:block"></i></button>
                <button type="button" id="lx-gaveta-btn" title="Menu" aria-label="Abrir menu" aria-haspopup="dialog" aria-expanded="false" aria-controls="lx-gaveta" class="lx-hbtn"><i class="ph ph-list text-xl"></i></button>
              </div>
            </div>`;
            // menu lateral (gaveta): destaque, busca, todas as seções, tema e links institucionais
            let gv = document.getElementById('lx-gaveta');
            if (!gv) { gv = document.createElement('div'); gv.id = 'lx-gaveta'; gv.className = 'lx-gaveta'; gv.hidden = true; document.body.appendChild(gv); }
            const gvLink = (h, t, ic, extra) => `<a href="${h}" class="lx-gv-item"${extra || ''}><i class="ph ${ic}"></i><span>${t}</span><i class="ph ph-caret-right lx-gv-seta"></i></a>`;
            gv.innerHTML = `<div class="lx-gv-fundo" data-fecha-gaveta></div>
              <aside class="lx-gv-painel" role="dialog" aria-modal="true" aria-label="Menu principal">
                <div class="lx-gv-topo"><a href="index.html" class="lx-gv-marca">Lect<b>nex</b></a><button type="button" class="lx-gv-fechar" data-fecha-gaveta aria-label="Fechar menu"><i class="ph ph-x"></i></button></div>
                <button type="button" class="lx-gv-busca" data-gv-busca><i class="ph ph-magnifying-glass"></i><span>Buscar no Lectnex</span></button>
                <a href="hoje.html" class="lx-gv-destaque"><span class="lx-gv-rot">Destaque</span><strong>O que mexeu hoje</strong><span>O gráfico do dia com as notícias marcadas na hora</span></a>
                <div class="lx-gv-rot lx-gv-sec">Navegue</div>
                <nav aria-label="Seções">${gvLink('index.html#noticias', 'Notícias', 'ph-newspaper')}${NAV.map(n => gvLink(n.href, n.label, n.icon)).join('')}</nav>
                <div class="lx-gv-rot lx-gv-sec">Ferramentas</div>
                <nav aria-label="Ferramentas">${FERRAMENTAS_NAV.map(([h, t, ic]) => gvLink(h, t, ic)).join('')}</nav>
                <div class="lx-gv-rot lx-gv-sec">Aparência</div>
                <button type="button" class="lx-gv-tema" onclick="toggleTheme()"><i class="ph ph-moon dark:hidden"></i><i class="ph ph-sun hidden dark:inline"></i><span>Tema da página: <b class="dark:hidden">claro</b><b class="hidden dark:inline">escuro</b></span></button>
                <div class="lx-gv-pe"><a href="sobre.html">Sobre o Lectnex</a><a href="mailto:contato@lectnex.com.br">Contato</a><a href="privacidade.html">Privacidade</a></div>
                <div class="lx-gv-redes">${canais.filter(c => c[0] !== 'sobre.html#newsletter').map(([h, ic, t]) => `<a href="${h}" target="_blank" rel="noopener" aria-label="${t}"><i class="ph-bold ${ic}"></i></a>`).join('')}<a href="https://www.instagram.com/lectnex.oficial/" target="_blank" rel="noopener" aria-label="Instagram"><i class="ph-bold ph-instagram-logo"></i></a></div>
              </aside>`;
            const gvBtn = document.getElementById('lx-gaveta-btn');
            const gvAbrir = v => {
                gv.hidden = !v; gvBtn.setAttribute('aria-expanded', String(v)); document.documentElement.classList.toggle('lx-gaveta-aberta', v);
                if (v) requestAnimationFrame(() => { gv.classList.add('on'); gv.querySelector('.lx-gv-fechar').focus(); }); else { gv.classList.remove('on'); gvBtn.focus(); }
            };
            gvBtn.onclick = () => gvAbrir(gv.hidden);
            gv.querySelectorAll('[data-fecha-gaveta]').forEach(el => el.onclick = () => gvAbrir(false));
            gv.querySelector('[data-gv-busca]').onclick = () => { gvAbrir(false); LX.openPalette && LX.openPalette(); };
            gv.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { if (!gv.hidden) gvAbrir(false); }));
            gv.addEventListener('keydown', e => {
                if (e.key === 'Escape') { e.preventDefault(); gvAbrir(false); return; }
                if (e.key !== 'Tab') return; const f = [...gv.querySelectorAll('a, button')].filter(x => x.offsetParent !== null); if (!f.length) return;
                if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
            });
            // na home e na WIN & WDO (data-sem-faixa) a faixa de cotações não aparece: o preço do dia já está no topo da página
            let tk = document.getElementById('lx-ticker');
            if (!tk && active !== 'mercado' && !document.body.hasAttribute('data-sem-faixa')) { tk = document.createElement('div'); tk.id = 'lx-ticker'; tk.className = 'lx-tk'; tk.setAttribute('role', 'region'); tk.setAttribute('aria-label', 'Cotações'); head.insertAdjacentElement('afterend', tk); LX.ticker(); }
            // celular: barra fixa no rodapé com as 4 abas principais + "Mais" (ferramentas e Academia)
            let bar = document.getElementById('lx-tabbar');
            if (!bar) { bar = document.createElement('nav'); bar.id = 'lx-tabbar'; bar.className = 'lx-tabbar'; bar.setAttribute('aria-label', 'Navegação'); document.body.appendChild(bar); }
            const lab = NAV.find(n => n.key === 'lab'), maisOn = active === lab.key;
            bar.innerHTML = NAV.filter(n => n.cel).map(n => `<a href="${n.href}" data-nav="${n.key}" class="${n.key === active ? 'on' : ''}"${n.key === active ? ' aria-current="page"' : ''}><i class="ph-${n.key === active ? 'fill' : 'bold'} ${n.icon}"></i><span>${n.cel}</span></a>`).join('')
                + `<button type="button" id="lx-mais-btn" class="${maisOn ? 'on' : ''}" aria-haspopup="dialog" aria-expanded="false"><i class="ph-${maisOn ? 'fill' : 'bold'} ph-squares-four"></i><span>Mais</span></button>`;
            let sheet = document.getElementById('lx-mais');
            if (!sheet) { sheet = document.createElement('div'); sheet.id = 'lx-mais'; sheet.className = 'lx-sheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Mais páginas'); document.body.appendChild(sheet); }
            sheet.innerHTML = `<div class="lx-sheet-fundo" data-fecha-mais></div><div class="lx-sheet-caixa"><div class="lx-sheet-alca"></div>
                <div class="lx-sheet-tit">Ferramentas</div><div class="lx-sheet-grade">${FERRAMENTAS_NAV.map(([h, t, ic]) => `<a href="${h}"><i class="ph-bold ${ic}"></i><span>${t}</span></a>`).join('')}</div>
                <a href="${lab.href}" data-nav="${lab.key}" class="lx-sheet-dest${maisOn ? ' on' : ''}"><i class="ph-duotone ${lab.icon}"></i><span><b>${lab.label}</b><small>Trilhas, lições interativas e simuladores</small></span></a>
                <div class="lx-sheet-pe"><a href="pro.html">Lectnex Pro</a><a href="sobre.html">Sobre</a><a href="comece.html">Comece por aqui</a></div>
                <button type="button" class="lx-sheet-fechar" data-fecha-mais>Fechar</button></div>`;
            const abrir = v => { sheet.hidden = !v; const b = document.getElementById('lx-mais-btn'); if (b) b.setAttribute('aria-expanded', String(v)); document.documentElement.classList.toggle('lx-sheet-aberta', v); };
            document.getElementById('lx-mais-btn').onclick = () => abrir(sheet.hidden);
            sheet.querySelectorAll('[data-fecha-mais]').forEach(el => el.onclick = () => abrir(false));
            if (!LX._navTeclas) { LX._navTeclas = true; document.addEventListener('keydown', e => { if (e.key === 'Escape') { abrir(false); const m = document.getElementById('lx-drop-menu'); if (m) { m.classList.remove('aberto'); document.getElementById('lx-drop-btn')?.setAttribute('aria-expanded', 'false'); } } }); }
            // menu Ferramentas (desktop): abre no clique e ao passar o mouse
            const db = document.getElementById('lx-drop-btn'), dm = document.getElementById('lx-drop-menu');
            if (db && dm) {
                const set = v => { dm.classList.toggle('aberto', v); db.setAttribute('aria-expanded', String(v)); };
                db.onclick = e => { e.stopPropagation(); set(!dm.classList.contains('aberto')); };
                document.addEventListener('click', e => { if (!e.target.closest('.lx-drop')) set(false); });
            }
        }
        const foot = document.getElementById('lx-footer');
        // rodapé: marca, seções, institucional e redes em colunas limpas; aviso legal e fontes na faixa de baixo
        const lk = (h, t, extra) => `<a href="${h}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''} class="lx-foot-a"${extra || ''}>${t}</a>`;
        const redes = [
            ['https://www.instagram.com/lectnex.oficial/', 'ph-instagram-logo', 'Instagram'], ['https://www.tiktok.com/@lectnex', 'ph-tiktok-logo', 'TikTok'],
            ['https://x.com/lectnex', 'ph-x-logo', 'X'], ['https://www.facebook.com/lectnex', 'ph-facebook-logo', 'Facebook'],
            LX.config.telegram ? ['https://t.me/' + LX.config.telegram, 'ph-telegram-logo', 'Telegram'] : null,
            LX.config.discord ? [LX.config.discord, 'ph-discord-logo', 'Discord'] : null,
            LX.config.whatsapp ? [LX.config.whatsapp, 'ph-whatsapp-logo', 'WhatsApp'] : null
        ].filter(Boolean);
        if (foot) foot.innerHTML = `
        <footer class="lx-foot">
          <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="lx-foot-grid">
              <div class="lx-foot-marca">
                <a href="index.html" class="lx-foot-logo" aria-label="Lectnex, página inicial">Lect<span>nex</span></a>
                <p>Leitura de mercado conectada à educação financeira: juros, câmbio, futuros e ações da B3 explicados com dados oficiais.</p>
                <a href="mailto:contato@lectnex.com.br" class="lx-foot-a lx-foot-ic"><i class="ph ph-envelope-simple"></i>contato@lectnex.com.br</a>
                <div data-lx-news="compacto" class="hidden pt-1"></div>
              </div>
              <nav aria-label="Seções">
                <h2 class="lx-foot-tit">Seções</h2>
                ${NAV.map(n => lk(n.href, n.label, ` data-nav="${n.key}"`)).join('')}
                ${lk('copom.html', 'Copom')}${lk('semana/', 'Agenda da semana')}${lk('leitura/', 'Arquivo da Leitura')}${lk('glossario.html', 'Glossário do Trader')}${lk('simulador.html', 'Simulador de pregão')}
              </nav>
              <nav aria-label="Institucional">
                <h2 class="lx-foot-tit">Institucional</h2>
                ${lk('sobre.html', 'Sobre o Lectnex')}${lk('comece.html', 'Comece por aqui')}${lk('pro.html', 'Lectnex Pro · lista de espera')}${lk('status.html', 'Status do site')}${lk('mailto:contato@lectnex.com.br', 'Contato')}
                <button type="button" id="lx-hc" class="lx-foot-a lx-foot-ic"><i class="ph ph-circle-half"></i>Alto contraste</button>
                <button type="button" id="lx-install" class="hidden lx-foot-a lx-foot-ic"><i class="ph ph-download-simple"></i>Instalar app no celular</button>
                <button type="button" data-lx-push class="hidden lx-foot-a lx-foot-ic text-lect-orange"><i class="ph ph-bell-ringing"></i>Alertas no celular</button>
                <span id="lx-install-ios" class="hidden text-[11px] leading-snug"><i class="ph ph-device-mobile"></i> iPhone: Compartilhar → "Adicionar à Tela de Início".</span>
              </nav>
              <nav aria-label="Redes sociais">
                <h2 class="lx-foot-tit">Redes sociais</h2>
                ${redes.map(([h, ic, t]) => `<a href="${h}" target="_blank" rel="noopener" class="lx-foot-a lx-foot-ic"><i class="ph ${ic}"></i>${t}</a>`).join('')}
              </nav>
            </div>
          </div>
          <div class="lx-foot-base">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div class="lx-foot-linha">
                <div><span>&copy; ${new Date().getFullYear()} Lectnex · Educação conectada ao mercado</span>
                  <a href="status.html" id="lx-status" class="lx-foot-status" title="Horário da última atualização de cada dado (Brasília) · ver página de status"><span class="lx-dot shrink-0 w-2 h-2 rounded-full bg-slate-500"></span><span>Verificando dados…</span></a></div>
                <nav class="lx-foot-legal" aria-label="Documentos legais"><a href="privacidade.html">Política de Privacidade</a><span aria-hidden="true">·</span><a href="termos.html">Termos de Uso</a><span aria-hidden="true">·</span><a href="privacidade.html#cookies">Cookies</a></nav>
              </div>
              <p class="lx-foot-aviso"><strong>Aviso legal:</strong> conteúdo exclusivamente educacional e informativo. Nada aqui constitui recomendação de compra, venda ou manutenção de valores mobiliários, nem relatório de análise nos termos da Resolução CVM nº 20. Operar derivativos envolve alavancagem e risco de perdas superiores ao capital. Rentabilidade passada ou simulada não garante resultado futuro.</p>
              <p class="lx-foot-aviso"><strong>Fontes:</strong> Banco Central do Brasil (Selic, CDI, IPCA, PTAX, Focus), B3, CVM, Tesouro Nacional, AwesomeAPI (câmbio, segundos de atraso), Yahoo Finance (5 min), brapi.dev (ações, ~30 min) e widgets TradingView. Itens marcados <span class="lx-demo">SIMULAÇÃO</span> são dados fictícios para fins didáticos.</p>
            </div>
          </div>
        </footer>`;
        buildPalette();
    };

    /* ------------------------------------------------------------------ COMANDO LECTNEX ("/" ou Ctrl/Cmd+K) */
    // [categoria, código, título, descrição, link, ícone, palavras-chave]
    const CMD = [
        ['futuros', 'PLANO', 'Plano do Dia', 'Checklist pré-mercado, limite de perda e placar do dia', 'futuros.html#plano', 'ph-clipboard-text', 'plano dia checklist pre mercado disciplina limite perda placar rotina'],
        ['futuros', 'DIARIO', 'Diário de Trades', 'Histórico mensal, curva de capital, calendário e DARF automático', 'futuros.html#diario', 'ph-notebook', 'diario journal historico operacoes darf imposto ir curva capital calendario exportar planilha'],
        ['futuros', 'GRAFICO', 'Gráfico do WIN e do WDO', 'Velas de 5 minutos, contrato vigente e pregões até o fim (15 min de atraso)', 'futuros.html#placar', 'ph-chart-line-up', 'grafico velas candles win wdo mini indice mini dolar cotacao rolagem placar contagem vencimento ultimo pregao contrato vigente'],
        ['futuros', 'VENC', 'Vencimentos', 'WIN, WDO, DI1 e opções pelas regras da B3', 'futuros.html#vencimentos', 'ph-calendar-check', 'vencimento rolagem contrato vigente serie'],
        ['futuros', 'DATAS', 'Quando vence o WIN e o WDO', 'Datas, último pregão e letra de cada mês', 'vencimento-mini-indice-mini-dolar.html', 'ph-calendar-check', 'quando vence vencimento mini indice mini dolar datas ultimo pregao letra mes'],
        ['futuros', 'PONTO', 'Quanto vale o ponto', 'WIN R$ 0,20 e WDO R$ 10: pontos em reais', 'valor-do-ponto-mini-indice-mini-dolar.html', 'ph-coins', 'valor do ponto tick quanto vale pontos reais mini indice mini dolar'],
        ['futuros', 'DARF', 'Calculadora de IR day trade', 'Imposto do mês e valor do DARF 6015', 'calculadora-ir-day-trade.html', 'ph-receipt', 'imposto de renda ir day trade darf 6015 irrf dedo duro calculadora'],
        ['futuros', 'SPEC', 'Especificações dos contratos', 'Valor do ponto, tick, horário, margem', 'futuros.html#specs', 'ph-list-checks', 'especificacao ponto tick lote horario'],
        ['futuros', 'RISCO', 'Calculadora de risco', 'Tamanho de posição, stop, alvo, expectativa', 'futuros.html#risco', 'ph-shield-check', 'gestao stop alvo posicao contratos day trade'],
        ['futuros', 'KELLY', 'Quanto arriscar por trade', 'Critério de Kelly e zona de quebra', 'futuros.html#risco', 'ph-chart-line-up', 'kelly risco percentual capital drawdown'],
        ['futuros', 'DJ', 'Dólar futuro justo', 'Paridade: spot × diferencial de juros', 'futuros.html#paridade', 'ph-currency-dollar', 'dolar justo paridade wdo cupom cambial'],
        ['futuros', 'IRDT', 'IR de day trade', 'DARF automático no Diário: 20% sobre o lucro e dedo-duro', 'futuros.html#diario', 'ph-receipt', 'imposto darf day trade irrf dedo duro'],
        ['mercado', 'AGENDA', 'Agenda da semana', 'Copom, FOMC, IPCA, payroll, vencimentos', 'semana/', 'ph-calendar-dots', 'agenda eventos calendario copom fomc payroll'],
        ['mercado', 'COPOM', 'Copom: o que esperar', 'Expectativa, cenários e reação de juros, dólar e bolsa', 'copom.html', 'ph-bank', 'copom selic decisao juros reuniao banco central comunicado'],
        ['mercado', 'COMECE', 'Comece por aqui', 'O Lectnex em 1 minuto: as principais ferramentas', 'comece.html', 'ph-rocket-launch', 'comece inicio novo tour guia como usar'],
        ['mercado', 'FOCUS', 'Boletim Focus e Copom', 'Expectativas do mercado e decisões da Selic', 'macro.html#juros', 'ph-trend-up', 'focus expectativa juros curva selic copom'],
        ['mercado', 'FX', 'Câmbio e cripto ao vivo', 'Dólar, euro, bitcoin, PTAX', 'index.html', 'ph-arrows-left-right', 'cambio dolar euro bitcoin cripto ptax moeda'],
        ['mercado', 'JUROS', 'Dias que mexeram nos juros', 'Cada salto forte da curva e o motivo do dia', 'juros/', 'ph-lightning', 'juros dispararam despencaram hoje salto curva di eleicao copom'],
        ['mercado', 'CURVA', 'Curva de juros (DI1)', 'Como ler a curva e os vértices vigentes', 'macro.html#curva', 'ph-chart-line', 'curva juros di di1 vertice estrutura termo'],
        ['mercado', 'ESE', 'E se…? Mapa de reações', 'Como Copom, IPCA, Fed e fiscal chegam ao WIN e WDO', 'macro.html#educacao', 'ph-git-branch', 'cenario reacao noticia transmissao copom ipca fed payroll fiscal china e se'],
        ['mercado', 'REGIME', 'Regimes de risco', 'Risk-on, risk-off e como os ativos reagem', 'macro.html#regimes', 'ph-gauge', 'regime risco risk on off aversao apetite intermercado'],
        ['mercado', 'AMPL', 'Termômetro da bolsa', 'Quantas ações do Ibovespa sobem e caem, máximas e mínimas de 52 semanas', 'index.html#termometro', 'ph-thermometer', 'termometro amplitude breadth sobem caem maximas minimas media 200 dias ibovespa'],
        ['mercado', 'INSID', 'Insiders: diretores e controladores', 'Quem comprou e vendeu ações da própria empresa (CVM)', 'insiders/', 'ph-user-circle', 'insiders insider diretores diretoria controlador controladores conselho compraram venderam cvm'],
        ['mercado', 'MAPA', 'Mapa de calor da B3', 'Ações do Ibovespa por setor, coloridas pela variação do dia', 'acoes.html#mapa', 'ph-squares-four', 'mapa calor heatmap setores acoes ibovespa fluxo variacao'],
        ['mercado', 'HOJE', 'O que mexeu no mercado hoje', 'Gráfico do Ibovespa e do dólar com as manchetes marcadas', 'hoje.html', 'ph-chart-line', 'hoje grafico noticia preco reacao manchete intraday'],
        ['lab', 'SIMULADOR', 'Simulador de pregão (replay)', 'Opere um dia real de WIN ou WDO com as manchetes no horário, dinheiro fictício', 'simulador.html', 'ph-play-circle', 'simulador replay pregao treino treinar operar win wdo demo conta demo paper trading'],
        ['mercado', 'ARQUIVO', 'Arquivo de manchetes', 'Como o Ibovespa e o dólar reagiram a cada notícia (busca por tema)', 'manchetes.html', 'ph-archive', 'arquivo manchetes historico noticia reacao copom payroll inflacao petrobras padrao'],
        ['mercado', 'NEWS', 'Agora no mercado', 'Manchetes de maior impacto, a cada ~10 min', 'index.html#noticias', 'ph-newspaper', 'noticias manchetes'],
        ['acoes', 'DONOS', 'Quem é dono da ação', 'Fundos com a ação na carteira (CVM)', 'acoes.html#donos', 'ph-users-three', 'fundos donos carteira cvm'],
        ['acoes', 'OPC', 'Laboratório de opções', 'Strangle, venda de call e de put', 'acoes.html#opcoes', 'ph-flask', 'opcoes call put strangle'],
        ['acoes', 'FLUXO', 'Fluxo estrangeiro', 'Entrada de capital estrangeiro em ações', 'acoes.html#fluxo', 'ph-arrows-down-up', 'fluxo estrangeiro captacao gringo'],
        ['lab', 'TRADE', 'Simulador compra/venda × CDI', 'Resultado com IR comparado ao CDI', 'laboratorio.html?tab=trade', 'ph-calculator', 'simulador compra venda cdi ir swing'],
        ['lab', 'JCP', 'Dividendos & JCP', 'Simulador com as regras de 2026', 'laboratorio.html?tab=proventos', 'ph-coins', 'dividendos jcp proventos renda passiva'],
        ['lab', 'BAZIN', 'Preço teto Bazin & Graham', 'Valuation simples por dividendos e lucro', 'laboratorio.html?tab=valuation', 'ph-scales', 'bazin graham preco teto valuation'],
        ['lab', 'RF', 'Comparador renda fixa', 'CDB × LCI/LCA × IPCA+', 'laboratorio.html?tab=rf', 'ph-bank', 'renda fixa cdb lci lca tesouro ipca'],
        ['lab', 'GLOSS', 'Glossário do Trader', '67 termos de juros, futuros, ações e risco explicados', 'glossario.html', 'ph-book-open-text', 'glossario termos dicionario significado o que e breakeven rolagem ajuste payroll kelly spread tick'],
        ['lab', 'SFN', 'Enciclopédia: Selic e CDI', 'Como funciona o sistema financeiro', 'laboratorio.html?tab=academia&licao=A1', 'ph-book-open', 'aprender selic cdi copom sistema financeiro enciclopedia'],
        ['lab', 'GUIA', 'Guia de ações', 'Ações, dividendos e JCP para iniciantes', 'laboratorio.html?tab=academia&licao=B1', 'ph-graduation-cap', 'aprender guia acoes iniciante enciclopedia']
    ];
    const STOCKS = [
        ['PETR4', 'Petrobras', 'Petróleo'], ['VALE3', 'Vale', 'Mineração'], ['ITUB4', 'Itaú Unibanco', 'Bancos'], ['BBAS3', 'Banco do Brasil', 'Bancos'],
        ['BBDC4', 'Bradesco', 'Bancos'], ['B3SA3', 'B3', 'Serviços financeiros'], ['WEGE3', 'WEG', 'Bens de capital'], ['PRIO3', 'PRIO', 'Petróleo'],
        ['ABEV3', 'Ambev', 'Bebidas'], ['AXIA3', 'Axia (ex-Eletrobras)', 'Energia'], ['SUZB3', 'Suzano', 'Papel e celulose'], ['RENT3', 'Localiza', 'Locação'],
        ['MGLU3', 'Magazine Luiza', 'Varejo'], ['BPAC11', 'BTG Pactual', 'Bancos'], ['TAEE11', 'Taesa', 'Energia'], ['ITSA4', 'Itaúsa', 'Holding'],
        ['GGBR4', 'Gerdau', 'Siderurgia'], ['RADL3', 'Raia Drogasil', 'Farmácias'], ['EQTL3', 'Equatorial', 'Energia'], ['SBSP3', 'Sabesp', 'Saneamento'],
        ['VIVT3', 'Vivo', 'Telecom'], ['EMBR3', 'Embraer', 'Aeronáutica'], ['RAIL3', 'Rumo', 'Logística'], ['CMIG4', 'Cemig', 'Energia']
    ];
    const SHORT = { ROLAGEM: 'Rolagem', MAPA: 'Mapa de calor', PLANO: 'Plano do dia', DIARIO: 'Diário', CURVA: 'Curva DI', ESE: 'E se…?', REGIME: 'Regimes', VENC: 'Vencimentos', SPEC: 'Contratos', RISCO: 'Risco', KELLY: 'Kelly', DJ: 'Dólar justo', IRDT: 'IR day trade', AGENDA: 'Agenda', FOCUS: 'Focus', FX: 'Câmbio', NEWS: 'Notícias', DONOS: 'Fundos donos', OPC: 'Opções', FLUXO: 'Fluxo', TRADE: 'Simulador', JCP: 'Dividendos', BAZIN: 'Preço teto', RF: 'Renda fixa', SFN: 'Selic e CDI', GUIA: 'Guia ações', GLOSS: 'Glossário' };
    LX.paletteItems = CMD.map(c => [c[0].toUpperCase(), c[2], c[4]]); // compatibilidade
    const CATS = [['tudo', 'Tudo'], ['acoes', 'Ações'], ['futuros', 'Futuros'], ['mercado', 'Mercado'], ['lab', 'Academia']];
    const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const recents = {
        get() { try { return JSON.parse(localStorage.getItem('lectnex-recent') || '[]'); } catch (_) { return []; } },
        add(it) { try { const r = recents.get().filter(x => x.href !== it.href); r.unshift(it); localStorage.setItem('lectnex-recent', JSON.stringify(r.slice(0, 5))); } catch (_) { } }
    };
    let pal = { cat: 'tudo', sel: 0, rows: [] };

    // Respostas instantâneas: contas de pontos, indicadores, contrato vigente, expressões
    function instant(qRaw) {
        const q = norm(qRaw).replace(',', '.').trim(); if (!q) return null;
        const PVv = { win: 0.2, wdo: 10, ind: 1, dol: 50 };
        let m = q.match(/^(\d+(?:\.\d+)?)\s*(?:pts?|pontos?)?\s*(?:de\s+|no\s+|do\s+)?(win|wdo|ind|dol)\s*(?:x\s*)?(\d+)?\s*(?:contratos?|ctts?)?$/);
        if (m) {
            const pts = +m[1], a = m[2], n = +(m[3] || 1), v = pts * PVv[a] * n;
            return { icon: 'ph-calculator', title: `${LX.num(pts, pts % 1 ? 1 : 0)} pts de ${a.toUpperCase()}${n > 1 ? ' × ' + n + ' contratos' : ''} = ${LX.brl(v)}`,
                sub: `Cada ponto vale ${LX.brl(PVv[a])} por contrato · digite "150 win 3" para 3 contratos`, href: 'futuros.html#risco', tag: 'CONTA' };
        }
        const now = () => {
            if (/^(win|indice|mini indice|ibov futuro)$/.test(q)) { const c = LX.liveContracts().WIN; return { icon: 'ph-chart-line-up', title: `Mini Índice vigente: ${c.code}`, sub: `vence ${LX.weekday(c.expiry)} ${LX.br(c.expiry)} · ${LX.pregoesTxt(c)} · R$ 0,20 por ponto`, href: 'futuros.html#vencimentos', tag: 'WIN' }; }
            if (/^(wdo|mini dolar|dolar futuro)$/.test(q)) { const t = LX.liveContracts().WDO; return { icon: 'ph-currency-dollar', title: `Mini Dólar vigente: ${t.code}`, sub: `vence ${LX.weekday(t.expiry)} ${LX.br(t.expiry)} · ${LX.pregoesTxt(t)} · R$ 10 por ponto`, href: 'futuros.html#vencimentos', tag: 'WDO' }; }
            if (/^(usd|dolar|dollar|usdbrl|usd\/brl)$/.test(q)) { const f = LX.data.fx.USDBRL; return { icon: 'ph-currency-dollar', title: f ? `Dólar comercial: R$ ${LX.num(f.bid, 4)}` : 'Dólar comercial', sub: f ? `${f.pct >= 0 ? '+' : ''}${LX.num(f.pct, 2)}% no dia · máx ${LX.num(f.high, 4)} · mín ${LX.num(f.low, 4)}` : 'carregando cotação...', href: 'index.html', tag: 'AO VIVO', cls: f ? LX.signClass(f.pct) : '' }; }
            if (/^(eur|euro)$/.test(q)) { const f = LX.data.fx.EURBRL; return { icon: 'ph-currency-eur', title: f ? `Euro: R$ ${LX.num(f.bid, 4)}` : 'Euro', sub: f ? `${f.pct >= 0 ? '+' : ''}${LX.num(f.pct, 2)}% no dia` : 'carregando...', href: 'index.html', tag: 'AO VIVO' }; }
            if (/^(btc|bitcoin)$/.test(q)) { const f = LX.data.fx.BTCBRL; return { icon: 'ph-currency-btc', title: f ? `Bitcoin: ${LX.brl(f.bid, 0)}` : 'Bitcoin', sub: f ? `${f.pct >= 0 ? '+' : ''}${LX.num(f.pct, 2)}% no dia` : 'carregando...', href: 'index.html', tag: 'AO VIVO' }; }
            if (/^(selic|copom)$/.test(q)) return { icon: 'ph-bank', title: `Selic: ${LX.pct(LX.data.selic.value)} ao ano`, sub: `CDI ${LX.pct(LX.data.cdi.value)} · fonte BCB · ${LX.data.selic.date || ''}`, href: 'macro.html#juros', tag: 'BCB' };
            if (/^cdi$/.test(q)) return { icon: 'ph-bank', title: `CDI: ${LX.pct(LX.data.cdi.value)} ao ano`, sub: `≈ ${LX.pct((Math.pow(1 + LX.data.cdi.value / 100, 1 / 12) - 1) * 100)} ao mês`, href: 'laboratorio.html?tab=rf', tag: 'BCB' };
            if (/^(ipca|inflacao)$/.test(q)) return { icon: 'ph-shopping-cart', title: `IPCA 12 meses: ${LX.pct(LX.data.ipca12m.value)}`, sub: `no mês: ${LX.pct(LX.data.ipcaMes.value)} (${LX.data.ipcaMes.date}) · juro real ≈ ${LX.pct(((1 + LX.data.selic.value / 100) / (1 + LX.data.ipca12m.value / 100) - 1) * 100)}`, href: 'macro.html#juros', tag: 'IBGE' };
            return null;
        };
        const r = now(); if (r) return r;
        if (/^[\d\s.+\-*/()%]+$/.test(q) && /[+\-*/%]/.test(q) && /\d/.test(q)) {
            try { const v = Function('"use strict";return (' + q.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)') + ')')(); if (isFinite(v)) return { icon: 'ph-equals', title: `= ${LX.num(v, Math.abs(v) < 100 && v % 1 ? 4 : 2)}`, sub: 'calculadora rápida', tag: 'CONTA' }; } catch (_) { }
        }
        return null;
    }

    function search(qRaw) {
        const q = norm(qRaw).trim(), toks = q.split(/\s+/).filter(Boolean), out = [];
        const score = (code, hay) => {
            if (!q) return 1;
            const c = norm(code);
            if (c === q) return 100; if (c.startsWith(q)) return 80;
            const h = ' ' + hay.replace(/[^a-z0-9]+/g, ' ');
            return toks.every(t => h.includes(' ' + t)) ? 40 + (h.startsWith(' ' + toks[0]) ? 10 : 0) : 0;
        };
        if (pal.cat === 'tudo' || pal.cat === 'acoes') STOCKS.forEach(([t, n, sec]) => {
            const sc = score(t, norm(`${t} ${n} ${sec}`)); if (sc && (q || pal.cat === 'acoes')) out.push({ sc: sc + 5, cat: 'acoes', code: t, title: n, sub: `${sec} · cotação, gráfico, fundos donos e opções`, href: 'acoes.html?ticker=' + t, icon: 'ph-chart-bar' });
        });
        CMD.forEach(([cat, code, title, sub, href, icon, kw]) => {
            if (pal.cat !== 'tudo' && pal.cat !== cat) return;
            const sc = score(code, norm(`${code} ${title} ${sub} ${kw}`)); if (sc) out.push({ sc, cat, code, title, sub, href, icon });
        });
        const tk = qRaw.trim().toUpperCase();
        if (/^[A-Z][A-Z0-9]{3}\d{1,2}$/.test(tk) && !STOCKS.some(s => s[0] === tk)) out.unshift({ sc: 200, cat: 'acoes', code: tk, title: `Abrir ${tk}`, sub: 'buscar cotação e gráfico em Bolsa', href: 'acoes.html?ticker=' + tk, icon: 'ph-magnifying-glass' });
        return out.sort((a, b) => b.sc - a.sc).slice(0, q ? 12 : 40);
    }

    const catLabel = { acoes: 'AÇÃO', futuros: 'FUTUROS', mercado: 'MERCADO', lab: 'LAB' };
    function rowHTML(r, i) {
        const on = i === pal.sel;
        return `<a href="${r.href || '#'}" data-i="${i}" class="lx-pr flex items-center gap-3 px-4 py-2.5 border-l-2 ${on ? 'bg-lect-teal/10 border-lect-orange' : 'border-transparent hover:bg-slate-50 dark:hover:bg-lect-bgDark'}">
            <span class="w-8 h-8 shrink-0 grid place-items-center ${r.instant ? 'bg-lect-orange text-white' : 'bg-slate-100 dark:bg-lect-bgDark text-lect-teal'}"><i class="ph-bold ${r.icon} text-base"></i></span>
            <span class="min-w-0 flex-1"><span class="flex items-center gap-2"><span class="font-bold text-[13px] ${r.cls || 'text-slate-800 dark:text-white'} truncate">${LX.esc(r.title)}</span></span>
            <span class="block text-[11px] text-slate-500 truncate">${LX.esc(r.sub || '')}</span></span>
            ${r.code ? `<span class="shrink-0 px-1.5 py-0.5 text-[10px] font-bold font-mono bg-lect-navy text-white">${LX.esc(r.code)}</span>` : ''}
            <span class="shrink-0 hidden sm:inline text-[10px] font-bold text-slate-400 w-14 text-right">${r.tag || catLabel[r.cat] || ''}</span></a>`;
    }

    function renderPalette() {
        const el = document.getElementById('lx-palette'); if (!el) return;
        const qRaw = el.querySelector('#lx-palette-input').value, list = el.querySelector('#lx-palette-list');
        el.querySelectorAll('[data-cat]').forEach(b => b.className = 'px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ' + (b.dataset.cat === pal.cat ? 'bg-lect-navy text-white dark:bg-lect-teal' : 'text-slate-500 hover:text-lect-teal'));
        let html = '', rows = [];
        const sec = t => `<div class="px-4 pt-3 pb-1 text-[10px] font-bold tracking-widest text-slate-400">${t}</div>`;
        const ans = instant(qRaw);
        if (ans) { ans.instant = true; rows.push(ans); html += sec('RESPOSTA RÁPIDA') + rowHTML(ans, 0); }
        if (!qRaw.trim() && pal.cat === 'tudo') {
            const rec = recents.get();
            if (rec.length) { html += sec('RECENTES'); rec.forEach(r => { r.icon = r.icon || 'ph-clock-counter-clockwise'; html += rowHTML(r, rows.length); rows.push(r); }); }
            const lc = LX.liveContracts(), w = lc.WIN, d = lc.WDO, usd = LX.data.fx.USDBRL;
            html += sec('AGORA') + `<div class="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 dark:bg-lect-borderDark mx-4 mb-1 font-mono tabular-nums">` +
                [['WIN vigente', w.code, LX.pregoesTxt(w)], ['WDO vigente', d.code, LX.pregoesTxt(d)], ['Selic', LX.pct(LX.data.selic.value), `CDI ${LX.pct(LX.data.cdi.value)}`], ['Dólar', usd ? 'R$ ' + LX.num(usd.bid, 3) : '—', usd ? `${usd.pct >= 0 ? '+' : ''}${LX.num(usd.pct, 2)}%` : 'carregando']]
                    .map(([l, v, n]) => `<div class="bg-white dark:bg-lect-cardDark p-2"><span class="block text-[10px] text-slate-400 uppercase">${l}</span><strong class="block text-sm text-slate-800 dark:text-white">${v}</strong><span class="text-[10px] text-slate-500">${n}</span></div>`).join('') + `</div>`;
            html += sec('COMANDOS · DIGITE O CÓDIGO E ENTER') + `<div class="flex flex-wrap gap-1.5 px-4 pb-3">` +
                CMD.map(c => `<button type="button" data-code="${c[1]}" title="${LX.esc(c[2])}" class="px-2 py-1 text-[10px] font-mono font-bold border border-slate-300 dark:border-lect-borderDark hover:border-lect-orange hover:text-lect-orange"><span class="text-lect-teal">${c[1]}</span> <span class="font-normal text-slate-500">${LX.esc(SHORT[c[1]] || c[2])}</span></button>`).join('') + `</div>`;
            html += sec('EXPERIMENTE') + `<div class="flex flex-wrap gap-1.5 px-4 pb-3">` + ['150 win', '5 wdo 2', 'PETR4', 'dólar', 'selic', '10000*1.5%'].map(x => `<button type="button" data-try="${x}" class="px-2 py-1 text-[11px] font-mono bg-slate-100 dark:bg-lect-bgDark hover:text-lect-orange">${x}</button>`).join('') + `</div>`;
        } else {
            const res = search(qRaw);
            if (res.length) {
                let last = null;
                res.forEach(r => { const g = qRaw.trim() ? 'RESULTADOS' : (catLabel[r.cat] || ''); if (g !== last) { html += sec(g); last = g; } html += rowHTML(r, rows.length); rows.push(r); });
            } else if (!ans) html += `<div class="p-6 text-center text-xs text-slate-500"><img src="assets/lex/p/lex-investigando.webp" width="256" height="256" alt="" class="lx-lex-vazio" loading="lazy">Nada encontrado para “${LX.esc(qRaw)}”. Tente um ticker (PETR4), um código (VENC, RISCO) ou uma conta (150 win).</div>`;
        }
        pal.rows = rows; if (pal.sel >= rows.length) pal.sel = Math.max(0, rows.length - 1);
        list.innerHTML = html;
        list.querySelectorAll('[data-code]').forEach(b => b.onclick = () => go(CMD.find(c => c[1] === b.dataset.code)));
        list.querySelectorAll('[data-try]').forEach(b => b.onclick = () => { const i = el.querySelector('#lx-palette-input'); i.value = b.dataset.try; pal.sel = 0; renderPalette(); i.focus(); });
        list.querySelectorAll('.lx-pr').forEach(a => {
            a.addEventListener('mousemove', () => { const i = +a.dataset.i; if (i !== pal.sel) { pal.sel = i; paintSel(); } });
            a.addEventListener('click', e => { e.preventDefault(); openRow(pal.rows[+a.dataset.i]); });
        });
    }
    function paintSel() {
        document.querySelectorAll('#lx-palette-list .lx-pr').forEach(a => {
            const on = +a.dataset.i === pal.sel;
            a.classList.toggle('bg-lect-teal/10', on); a.classList.toggle('border-lect-orange', on); a.classList.toggle('border-transparent', !on);
            if (on) a.scrollIntoView({ block: 'nearest' });
        });
    }
    function go(c) { if (c) openRow({ code: c[1], title: c[2], sub: c[3], href: c[4], icon: c[5], cat: c[0] }); }
    function openRow(r) {
        if (!r || !r.href) return;
        recents.add({ code: r.code, title: r.title, sub: r.sub, href: r.href, icon: r.icon, cat: r.cat, tag: r.tag && !r.instant ? r.tag : undefined });
        LX.closePalette();
        LX.track('select_content', { content_type: 'comando', item_id: r.code || r.title });
        const [path, hash] = r.href.split('#'), here = location.pathname.split('/').pop() || 'index.html';
        if (path === here && hash && !path.includes('?')) { const t = document.getElementById(hash); if (t) { t.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', '#' + hash); return; } }
        location.href = r.href;
    }

    function buildPalette() {
        if (document.getElementById('lx-palette')) return;
        // <dialog> nativo: fica por cima de tudo, trava o fundo, fecha no Esc e no "voltar" do Android, devolve o foco ao fechar
        const el = document.createElement('dialog');
        el.id = 'lx-palette';
        el.setAttribute('aria-label', 'Comando Lectnex: buscar ativo ou ferramenta');
        el.className = 'fixed inset-0 m-0 w-full h-full max-w-none max-h-none border-0 bg-transparent hidden open:flex items-start justify-center pt-[8vh] p-3 backdrop:bg-lect-navy/70 backdrop:backdrop-blur-sm';
        el.innerHTML = `
          <div class="bg-white dark:bg-lect-cardDark border border-slate-300 dark:border-lect-borderDark border-t-4 border-t-lect-orange max-w-2xl w-full shadow-2xl flex flex-col max-h-[84vh]">
            <div class="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-lect-borderDark">
              <span class="font-mono font-bold text-lect-orange text-lg leading-none">&gt;</span>
              <input id="lx-palette-input" autocomplete="off" spellcheck="false" class="flex-1 min-w-0 bg-transparent outline-none text-base font-mono text-slate-800 dark:text-white placeholder:text-slate-400" placeholder="Buscar ativo, ferramenta ou fazer uma conta — ex.: PETR4, VENC, 150 win">
              <button onclick="LX.closePalette()" class="shrink-0 px-1.5 py-0.5 text-[10px] font-mono border border-slate-300 dark:border-lect-borderDark text-slate-500">ESC</button>
            </div>
            <div class="flex items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-lect-borderDark overflow-x-auto thin-scroll">${CATS.map(([k, l]) => `<button type="button" data-cat="${k}">${l}</button>`).join('')}</div>
            <div id="lx-palette-list" class="flex-1 overflow-y-auto thin-scroll pb-2"></div>
            <div class="hidden sm:flex items-center justify-between gap-3 px-4 py-2 border-t border-slate-200 dark:border-lect-borderDark bg-slate-50 dark:bg-lect-bgDark text-[10px] font-mono text-slate-500">
              <span class="flex items-center gap-3"><span><kbd class="px-1 border border-slate-300 dark:border-lect-borderDark">↑</kbd><kbd class="px-1 border border-slate-300 dark:border-lect-borderDark">↓</kbd> navegar</span><span><kbd class="px-1 border border-slate-300 dark:border-lect-borderDark">Enter</kbd> abrir</span><span><kbd class="px-1 border border-slate-300 dark:border-lect-borderDark">Tab</kbd> categoria</span></span>
              <span class="inline-flex items-center gap-1.5"><i class="ph-bold ph-terminal-window text-lect-orange"></i>COMANDO LECTNEX</span>
            </div>
          </div>`;
        document.body.appendChild(el);
        el.addEventListener('click', e => { if (e.target === el) LX.closePalette(); });
        el.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { pal.cat = b.dataset.cat; pal.sel = 0; renderPalette(); el.querySelector('#lx-palette-input').focus(); });
        const inp = el.querySelector('#lx-palette-input');
        inp.addEventListener('input', () => { pal.sel = 0; renderPalette(); });
        inp.addEventListener('keydown', e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); if (pal.rows.length) { pal.sel = (pal.sel + 1) % pal.rows.length; paintSel(); } }
            else if (e.key === 'ArrowUp') { e.preventDefault(); if (pal.rows.length) { pal.sel = (pal.sel - 1 + pal.rows.length) % pal.rows.length; paintSel(); } }
            else if (e.key === 'Tab') { e.preventDefault(); const i = CATS.findIndex(c => c[0] === pal.cat); pal.cat = CATS[(i + (e.shiftKey ? CATS.length - 1 : 1)) % CATS.length][0]; pal.sel = 0; renderPalette(); }
            else if (e.key === 'Enter') {
                e.preventDefault();
                const exact = CMD.find(c => c[1] === inp.value.trim().toUpperCase());
                if (exact) return go(exact);
                const r = pal.rows[pal.sel]; if (r && r.href) openRow(r);
            }
        });
        document.addEventListener('lx:fx', () => { if (el.open) renderPalette(); });
    }
    LX.openPalette = function () {
        const el = document.getElementById('lx-palette'); if (!el) return;
        if (!el.open) { if (el.showModal) el.showModal(); else el.setAttribute('open', ''); }
        const inp = document.getElementById('lx-palette-input'); inp.value = ''; pal.cat = 'tudo'; pal.sel = 0; renderPalette();
        setTimeout(() => inp.focus(), 30);
    };
    LX.closePalette = function () { const el = document.getElementById('lx-palette'); if (el && el.open) { if (el.close) el.close(); else el.removeAttribute('open'); } };
    document.addEventListener('keydown', e => {
        const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
        if ((!typing && e.key === '/') || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); LX.openPalette(); }
    });

    /* ------------------------------------------------------------------ NEWSLETTER (Buttondown) */
    // Qualquer elemento <div data-lx-news="compacto|completo"> vira um formulário de inscrição quando LX.config.newsletter está preenchido.
    let newsCount = null;
    let tgCount = 0;
    function tgBtn(kind) { // botão "Seguir no Telegram" (kind: escuro | claro | link)
        const tg = LX.config.telegram; if (!tg) return '';
        const href = 'https://t.me/' + encodeURIComponent(tg), n = tgCount >= 25 ? ` · ${tgCount.toLocaleString('pt-BR')}` : '';
        if (kind === 'link') return `<a href="${href}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 text-[#1C7FB3] dark:text-[#4CB9F0] hover:underline font-mono text-[11px] font-bold"><i class="ph-fill ph-telegram-logo text-sm"></i>Seguir no Telegram${n}</a>`;
        return `<a href="${href}" target="_blank" rel="noopener" class="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#1A6FA0] hover:bg-[#176B97] text-white font-mono text-xs font-bold whitespace-nowrap"><i class="ph-fill ph-telegram-logo text-base"></i>SEGUIR NO TELEGRAM${n}</a>`;
    }
    function dcBtn(kind) { // botão "Entrar no Discord" (kind: escuro | link)
        const href = LX.config.discord; if (!href) return '';
        const ev = `onclick="window.LX&&LX.track&&LX.track('discord_clique',{local:'${kind}'})"`;
        if (kind === 'link') return `<a href="${href}" target="_blank" rel="noopener" ${ev} class="inline-flex items-center gap-1.5 text-[#5865F2] dark:text-[#8A93F8] hover:underline font-mono text-[11px] font-bold"><i class="ph-fill ph-discord-logo text-sm"></i>Comunidade no Discord</a>`;
        return `<a href="${href}" target="_blank" rel="noopener" ${ev} class="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#5865F2] hover:bg-[#4752C4] text-white font-mono text-xs font-bold whitespace-nowrap"><i class="ph-fill ph-discord-logo text-base"></i>ENTRAR NO DISCORD</a>`;
    }
    LX.dcBtn = dcBtn;
    // Quem já assina (marcado neste navegador) vê uma linha discreta no lugar do pedido de cadastro.
    // Marca: envio de um formulário da newsletter aqui ("form:<hora>") ou chegada por um link do e-mail (?utm_source=newsletter).
    let newsOutroEmail = false; // "outro e-mail": a pessoa pediu o formulário de volta nesta visita
    let leituraUlt = null;      // edição mais recente da Leitura (data/leitura.json)
    function assinante() {
        if (newsOutroEmail) return null;
        const v = lsGet(CV.inscrito); if (!v) return null;
        const t = /^form:(\d+)$/.exec(v);
        return t && Date.now() - +t[1] < 2 * 864e5 ? 'confirmar' : 'sim'; // nos 2 primeiros dias, lembra de confirmar pelo e-mail
    }
    function linhaAssinante(kind, estado) {
        const l = leituraUlt, hoje = l && l.data === LX.iso(LX.todayBRT());
        const href = l && /^\d{4}-\d{2}-\d{2}$/.test(l.data) ? `leitura/${l.data}.html` : 'leitura/';
        const rot = !l || hoje ? 'ler a de hoje' : `ler a de ${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`;
        const txt = estado === 'confirmar' ? 'Inscrição enviada: confirme pelo link no seu e-mail ✓' : 'Você já recebe a Leitura do Dia ✓';
        const rodape = kind === 'compacto';
        const cx = rodape ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300';
        const borda = rodape ? '' : 'px-4 py-2.5 border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.02]';
        return `<div class="lx-news-ok flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 font-mono text-[11px] ${borda}">
            <span class="${cx}"><i class="ph-fill ph-envelope-simple-open text-lect-teal"></i> ${txt} · <a href="${href}" data-lx-leitura-hoje class="font-bold text-lect-teal hover:underline" onclick="window.LX&&LX.track&&LX.track('assinante_leitura',{local:'${kind}'})">${rot} →</a></span>
            <span class="flex flex-wrap items-center gap-x-4 gap-y-1">${tgBtn('link')}${dcBtn('link')}${rodape ? '' : '<button type="button" data-lx-push class="hidden items-center gap-1.5 text-lect-orange hover:underline font-bold"><i class="ph-bold ph-bell-ringing"></i>Alertas no celular</button>'}<button type="button" data-lx-news-outro class="text-slate-500 hover:underline">outro e-mail</button></span></div>`;
    }
    function newsForms() {
        const user = LX.config.newsletter;
        try { if (/[?&]utm_source=newsletter(&|$)/.test(location.search) && !/^form:/.test(lsGet(CV.inscrito) || '')) lsSet(CV.inscrito, 'email'); } catch (_) { }
        const estado = user ? assinante() : null;
        // prova social: só a partir de 25 inscritos
        const social = newsCount >= 25 ? `Junte-se a ${newsCount.toLocaleString('pt-BR')} traders que recebem a Leitura do Dia.` : '';
        // um convite por página: se a página já tem o quadro grande (chamada ou completo), o campo do rodapé some
        const temQuadro = !!document.querySelector('[data-lx-news="chamada"], [data-lx-news="completo"]');
        document.querySelectorAll('[data-lx-news]').forEach(el => {
            if (!user) { el.classList.add('hidden'); return; }
            if (el.dataset.lxNews === 'compacto' && temQuadro) { el.classList.add('hidden'); el.innerHTML = ''; return; }
            if (estado) { el.classList.remove('hidden'); el.innerHTML = linhaAssinante(el.dataset.lxNews, estado); return; }
            const kind = el.dataset.lxNews, full = kind === 'completo', action = 'https://buttondown.com/api/emails/embed-subscribe/' + encodeURIComponent(user);
            const form = `<form action="${action}" method="post" target="_blank" class="flex flex-col sm:flex-row gap-2 ${full ? 'mt-4' : ''}">
                <input type="hidden" name="embed" value="1"><input type="hidden" name="tag" value="site">
                <label class="sr-only" for="nl-${full ? 'f' : kind === 'chamada' ? 'h' : 'c'}">Seu e-mail</label>
                <input id="nl-${full ? 'f' : kind === 'chamada' ? 'h' : 'c'}" type="email" name="email" required placeholder="seu@email.com" autocomplete="email" class="lx-input flex-1 !text-sm">
                <button type="submit" class="px-4 py-2 bg-lect-orange hover:brightness-110 text-lect-navy font-mono text-xs font-bold whitespace-nowrap"><i class="ph-bold ph-envelope-simple"></i> RECEBER GRÁTIS</button></form>`;
            el.classList.remove('hidden');
            if (kind === 'chamada') {
                el.innerHTML = `<div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 border border-dashed border-lect-orange/50 bg-lect-orange/5">
                    <div class="flex items-start gap-3"><i class="ph-duotone ph-envelope-simple-open text-3xl text-lect-orange shrink-0"></i><div><strong class="block font-display">${LX.esc(el.dataset.titulo || 'Gostou desta ferramenta?')}</strong><span class="text-sm text-slate-600 dark:text-slate-400">Receba a <strong>Leitura do Dia</strong> às 7h40: cenário de abertura para WIN e WDO, agenda e as notícias que mexem no preço. Grátis.${social ? ` <strong class="text-lect-orange">${social}</strong>` : ''}</span></div></div>
                    <div class="md:w-[420px] shrink-0">${form}${LX.config.telegram ? `<div class="mt-2 flex flex-wrap justify-end items-center gap-x-3 gap-y-1">${tgBtn('link')}${dcBtn('link')}<span class="text-[11px] text-slate-500 font-mono">alertas e comunidade</span></div>` : ''}</div></div>`;
                return;
            }
            el.innerHTML = full
                ? `<div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-6 bg-lect-navy text-white border-l-4 border-lect-orange relative overflow-hidden"><div class="absolute inset-0 grid-bg opacity-30 pointer-events-none"></div>
                    <div class="relative lg:col-span-7"><span class="term-label !text-lect-orange font-bold">LEITURA DO DIA NO SEU E-MAIL</span><h3 class="font-display text-2xl font-bold mt-1">Comece o pregão já sabendo o que importa.</h3>
                    <p class="text-sm text-slate-300 mt-2">Todo dia às 7h40: cenário de abertura para WIN e WDO, agenda com horários, as 5 notícias que mexem no preço e o que esperar. Grátis, sem spam, cancele quando quiser.</p></div>
                    <div class="relative lg:col-span-5">${form}<p class="text-[10px] text-slate-400 mt-2 font-mono">${social ? `<strong class="text-lect-orange">${social}</strong> · ` : ''}Conteúdo educacional · você confirma a inscrição pelo e-mail.</p>${LX.config.telegram ? `<div class="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-3">${tgBtn('escuro')}${dcBtn('escuro')}<button type="button" data-lx-push class="hidden items-center justify-center gap-2 px-4 py-2 border border-lect-orange text-lect-orange hover:bg-lect-orange/10 font-mono text-xs font-bold"><i class="ph-bold ph-bell-ringing"></i>ALERTAS NO CELULAR</button><span class="text-[11px] text-slate-400">Prefere celular? A Leitura e os alertas chegam no Telegram e no Discord, onde também tem a comunidade.</span></div>` : ''}</div></div>`
                : `<div class="font-mono text-[11px]"><span class="block text-slate-300 font-bold mb-1.5"><i class="ph-bold ph-envelope-simple text-lect-orange"></i> Leitura do Dia por e-mail, todo dia às 7h40</span>${form}${LX.config.telegram ? `<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">${tgBtn('link')}${dcBtn('link')}</div>` : ''}</div>`;
        });
        document.querySelectorAll('[data-lx-news-outro]').forEach(b => b.onclick = () => { newsOutroEmail = true; newsForms(); const i = document.querySelector('[data-lx-news] input[type=email]'); if (i) i.focus(); });
        if (estado && !leituraUlt && !newsForms.buscou) {
            newsForms.buscou = true;
            LX.dados('leitura').then(j => { if (j && j.data) { leituraUlt = j; if (assinante()) newsForms(); } }).catch(() => { });
        }
        pushButtons();
    }

    /* ------------------------------------------------------------------ CONVITE NA HORA CERTA */
    // Convite discreto para a Leitura do Dia por e-mail, só DEPOIS de a pessoa usar algo: fim de um pregão no simulador,
    // 3 mudanças na calculadora de risco ou de IR, ou ler 70% de uma página de conteúdo por 40 s. Nunca na entrada,
    // no máximo 1 vez por semana, nunca para quem já se inscreveu ou fechou há menos de 14 dias.
    const CV = { sem: 'lx-conv-visto', fechou: 'lx-conv-fechou', inscrito: 'lx-inscrito' };
    const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
    let convAberto = false;
    LX.convite = function (motivo) {
        if (!LX.config.newsletter || convAberto || lsGet(CV.inscrito)) return;
        // um convite por página: onde já existe o quadro grande da newsletter, o aviso flutuante não abre
        if (document.querySelector('[data-lx-news="chamada"], [data-lx-news="completo"]')) return;
        const agora = Date.now(), dia = 864e5;
        if (+lsGet(CV.sem) > agora - 7 * dia || +lsGet(CV.fechou) > agora - 14 * dia) return;
        if (document.getElementById('lx-cookies') || document.querySelector('[role=dialog][open], dialog[open]')) return;  // não empilha com outro aviso
        try { if (sessionStorage.getItem('lx-conv')) return; sessionStorage.setItem('lx-conv', '1'); } catch (e) { }
        convAberto = true; lsSet(CV.sem, String(agora));
        const tit = { simulador: 'Gostou de treinar?', risco: 'Quer começar o pregão já com o plano pronto?', leitura: 'Quer receber isso todo dia?' }[motivo] || 'Quer receber a Leitura do Dia?';
        const el = document.createElement('div');
        el.id = 'lx-convite'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Receber a Leitura do Dia');
        el.className = 'lx-conv';
        el.innerHTML = `<button type="button" class="lx-conv-x" aria-label="Fechar"><i class="ph-bold ph-x"></i></button>
            <span class="lx-conv-tag"><i class="ph-fill ph-envelope-simple"></i> GRÁTIS · TODO DIA ÀS 7H40</span>
            <strong class="lx-conv-tit">${LX.esc(tit)}</strong>
            <p class="lx-conv-txt">A Leitura do Dia chega antes da abertura: viés de WIN e WDO, agenda com horários e as notícias que mexem no preço.</p>
            <form action="https://buttondown.com/api/emails/embed-subscribe/${encodeURIComponent(LX.config.newsletter)}" method="post" target="_blank" class="lx-conv-form">
                <input type="hidden" name="embed" value="1"><input type="hidden" name="tag" value="convite-${LX.esc(motivo || 'site')}">
                <label class="sr-only" for="lx-conv-email">Seu e-mail</label>
                <input id="lx-conv-email" type="email" name="email" required placeholder="seu@email.com" autocomplete="email" class="lx-input !text-sm">
                <button type="submit" class="lx-conv-btn">RECEBER</button>
            </form>
            <span class="lx-conv-ok hidden">✓ Quase lá: confirme pelo link que chegou no seu e-mail.</span>`;
        document.body.appendChild(el);
        requestAnimationFrame(() => el.classList.add('lx-conv-on'));
        const fechar = (marcar) => { if (marcar) lsSet(CV.fechou, String(Date.now())); el.classList.remove('lx-conv-on'); setTimeout(() => el.remove(), 300); convAberto = false; document.removeEventListener('keydown', esc); };
        const esc = ev => { if (ev.key === 'Escape') fechar(true); };
        document.addEventListener('keydown', esc);
        el.querySelector('.lx-conv-x').onclick = () => { fechar(true); LX.track('convite_fechou', { motivo }); };
        const f = el.querySelector('form');
        f.addEventListener('submit', ev => {
            ev.preventDefault(); lsSet(CV.inscrito, 'form:' + Date.now()); LX.track('sign_up', { method: 'convite', motivo });
            fetch(f.action, { method: 'POST', body: new URLSearchParams(new FormData(f)), mode: 'no-cors' })
                .then(() => { f.classList.add('hidden'); el.querySelector('.lx-conv-ok').classList.remove('hidden'); setTimeout(() => fechar(false), 6000); })
                .catch(() => f.submit());
        });
        LX.track('convite_mostrou', { motivo });
    };
    function convites() {
        document.addEventListener('submit', ev => {
            if (!(ev.target.matches && ev.target.matches('form[action*="buttondown"]'))) return;
            lsSet(CV.inscrito, 'form:' + Date.now()); newsOutroEmail = false;
            // o formulário abre o Buttondown em outra aba; depois disso, os quadros desta página viram a linha de confirmação
            if (!ev.target.closest('#lx-convite')) setTimeout(newsForms, 1200);
        }, true);
        // calculadoras: 3 mudanças de valor
        let mexidas = 0;
        document.addEventListener('change', ev => { const t = ev.target; if (t.closest && t.closest('#risco, #ir-bruto, [id^="ir-"], [id^="vp-"]') && ++mexidas === 3) setTimeout(() => LX.convite('risco'), 1500); }, true);
        // páginas de conteúdo: 70% lidos depois de 40 s
        const pg = document.body.dataset.page || '';
        if (['semana', 'hoje', 'glossario', 'macro', 'copom', 'comece'].includes(pg)) {
            const ini = Date.now();
            const ver = () => { const h = document.documentElement; if (Date.now() - ini > 4e4 && (h.scrollTop + innerHeight) / h.scrollHeight > 0.7) { removeEventListener('scroll', ver); LX.convite('leitura'); } };
            addEventListener('scroll', ver, { passive: true });
        }
    }

    /* ------------------------------------------------------------------ CONTRATOS VIGENTES E ÚLTIMO PREGÃO */
    // WIN: negocia até o próprio vencimento (quarta mais próxima do dia 15). WDO: até o último dia útil ANTES do vencimento
    // (1º dia útil do mês). Fechamento considerado: 18h25 de Brasília.
    LX.FUT_CLOSE = 18 * 60 + 25;
    // Contagem única de pregões (home, WIN & WDO, busca e página de vencimentos): quantos pregões ainda dá para operar até a
    // data d, com o de hoje incluído enquanto ele não fechou. Não confundir com DU, os dias úteis até o vencimento.
    LX.pregoesAte = function (d) {
        const now = LX.nowBRT(), hoje = LX.todayBRT(), conta = LX.isBusinessDay(hoje) && now.getHours() * 60 + now.getMinutes() < LX.FUT_CLOSE && !(d < hoje);
        return LX.businessDaysBetween(hoje, d, true) + (conta ? 1 : 0);
    };
    LX.pregoesTxt = c => c.pregoes > 1 ? `${c.pregoes} pregões` : LX.iso(c.lastTrade) === LX.iso(LX.todayBRT()) ? 'último pregão hoje' : `último pregão ${LX.weekday(c.lastTrade)} ${LX.brShort(c.lastTrade)}`;
    LX.liveContracts = function () {
        const now = LX.nowBRT(), mins = now.getHours() * 60 + now.getMinutes();
        const prevBiz = d => { let x = LX.addDays(d, -1); while (!LX.isBusinessDay(x)) x = LX.addDays(x, -1); return x; };
        const pick = (list, lastOf) => {
            const rows = list.map(c => Object.assign({}, c, { lastTrade: lastOf(c) }));
            const i = rows.findIndex(c => { const t = LX.iso(c.lastTrade), td = LX.iso(LX.todayBRT()); return t > td || (t === td && mins < LX.FUT_CLOSE); });
            const cur = rows[Math.max(0, i)], next = rows[Math.max(0, i) + 1];
            const end = new Date(cur.lastTrade.getFullYear(), cur.lastTrade.getMonth(), cur.lastTrade.getDate(), 18, 25);
            return Object.assign(cur, { next, end, msLeft: end - now, duLeft: LX.businessDaysBetween(LX.todayBRT(), cur.lastTrade, true), pregoes: LX.pregoesAte(cur.lastTrade) });
        };
        return { WIN: pick(LX.upcomingWIN(3), c => c.expiry), WDO: pick(LX.upcomingWDO(3), c => prevBiz(c.expiry)) };
    };
    // Aviso no topo de todas as páginas quando o último pregão de WIN/WDO é hoje ou no próximo pregão
    function rollBanner() {
        const head = document.getElementById('lx-header'); if (!head) return;
        let el = document.getElementById('lx-roll');
        const lc = LX.liveContracts(), today = LX.iso(LX.todayBRT()), nextB = LX.iso(LX.nextBusinessDay(LX.addDays(LX.todayBRT(), 1)));
        const msgs = ['WDO', 'WIN'].map(k => {
            const c = lc[k], d = LX.iso(c.lastTrade);
            if (d !== today && d !== nextB) return '';
            const when = d === today ? 'HOJE até 18h25' : `${LX.weekday(c.lastTrade)} ${LX.brShort(c.lastTrade)} (próximo pregão)`;
            return `<span class="inline-flex items-center gap-2"><i class="ph-fill ph-warning"></i><strong>Último pregão do ${c.code}: ${when}</strong><span class="opacity-90">→ a liquidez migra para o ${c.next ? c.next.code : 'próximo contrato'}</span></span>`;
        }).filter(Boolean);
        if (!msgs.length) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement('div'); el.id = 'lx-roll'; (document.getElementById('lx-ticker') || head).insertAdjacentElement('afterend', el); }
        const hot = msgs.some(m => m.includes('HOJE'));
        el.className = (hot ? 'bg-rose-600' : 'bg-lect-orange') + ' text-white font-mono text-[11px]';
        el.innerHTML = `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"><div class="flex flex-wrap gap-x-6 gap-y-1">${msgs.join('')}</div><a href="futuros.html#placar" class="underline decoration-dotted whitespace-nowrap">ver o contrato vigente →</a></div>`;
    }

    /* ---------- Próximo evento de alto impacto (data/calendario.json) ---------- */
    let calEvs = null;
    const CAL_FLAG = { BR: '🇧🇷', US: '🇺🇸', CN: '🇨🇳', EU: '🇪🇺', JP: '🇯🇵', UK: '🇬🇧' };
    const CAL_ARROW = { alta: '▲', baixa: '▼', volatil: '↕' };
    function evTime(e) { // horário de Brasília (UTC−3, sem horário de verão) → instante absoluto
        const m = /^(\d{1,2})h(\d{2})?$/.exec(String(e.hora || '').trim()); if (!m || !e.data) return null;
        const [y, mo, d] = e.data.split('-').map(Number);
        return Date.UTC(y, mo - 1, d, +m[1] + 3, +(m[2] || 0));
    }
    LX.calNext = function () { // próximo evento de alto impacto (até 36 h); null se não houver
        if (!calEvs) return null; const now = Date.now();
        return calEvs.map(e => ({ e, t: evTime(e) })).filter(x => x.t && (x.e.importancia || 1) >= 3 && x.t > now - 5 * 60e3 && x.t - now < 36 * 3600e3 && !(x.e.resultado != null && x.e.resultado !== '')).sort((a, b) => a.t - b.t)[0] || null;
    };
    LX.calFlag = CAL_FLAG; LX.calArrow = CAL_ARROW;
    // Faixa com altura fixa criada junto com o cabeçalho: preencher depois não empurra a página (CLS)
    const NB_BASE = 'h-[26px] bg-slate-100 dark:bg-lect-cardDark border-b border-slate-200 dark:border-lect-borderDark font-mono text-[11px]';
    function nextSlot() {
        const head = document.getElementById('lx-header'); if (!head || document.getElementById('lx-next')) return;
        const el = document.createElement('div'); el.id = 'lx-next'; el.className = NB_BASE + ' text-slate-500';
        el.innerHTML = '<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center gap-2"><i class="ph-bold ph-timer text-lect-orange"></i>carregando agenda…</div>';
        (document.getElementById('lx-ticker') || head).insertAdjacentElement('afterend', el);
    }
    /* Modo pregão: das 8h55 ao fechamento dos futuros (18h25), em dia de pregão, a faixa vira um painel do dia:
       status e tempo até o fechamento, contratos vigentes, contagem até o próximo dado forte e atalho para o Plano do Dia. */
    function modoPregao(el, ev, now) {
        const st = LX.sessionStatus('b3f'); if (st.state !== 'open' && st.state !== 'pre') return false;
        const f = LX.sessions.b3f, { min } = hmIn('America/Sao_Paulo');
        const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
        const aberto = st.state === 'open', resta = aberto ? f.close - min : f.open - min;
        const lc = LX.liveContracts(), w = lc.WIN, d = lc.WDO;
        let dado = `<span class="lx-mp-dado lx-mp-calmo">sem dado forte até o fechamento</span>`, hot = false;
        if (ev && ev.t - now < (f.close - min) * 60e3) {
            const left = ev.t - now, m = Math.max(0, Math.ceil(left / 60e3)); hot = left <= 15 * 60e3;
            dado = `<span class="lx-mp-dado"><i class="ph-bold ph-timer"></i>${CAL_FLAG[ev.e.pais] || ''} <strong>${LX.esc(ev.e.evento)}</strong> ${left <= 0 ? 'AGORA' : 'em ' + dur(m)} <span class="lx-mp-op">(${LX.esc(ev.e.hora)})</span></span>`;
        }
        el.className = NB_BASE + ' lx-mp' + (hot ? ' lx-mp-hot' : '');
        el.innerHTML = `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center gap-x-4 whitespace-nowrap overflow-hidden">
            <a href="futuros.html" class="lx-mp-st${aberto ? '' : ' pre'}"><span class="lx-mp-pt"></span>${aberto ? 'PREGÃO ABERTO' : 'PRÉ-ABERTURA'} <span class="lx-mp-op">· ${aberto ? 'fecha em' : 'abre em'} ${dur(resta)}</span></a>
            <a href="futuros.html#vencimentos" class="lx-mp-ct"><b>${w.code}</b> <b>${d.code}</b></a>
            <a href="semana/" class="lx-mp-ag">${dado}</a>
            <a href="futuros.html#plano" class="lx-mp-plano">Plano do Dia →</a></div>`;
        return true;
    }
    function nextBar() {
        const head = document.getElementById('lx-header'); if (!head || !calEvs) return;
        const now = Date.now();
        const ev = calEvs.map(e => ({ e, t: evTime(e) })).filter(x => x.t && (x.e.importancia || 1) >= 3 && x.t > now - 5 * 60e3 && x.t - now < 36 * 3600e3 && !(x.e.resultado != null && x.e.resultado !== '')).sort((a, b) => a.t - b.t)[0];
        let el = document.getElementById('lx-next');
        if (!el) return;
        if (modoPregao(el, ev, now)) return;
        if (!ev) { el.innerHTML = `<a href="semana/" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center gap-2 whitespace-nowrap overflow-hidden hover:underline decoration-dotted"><i class="ph-bold ph-calendar-check text-lect-teal"></i>Sem dado de alto impacto nas próximas 36 h <span>· ver calendário</span></a>`; el.className = NB_BASE + ' text-slate-500'; return; }
        const left = ev.t - now, min = Math.max(0, Math.round(left / 60e3)), hot = left <= 15 * 60e3;
        const when = left <= 0 ? 'AGORA' : min < 60 ? `em ${min} min` : min < 24 * 60 ? `em ${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}min` : `amanhã ${LX.esc(ev.e.hora)}`;
        const tags = Object.entries(ev.e.impacto || {}).filter(([, v]) => CAL_ARROW[v]).map(([k, v]) => `${LX.esc(k.toUpperCase())} ${CAL_ARROW[v]}`).join(' · ');
        el.className = NB_BASE + (hot ? ' !bg-lect-orange text-lect-navy' : ' text-slate-700 dark:text-slate-300');
        el.innerHTML = `<a href="semana/" class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center gap-x-3 whitespace-nowrap overflow-hidden hover:underline decoration-dotted">
            <span class="inline-flex items-center gap-1.5 font-bold ${hot ? '' : 'text-lect-orange'}"><i class="ph-bold ph-timer"></i>${hot ? 'ATENÇÃO' : 'PRÓXIMO DADO FORTE'}</span>
            <span>${CAL_FLAG[ev.e.pais] || ''} <strong class="${hot ? '' : 'text-slate-900 dark:text-white'}">${LX.esc(ev.e.evento)}</strong> ${when}${left > 0 && min < 24 * 60 ? ` <span class="opacity-70">(${LX.esc(ev.e.hora)})</span>` : ''}</span>
            ${tags ? `<span class="opacity-80">${tags}</span>` : ''}
            ${hot ? '<span class="font-bold">· spread e volatilidade sobem no horário do dado</span>' : ''}</a>`;
    }

    /* ------------------------------------------------------------------ APP (PWA) */
    let installEvt = null;
    function pwa() {
        if ('serviceWorker' in navigator && window.isSecureContext) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
        const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
        if (standalone) return;
        const btn = document.getElementById('lx-install');
        window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (btn) { btn.classList.remove('hidden'); btn.classList.add('inline-flex'); } });
        if (btn) btn.onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (_) { } installEvt = null; btn.classList.add('hidden'); btn.classList.remove('inline-flex'); };
        window.addEventListener('appinstalled', () => btn && btn.classList.add('hidden'));
        if (/iphone|ipad|ipod/i.test(navigator.userAgent)) { const ios = document.getElementById('lx-install-ios'); if (ios) ios.classList.remove('hidden'); }
    }

    /* ------------------------------------------------------------------ GOOGLE ANALYTICS 4 + CONSENTIMENTO (LGPD) */
    // Modo de consentimento do Google: começa NEGADO (sem cookies). Cookies de análise só depois do "Aceitar".
    // Anúncios ficam sempre negados. A escolha fica em localStorage "lectnex-cookies" (sim/nao) e muda em privacidade.html.
    const CK = 'lectnex-cookies';
    const ckGet = () => { try { return localStorage.getItem(CK); } catch (_) { return null; } };
    LX.cookies = function (sim) {
        try { localStorage.setItem(CK, sim ? 'sim' : 'nao'); } catch (_) { }
        if (window.gtag) gtag('consent', 'update', { analytics_storage: sim ? 'granted' : 'denied' });
        const b = document.getElementById('lx-cookies'); if (b) b.remove();
        document.dispatchEvent(new CustomEvent('lx:cookies', { detail: sim }));
    };
    LX.cookiesEscolha = ckGet;
    // Eventos no Analytics (só se o GA estiver ligado). Nomes curtos e estáveis: aparecem assim nos relatórios.
    /* Dados do site (data/*.json): um download por arquivo a cada carregamento da página, dividido entre os blocos que usam o
       mesmo arquivo. fresco = true busca de novo (para atualizações periódicas). Cada bloco recebe a própria cópia. */
    const lxDadosCache = {};
    /* Cotações: a lista (itens) e o mapa saem em horários diferentes. Para o mesmo papel nunca aparecer com dois preços,
       o mapa recebe o preço e a variação mais recentes da lista. */
    LX.normCotacoes = function (c) {
        if (!c || !Array.isArray(c.mapa) || !Array.isArray(c.itens)) return c;
        const novo = {}; c.itens.forEach(x => { if (x && x.ticker) novo[x.ticker] = x; });
        c.mapa.forEach(m => { const n = novo[m.ticker]; if (n && n.preco != null) { m.preco = n.preco; m.var_pct = n.var_pct; m.hora = n.hora; } });
        return c;
    };
    LX.dados = function (nome, fresco) {
        if (fresco || !lxDadosCache[nome]) lxDadosCache[nome] = fetch(`data/${nome}.json?t=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
        if (nome === 'cotacoes' && !lxDadosCache[nome].norm) { lxDadosCache[nome] = lxDadosCache[nome].then(LX.normCotacoes); lxDadosCache[nome].norm = true; }
        return lxDadosCache[nome].then(d => d == null ? null : typeof structuredClone === 'function' ? structuredClone(d) : JSON.parse(JSON.stringify(d)));
    };
    /* Primeira tela instantânea para quem volta: mostra na hora a última cópia guardada no aparelho (cache do service worker)
       e redesenha quando o dado novo chega, só se ele mudou. Cada dado já traz o próprio horário, então a cópia antiga
       nunca se passa por atual. render(dados, doCache) precisa poder ser chamado duas vezes. */
    LX.dadosVivos = function (nome, render) {
        let mostrado = null;
        const pinta = (d, velho) => { const s = JSON.stringify(d); if (s === mostrado) return; mostrado = s; try { render(d, velho); } catch (err) { console.error(err); } };
        const rede = LX.dados(nome);
        if ('caches' in window) caches.match(new URL(`data/${nome}.json`, location.href).href).then(r => r ? r.json() : null)
            .then(c => { if (c && mostrado === null) pinta(c, true); }).catch(() => { });
        return rede.then(d => { if (d) pinta(d, false); else if (mostrado === null) render(null, false); });
    };
    LX.track = function (nome, p) { if (document.prerendering) { document.addEventListener('prerenderingchange', () => LX.track(nome, p), { once: true }); return; } try { if (LX.config.ga && window.gtag) gtag('event', nome, Object.assign({ pagina: document.body.dataset.page || '' }, p || {})); } catch (_) { } };
    function rastrear() {
        const usadas = new Set();
        document.addEventListener('submit', ev => { if (ev.target.matches && ev.target.matches('form[action*="buttondown"]')) LX.track('sign_up', { method: 'newsletter' }); }, true);
        document.addEventListener('click', ev => {
            const a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
            const h = a.getAttribute('href') || '';
            if (/t\.me\//.test(h)) LX.track('join_group', { group_id: 'telegram_lectnex' });
            else if (/instagram\.com|tiktok\.com|x\.com\//.test(h)) LX.track('rede_social', { rede: h.includes('instagram') ? 'instagram' : h.includes('tiktok') ? 'tiktok' : 'x' });
            else if (h.startsWith('mailto:')) LX.track('contato_email');
        }, true);
        const usou = ev => {
            const t = ev.target; if (!t || !t.closest || t.closest('#lx-palette, #lx-cookies, form[action*="buttondown"], header, #lx-topbar')) return;
            const sec = t.closest('section[id], [data-ferramenta]'); if (!sec) return;
            const nome = sec.dataset.ferramenta || sec.id; if (usadas.has(nome)) return;
            usadas.add(nome); LX.track('ferramenta_usada', { ferramenta: nome });
        };
        document.addEventListener('input', usou, true);
        document.addEventListener('change', usou, true);
        window.addEventListener('appinstalled', () => LX.track('app_instalado'));
    }
    // Nota de velocidade dos visitantes reais (Core Web Vitals, biblioteca oficial web-vitals do Google, ~2 KB).
    // Vai para o Analytics como evento cwv_<métrica>_<bom|melhorar|ruim>, com o valor (ms; CLS × 1000) em "value".
    // O nome do evento carrega a nota para o relatório semanal ler sem precisar de dimensão personalizada no Analytics.
    // Só o tempo é medido: nada de texto da página nem dado pessoal. Carrega depois de tudo, quando o navegador está livre.
    let vitaisLigado = false;
    function vitais() {
        if (ckGet() !== 'sim') { document.addEventListener('lx:cookies', e => { if (e.detail) vitais(); }, { once: true }); return; } // só com o "Aceitar"
        if (vitaisLigado) return; vitaisLigado = true;
        const nota = { good: 'bom', 'needs-improvement': 'melhorar', poor: 'ruim' };
        const envia = m => LX.track(`cwv_${m.name.toLowerCase()}_${nota[m.rating] || 'melhorar'}`,
            { value: Math.round(m.name === 'CLS' ? m.value * 1000 : m.value), metric_id: m.id, non_interaction: true });
        const carrega = () => {
            const sc = document.createElement('script'); sc.async = true;
            sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/web-vitals/4.2.4/web-vitals.iife.js';
            sc.onload = () => { const w = window.webVitals; if (!w) return; try { w.onLCP(envia); w.onINP(envia); w.onCLS(envia); } catch (e) { } };
            document.head.appendChild(sc);
        };
        const quandoLivre = () => (window.requestIdleCallback || (f => setTimeout(f, 2000)))(carrega, { timeout: 5000 });
        if (document.readyState === 'complete') quandoLivre(); else window.addEventListener('load', quandoLivre, { once: true });
    }
    function analytics() {
        const id = LX.config.ga; if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;
        const esc = ckGet();
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { dataLayer.push(arguments); };
        gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: esc === 'sim' ? 'granted' : 'denied', wait_for_update: 500 });
        gtag('js', new Date());
        gtag('config', id, { page_title: document.title });
        document.addEventListener('click', ev => { const a = ev.target.closest && ev.target.closest('a[data-nav]'); if (a) LX.track('menu_clique', { destino: a.dataset.nav, Destino: a.dataset.nav, lugar: a.closest('footer') ? 'rodape' : a.closest('nav') ? 'menu' : 'menu_celular' }); });
        const load = () => { const sc = document.createElement('script'); sc.async = true; sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + id; document.head.appendChild(sc); };
        (window.requestIdleCallback || (f => setTimeout(f, 1200)))(load);
        rastrear();
        vitais();
        if (!esc) banner();
    }
    function banner() {
        if (document.getElementById('lx-cookies')) return;
        const d = document.createElement('div');
        d.id = 'lx-cookies';
        d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookies de análise');
        d.className = 'fixed z-[60] bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-sm bg-white dark:bg-[#0B1826] border border-slate-300 dark:border-lect-borderDark shadow-2xl p-4 text-sm';
        d.innerHTML = `<p class="text-slate-700 dark:text-slate-200 leading-relaxed"><i class="ph-bold ph-cookie text-lect-orange"></i> Usamos cookies do <strong>Google Analytics</strong> só para saber quais páginas e ferramentas são mais úteis. Nada de anúncios. <a href="privacidade.html" class="text-lect-teal underline">Saiba mais</a></p>
            <div class="flex gap-2 mt-3"><button type="button" data-ck="0" class="flex-1 px-3 py-2 border border-slate-300 dark:border-lect-borderDark font-semibold hover:border-lect-teal">Recusar</button><button type="button" data-ck="1" class="flex-1 px-3 py-2 bg-lect-teal hover:bg-teal-700 text-white font-bold">Aceitar</button></div>`;
        d.addEventListener('click', ev => { const b = ev.target.closest('[data-ck]'); if (b) LX.cookies(b.dataset.ck === '1'); });
        document.body.appendChild(d);
    }

    /* ------------------------------------------------------------------ ALERTAS NO CELULAR (OneSignal) */
    // Qualquer [data-lx-push] vira botão. As escolhas viram tags: surpresa, agenda (5 min antes), leitura (Leitura do Dia e Plano do Dia 8h45, ver scripts/plano_push.py).
    const PUSH_OPTS = [['surpresa', 'Surpresas e manchetes fortes', 'Dado fora do consenso ou notícia de alto impacto (no máx. 5 por dia)'], ['agenda', 'Dado forte em 5 min', 'Payroll, IPCA, Copom, CPI… com horário e o que costuma mexer (WIN ▲, WDO ▼)'], ['leitura', 'Leitura do Dia', 'Todo dia por volta das 7h45'], ['plano', 'Plano do Dia às 8h45', 'Nos dias de pregão: contrato vigente e dados fortes do dia']];
    let osReady = null;
    function oneSignal() {
        if (osReady) return osReady;
        osReady = new Promise((ok, fail) => {
            window.OneSignalDeferred = window.OneSignalDeferred || [];
            OneSignalDeferred.push(async OS => {
                try {
                    const base = location.pathname.replace(/[^/]*$/, ''); // /lectnex/
                    await OS.init({ appId: LX.config.onesignal, safari_web_id: LX.config.onesignalSafari, serviceWorkerPath: base.slice(1) + 'push/OneSignalSDKWorker.js', serviceWorkerParam: { scope: base + 'push/' }, notifyButton: { enable: false } });
                    ok(OS);
                } catch (e) { fail(e); }
            });
            const sc = document.createElement('script'); sc.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; sc.defer = true; sc.onerror = fail; document.head.appendChild(sc);
        });
        return osReady;
    }
    function pushPanel() {
        let el = document.getElementById('lx-push'); if (el) { el.remove(); return; }
        let saved = {}; try { saved = JSON.parse(localStorage.getItem('lectnex-push-v1') || '{}'); } catch (_) { }
        el = document.createElement('div'); el.id = 'lx-push'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Alertas no celular');
        el.className = 'fixed z-[90] bottom-3 left-3 right-3 sm:left-auto sm:w-[360px] term-panel shadow-2xl p-4 text-slate-800 dark:text-slate-200';
        const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
        el.innerHTML = `<div class="flex items-start justify-between gap-2"><strong class="font-display inline-flex items-center gap-2"><i class="ph-bold ph-bell-ringing text-lect-orange"></i>Alertas no celular</strong><button type="button" data-x class="text-slate-400 hover:text-lect-teal" aria-label="Fechar"><i class="ph-bold ph-x"></i></button></div>
            ${ios && !standalone ? '<p class="mt-2 text-xs text-slate-500">No iPhone, primeiro instale o app: toque em Compartilhar → "Adicionar à Tela de Início", abra o Lectnex pelo ícone e volte aqui.</p>' : ''}
            <div class="mt-3 space-y-2">${PUSH_OPTS.map(([k, t, d]) => `<label class="flex items-start gap-2.5 cursor-pointer"><input type="checkbox" data-k="${k}" class="mt-0.5 accent-[#009988]" ${saved[k] !== false ? 'checked' : ''}><span><strong class="block text-sm">${t}</strong><span class="text-[11px] text-slate-500">${d}</span></span></label>`).join('')}</div>
            <button type="button" data-go class="mt-4 w-full px-4 py-2 bg-lect-orange hover:brightness-110 text-lect-navy font-mono text-xs font-bold">ATIVAR ALERTAS</button>
            <p data-msg class="mt-2 text-[11px] text-slate-500 font-mono">Grátis. Você pode desligar quando quiser. Educacional, não é recomendação.</p>`;
        document.body.appendChild(el);
        el.querySelector('[data-x]').onclick = () => el.remove();
        el.querySelector('[data-go]').onclick = async () => {
            const msg = el.querySelector('[data-msg]'), tags = {};
            el.querySelectorAll('[data-k]').forEach(c => { tags[c.dataset.k] = c.checked ? '1' : '0'; });
            try { localStorage.setItem('lectnex-push-v1', JSON.stringify(Object.fromEntries(Object.entries(tags).map(([k, v]) => [k, v === '1'])))); } catch (_) { }
            // O plano grátis do OneSignal limita etiquetas por pessoa: "plano" vai junto na tag leitura (0 nada, 1 Leitura, 2 Leitura + Plano, 3 só Plano)
            tags.leitura = tags.leitura === '1' ? (tags.plano === '1' ? '2' : '1') : (tags.plano === '1' ? '3' : '0'); delete tags.plano;
            msg.textContent = 'Conectando…';
            try {
                const OS = await oneSignal();
                if (!OS.Notifications.permission) await OS.Notifications.requestPermission();
                if (!OS.Notifications.permission) { msg.textContent = 'Permissão negada. Libere as notificações do site nas configurações do navegador.'; return; }
                await OS.User.PushSubscription.optIn();
                await OS.User.addTags(tags);
                LX.track('push_ativado', { tipos: Object.keys(tags).filter(k => tags[k] === '1').join(',') });
                msg.innerHTML = '<span class="text-emerald-500">✓ Alertas ativados.</span> Para mudar, abra este painel de novo.';
                setTimeout(() => el.remove(), 2500);
            } catch (e) { msg.textContent = 'Não foi possível ativar agora. Tente de novo em instantes.'; }
        };
    }
    // Liga/desliga alertas das ações favoritas (até 3, limite de etiquetas do plano grátis do OneSignal): tags a1, a2, a3
    LX.pushAcoes = async function (lista) {
        if (!LX.config.onesignal) throw new Error('alertas desligados');
        const OS = await oneSignal();
        if (lista.length) {
            if (!OS.Notifications.permission) await OS.Notifications.requestPermission();
            if (!OS.Notifications.permission) throw new Error('permissão negada');
            await OS.User.PushSubscription.optIn();
        }
        const tags = {}; ['a1', 'a2', 'a3'].forEach((k, i) => { if (lista[i]) tags[k] = lista[i]; });
        const tirar = ['a1', 'a2', 'a3'].filter((k, i) => !lista[i]);
        if (tirar.length) await OS.User.removeTags(tirar);
        if (Object.keys(tags).length) await OS.User.addTags(tags);
        LX.track('alerta_acoes', { quantidade: lista.length });
        return true;
    };
    LX.pushButtons = () => pushButtons();
    function pushButtons() {
        if (!LX.config.onesignal || !('Notification' in window || navigator.standalone)) return;
        document.querySelectorAll('[data-lx-push]').forEach(b => { b.classList.remove('hidden'); b.classList.add('inline-flex'); b.onclick = pushPanel; });
    }

    /* ------------------------------------------------------------------ STATUS DOS DADOS (rodapé) */
    function footStatus() {
        const el = document.getElementById('lx-status'); if (!el) return;
        const tz = { timeZone: 'America/Sao_Paulo' };
        const brt = d => new Date(d.toLocaleString('en-US', tz)); // relógio de Brasília
        const now = new Date(), nb = brt(now), hojeISO = LX.iso(nb);
        const hm = d => d.toLocaleTimeString('pt-BR', { ...tz, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
        const quando = d => { const min = Math.round((now - d) / 6e4); if (min < 60) return `há ${Math.max(1, min)} min`; return LX.iso(brt(d)) === hojeISO ? `às ${hm(d)}` : `${d.toLocaleDateString('pt-BR', { ...tz, weekday: 'short' }).replace('.', '')} ${hm(d)}`; };
        const vez = footStatus.vez = (footStatus.vez || 0) + 1, pega = f => LX.dados(f, vez > 1); // 1ª vez: aproveita o download da página
        Promise.all([pega('cotacoes'), pega('leitura'), pega('calendario')]).then(([cot, lei, cal]) => {
            if (!cot && !lei && !cal) { pinta('bg-slate-500', 'Status indisponível', ''); return; }
            const mins = nb.getHours() * 60 + nb.getMinutes();
            const pregao = LX.isBusinessDay(nb) && mins >= 10 * 60 + 45 && mins <= 18 * 60 + 45;
            const partes = [], atrasos = [];
            if (cot && cot.atualizado_em) {
                const t = new Date(cot.atualizado_em), h = (now - t) / 36e5;
                partes.push(`Cotações ${quando(t)}`);
                if (pregao && h > 1.5) atrasos.push('cotações');
            }
            if (lei && lei.data) {
                const hoje = lei.data === hojeISO;
                partes.push(hoje ? 'Leitura de hoje' : `Leitura de ${lei.data.slice(8, 10)}/${lei.data.slice(5, 7)}`);
                if (!hoje && mins >= 9 * 60) atrasos.push('Leitura');
            }
            if (cal && cal.atualizado_em) {
                const t = new Date(cal.atualizado_em);
                partes.push(`Agenda ${quando(t)}`);
                if ((now - t) / 36e5 > 28) atrasos.push('agenda');
            }
            // O alerta de atraso fica só na página Status: no rodapé, um atraso normal de fim de semana fazia o site parecer quebrado.
            pinta('bg-emerald-400', pregao ? 'Horário dos dados' : 'Horário dos dados · mercado fechado', partes.join(' · '));
        });
        function pinta(cor, titulo, det) {
            el.innerHTML = `<span class="lx-dot mt-1 shrink-0 w-2 h-2 rounded-full ${cor}"></span><span><strong class="text-slate-300 font-semibold">${titulo}</strong>${det ? `<span class="block sm:inline text-slate-400 sm:ml-1.5">${det}</span>` : ''}</span>`;
        }
    }

    /* ------------------------------------------------------------------ GLOSSÁRIO NO TEXTO (dicas ao passar o mouse/tocar) */
    // Marca a 1ª ocorrência de cada termo de data/glossario.json no conteúdo da página (até 30 por página).
    function glossDicas() {
        const pg = document.body.dataset.page || '';
        if (['glossario', 'links'].includes(pg)) return;
        const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        fetch('data/glossario.json', { cache: 'force-cache' }).then(r => r.ok ? r.json() : null).then(g => {
            if (!g) return;
            const termos = [], vistos = new Set();
            (g.termos || []).forEach((x, i) => {
                const m = x.t.match(/^(.*?)\s*\((.*)\)\s*$/);
                const nomes = m ? [m[1], m[2]] : [x.t];
                nomes.forEach(n => {
                    n = n.trim();
                    if (n.length < 3 && !/^[A-Z]{2,}$/.test(n)) return;
                    if (/^(dedo-duro|preço\/lucro|juros sobre capital próprio|preço\/valor patrimonial|inflação implícita|dado econômico|aluguel de ações)$/i.test(n)) return;
                    const k = n.toLowerCase(); if (vistos.has(k)) return; vistos.add(k);
                    const sigla = /^[A-Z0-9/+]{2,}$/.test(n);
                    const esc = n.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\s+/g, '\\s+');
                    termos.push({ i, sigla, k: sigla ? n.split(/\s+/)[0] : n.toLowerCase().split(/\s+/)[0], len: esc.length, fonte: `(^|[^\\p{L}\\p{N}])(${esc})(?![\\p{L}\\p{N}])` }); // expressão compilada só se o filtro barato passar
                });
            });
            termos.sort((a, b) => b.len - a.len);
            const feitos = new Set(); let total = 0, rodando = false, deNovo = false;
            // Varre em fatias de ~8 ms e devolve a vez ao navegador entre elas: antes era uma tarefa única de ~300 ms
            // no celular, que travava o primeiro toque na página (nota INP do Google).
            const pausa = () => window.scheduler && scheduler.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0));
            const varrer = async raiz => {
                if (total >= 30) return;
                if (rodando) { deNovo = true; return; }
                rodando = true;
                const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
                    acceptNode: n => {
                        if (!n.nodeValue || n.nodeValue.trim().length < 3 || !/[a-zà-ú]/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT; // rótulos em caixa alta ficam de fora
                        const p = n.parentElement;
                        if (!p || p.closest('.term-label,.src-tag,nav,a,button,input,textarea,select,option,label,code,pre,script,style,abbr,h1,svg,summary,noscript,[contenteditable],#lx-header,#lx-topbar,#lx-footer,#lx-palette,#lx-cookies,[data-sem-glossario],.lx-gl-tip')) return NodeFilter.FILTER_REJECT;
                        return NodeFilter.FILTER_ACCEPT;
                    }
                });
                const nos = []; while (w.nextNode()) nos.push(w.currentNode);
                let t0 = performance.now();
                for (const no of nos) {
                    if (total >= 30) break;
                    if (performance.now() - t0 > 8) { await pausa(); t0 = performance.now(); }
                    if (!no.isConnected || !no.parentNode) continue;
                    const txt = no.nodeValue, low = txt.toLowerCase();
                    for (const t of termos) {
                        if (feitos.has(t.i) || !(t.sigla ? txt : low).includes(t.k)) continue; // filtro barato antes da expressão regular
                        const m = txt.match(t.re || (t.re = new RegExp(t.fonte, t.sigla ? 'u' : 'iu'))); if (!m) continue;
                        const ini = m.index + m[1].length, fim = ini + m[2].length;
                        const depois = no.splitText(ini); depois.nodeValue = depois.nodeValue.slice(m[2].length);
                        const ab = document.createElement('abbr');
                        ab.className = 'lx-gl'; ab.tabIndex = 0; ab.dataset.gl = t.i; ab.textContent = m[2]; ab.removeAttribute('title');
                        depois.parentNode.insertBefore(ab, depois);
                        feitos.add(t.i); total++;
                        break; // um termo por trecho de texto
                    }
                }
                rodando = false;
                if (deNovo) { deNovo = false; varrer(raiz); }
            };
            const main = document.querySelector('main') || document.body;
            varrer(main);
            // conteúdo que chega depois (Leitura, calendário…): varre de novo, com folga
            let tmr; new MutationObserver(ms => { if (total >= 30 || ms.every(m => [...m.addedNodes].every(n => n.classList && n.classList.contains('lx-gl')))) return; clearTimeout(tmr); tmr = setTimeout(() => varrer(main), 900); }).observe(main, { childList: true, subtree: true });

            // dica flutuante
            const tip = document.createElement('div');
            tip.className = 'lx-gl-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
            document.body.appendChild(tip);
            let aberto = null, fechar;
            const mostrar = el => {
                clearTimeout(fechar);
                const x = g.termos[+el.dataset.gl]; if (!x) return;
                const d = x.d.length > 230 ? x.d.slice(0, 227).replace(/\s+\S*$/, '') + '…' : x.d;
                tip.innerHTML = `<strong>${LX.esc(x.t)}</strong><p>${LX.esc(d)}</p><a href="glossario.html#${slug(x.t)}">Ver no glossário →</a>`;
                tip.hidden = false; aberto = el;
                const r = el.getBoundingClientRect(), tw = Math.min(320, window.innerWidth - 24);
                tip.style.width = tw + 'px';
                const left = Math.max(12, Math.min(window.innerWidth - tw - 12, r.left + r.width / 2 - tw / 2));
                const th = tip.offsetHeight, top = r.bottom + 8 + th > window.innerHeight && r.top > th + 12 ? r.top - th - 8 : r.bottom + 8;
                tip.style.left = left + 'px'; tip.style.top = (top + window.scrollY) + 'px';
                LX.track('glossario_dica', { termo: x.t });
            };
            const esconder = () => { fechar = setTimeout(() => { tip.hidden = true; aberto = null; }, 180); };
            document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('.lx-gl'); if (el) mostrar(el); else if (aberto && !e.target.closest('.lx-gl-tip')) esconder(); });
            tip.addEventListener('mouseenter', () => clearTimeout(fechar));
            document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('lx-gl')) mostrar(e.target); });
            document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('.lx-gl'); if (el) { e.preventDefault(); aberto === el && !tip.hidden ? (tip.hidden = true, aberto = null) : mostrar(el); } else if (!e.target.closest('.lx-gl-tip')) { tip.hidden = true; aberto = null; } });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') { tip.hidden = true; aberto = null; } });
            window.addEventListener('scroll', () => { if (!tip.hidden && aberto) { const r = aberto.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) { tip.hidden = true; aberto = null; } } }, { passive: true });
        }).catch(() => { });
    }

    /* ------------------------------------------------------------------ AVISO DE MANCHETE FORTE (todas as páginas) */
    const AV = 'lectnex-avisos-noticias', VISTAS = 'lectnex-noticias-vistas';
    LX.avisosNoticias = function (v) {
        try { if (v === undefined) return localStorage.getItem(AV) !== '0'; localStorage.setItem(AV, v ? '1' : '0'); } catch (_) { return v === undefined ? true : v; }
        return v;
    };
    function avisosNoticias() {
        if (['links'].includes(document.body.dataset.page || '')) return;
        let ultimo = 0, el = null;
        const vistas = () => { try { return JSON.parse(localStorage.getItem(VISTAS) || '[]'); } catch (_) { return []; } };
        const marcar = u => { try { const v = vistas().filter(x => x !== u); v.push(u); localStorage.setItem(VISTAS, JSON.stringify(v.slice(-60))); } catch (_) { } };
        const visivel = () => { const p = document.getElementById('ultimas'); if (!p) return false; const r = p.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
        function mostrar(n) {
            if (!el) { el = document.createElement('div'); el.className = 'lx-toast-news'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
            const min = Math.max(1, Math.round((Date.now() - new Date(n.publicado)) / 6e4));
            el.innerHTML = `<b>⚡ AGORA NO MERCADO · ${LX.esc(n.fonte)} · há ${min} min</b><a href="${LX.esc(n.url)}" target="_blank" rel="noopener nofollow">${LX.esc(n.titulo)}</a><button type="button" aria-label="Fechar">×</button>`;
            el.querySelector('button').onclick = () => el.classList.remove('on');
            el.querySelector('a').onclick = () => LX.track('aviso_noticia', { fonte: n.fonte });
            requestAnimationFrame(() => el.classList.add('on'));
            clearTimeout(mostrar.t); mostrar.t = setTimeout(() => el && el.classList.remove('on'), 14000);
        }
        function checar() {
            if (!LX.avisosNoticias() || document.hidden) return;
            const t = Math.floor(Date.now() / 6e4);
            fetch('https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json?t=' + t, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
                if (!d) return;
                const v = new Set(vistas());
                const n = (d.noticias || []).filter(x => x.impacto === 'alto' && (Date.now() - new Date(x.publicado)) / 6e4 <= 15 && !v.has(x.url))
                    .sort((a, b) => new Date(b.publicado) - new Date(a.publicado))[0];
                if (!n) return;
                marcar(n.url);
                if (visivel() || Date.now() - ultimo < 4 * 6e4) return;  // o painel já está na tela ou houve aviso há pouco
                ultimo = Date.now(); mostrar(n);
            }).catch(() => { });
        }
        setTimeout(checar, 15000); setInterval(checar, 2 * 6e4);
    }

    /* ------------------------------------------------------------------ PRÉ-CARREGAMENTO (Speculation Rules) */
    // Página pré-carregada pelo navegador ainda não foi vista: analytics e eventos esperam ela virar a página da tela.
    function depoisDeVisto(f) { if (document.prerendering) document.addEventListener('prerenderingchange', () => f(), { once: true }); else f(); }
    LX.depoisDeVisto = depoisDeVisto;
    // Transição entre páginas (CSS @view-transition): se a página nova demora para desenhar, o navegador desiste da animação
    // e abre a página normal. Isso não é erro para quem usa; aqui só evitamos o aviso no console.
    window.addEventListener('pagereveal', e => { const vt = e.viewTransition; if (vt) [vt.ready, vt.finished, vt.updateCallbackDone].forEach(pr => pr && pr.catch(() => {})); });
    function especular() {
        // Ao encostar o dedo/mouse num link do site, o navegador já prepara a próxima página (Chrome/Edge; os demais ignoram).
        if (!(HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) || document.querySelector('script[type=speculationrules]')) return;
        const s = document.createElement('script'); s.type = 'speculationrules';
        s.textContent = JSON.stringify({
            prerender: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: ['/*.json', '/*.xml', '/*.jpg', '/*.png', '/*.gif', '/*.pdf', '/*.csv', '/*.zip', '/data/*'] } },
                { not: { selector_matches: '[target=_blank], [download], [rel~=nofollow], [data-sem-pre]' } }] }, eagerness: 'moderate' }]
        });
        document.head.appendChild(s);
    }

    /* ------------------------------------------------------------------ BOOT */
    function boot() {
        LX.renderChrome(document.body.dataset.page || '');
        try { const h1 = document.querySelector('main h1, body > section h1, h1'); const hero = h1 && h1.closest('section'); if (hero && !hero.querySelector('.lx-flow')) { hero.classList.add('lx-hero'); hero.appendChild(LX.flow()); } } catch (_) { }
        tickClock(); paintSessions(); LX.fill();
        nextSlot(); rollBanner(); setInterval(rollBanner, 60000);
        pwa(); pushButtons(); depoisDeVisto(analytics);
        especular();
        const hc = document.getElementById('lx-hc'); if (hc) hc.onclick = () => { const on = document.documentElement.classList.toggle('lx-hc'); try { localStorage.setItem('lectnex-hc', on ? '1' : '0'); } catch (_) { } };
        LX.dados('calendario').then(j => { calEvs = j && Array.isArray(j.eventos) ? j.eventos : []; nextBar(); setInterval(nextBar, 15000); }).catch(() => { calEvs = []; nextBar(); });
        newsForms(); convites();
        (window.requestIdleCallback || (f => setTimeout(f, 1500)))(footStatus); setInterval(footStatus, 5 * 6e4);
        setTimeout(() => (window.requestIdleCallback || (f => f()))(glossDicas), 1800);
        avisosNoticias();
        if (LX.config.newsletter) fetch('data/newsletter.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.inscritos >= 25) { newsCount = j.inscritos; newsForms(); } }).catch(() => { });
        if (LX.config.telegram) fetch('data/telegram.json?t=' + Math.floor(Date.now() / 36e5), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.seguidores >= 25) { tgCount = j.seguidores; newsForms(); } }).catch(() => { });
        // Com cache, as páginas já desenham câmbio e indicadores antes da resposta das APIs
        if (LX.data.cachedAt) document.dispatchEvent(new CustomEvent('lx:macro', { detail: LX.data }));
        if (LX.data.fxCached) document.dispatchEvent(new CustomEvent('lx:fx', { detail: LX.data.fx }));
        setInterval(tickClock, 1000);
        setInterval(paintSessions, 30000);
        LX.loadMacro(); LX.loadPTAX(); LX.loadFX();
        setInterval(LX.loadFX, 30000);
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') document.querySelectorAll('[data-lx-modal]').forEach(m => { m.classList.add('hidden'); m.classList.remove('flex'); });
        });
    }
    // Tabela mais larga que a tela: quem usa só o teclado precisa conseguir focar nela para rolar com as setas (achado do axe-core)
    const rolaveis = () => document.querySelectorAll('.overflow-x-auto').forEach(el => {
        if (el.scrollWidth <= el.clientWidth + 1 || el.hasAttribute('tabindex') || !el.querySelector('table')) return;
        el.tabIndex = 0; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Tabela: role para o lado para ver tudo');
    });
    const verRolaveis = () => { rolaveis(); setTimeout(rolaveis, 1500); };
    if (document.readyState === 'complete') verRolaveis(); else window.addEventListener('load', verRolaveis, { once: true });
    window.addEventListener('resize', () => { clearTimeout(rolaveis.t); rolaveis.t = setTimeout(rolaveis, 300); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
