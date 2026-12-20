/* Lectnex Fit · animações dos exercícios.
   Desenho próprio do Lectnex: um boneco articulado em SVG (cinemática inversa de dois segmentos)
   que se move entre posições-chave de cada movimento, com o equipamento desenhado junto.
   Nenhuma imagem de terceiros. */
(function () {
    'use strict';
    const LT = 32, HEAD = 9.5, HR = 6.5, UA = 17, FA = 16, TH = 21, SH = 20, FOOT = 7, FLOOR = 108;
    const C = { body: '#DCE3F0', far: '#7F8DAC', hot: '#FF7A2F', hotFar: '#B95A2A', steel: '#A9BAD6', plate: '#14B3A6', mach: '#3A4E7C', mach2: '#2B3D66', cable: '#8FA3C4' };
    const rad = d => d * Math.PI / 180;
    const dir = (a, l) => [Math.cos(rad(a)) * l, -Math.sin(rad(a)) * l];
    const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
    function ik(root, tgt, l1, l2, s) {
        const dx = tgt[0] - root[0], dy = tgt[1] - root[1];
        let d = Math.hypot(dx, dy) || .001;
        const dm = Math.min(Math.max(d, Math.abs(l1 - l2) + .01), l1 + l2 - .01);
        const base = Math.atan2(dy, dx);
        const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + dm * dm - l2 * l2) / (2 * l1 * dm))));
        const j = [root[0] + l1 * Math.cos(base + s * a), root[1] + l1 * Math.sin(base + s * a)];
        const e = [root[0] + dx / d * dm, root[1] + dy / d * dm];
        return [j, e];
    }
    const f1 = n => Math.round(n * 10) / 10;
    const ln = (a, b, w, c) => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    const ci = (p, r, c, st) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${c}"${st ? ` stroke="${st}" stroke-width="1.5"` : ''}/>`;
    const rc = (x, y, w, h, c, r = 1.5) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="${c}"/>`;

    /* ---- poses: lado (v:'s') ou frente (v:'f') ---- */
    function skel(P) {
        const tl = LT * (P.tl || 1);
        if (P.v === 'f') {
            const H = P.H, S = [H[0], H[1] - tl];
            const hl = P.a, hr = P.ar || [2 * H[0] - hl[0], hl[1]];
            const fl = P.l, fr = P.lr || [2 * H[0] - fl[0], fl[1]];
            const sL = [S[0] - 10, S[1] + 2], sR = [S[0] + 10, S[1] + 2], hL = [H[0] - 5.5, H[1]], hR = [H[0] + 5.5, H[1]];
            const [eL, wL] = ik(sL, hl, UA, FA, P.eb ?? -1), [eR, wR] = ik(sR, hr, UA, FA, -(P.eb ?? -1));
            const [kL, aL] = ik(hL, fl, TH, SH, P.kb ?? 1), [kR, aR] = ik(hR, fr, TH, SH, -(P.kb ?? 1));
            return { v: 'f', H, S, head: [S[0], S[1] - HEAD], sL, sR, hL, hR, eL, wL, eR, wR, kL, aL, kR, aR };
        }
        const H = P.H, S = add(H, dir(P.t, tl)), head = add(S, dir(P.t, HEAD));
        const an = P.a[0].length ? P.a[0] : P.a, af = P.a[0].length ? P.a[1] : [an[0] - 2.5, an[1] - 1.5];
        const ln_ = P.l[0].length ? P.l[0] : P.l, lf = P.l[0].length ? P.l[1] : [ln_[0] - 2.5, ln_[1]];
        const [en, wn] = ik(S, an, UA, FA, P.eb ?? 1), [ef, wf] = ik(S, af, UA, FA, P.eb2 ?? P.eb ?? 1);
        const [kn, ann] = ik(H, ln_, TH, SH, P.kb ?? -1), [kf, anf] = ik(H, lf, TH, SH, P.kb2 ?? P.kb ?? -1);
        return { v: 's', H, S, head, en, wn, ef, wf, kn, an: ann, kf, af: anf, ft: P.ft || 0, ft2: P.ft2 ?? P.ft ?? 0, t: P.t };
    }
    function body(k, hl) {
        const h = s => hl.includes(s);
        let o = '';
        if (k.v === 'f') {
            const col = s => h(s) ? C.hot : C.body;
            o += ln(k.hL, k.kL, 8, col('th')) + ln(k.kL, k.aL, 6.5, col('sh')) + ln(k.hR, k.kR, 8, col('th')) + ln(k.kR, k.aR, 6.5, col('sh'));
            o += ln(k.aL, [k.aL[0] - 5, k.aL[1] + 1], 4, C.body) + ln(k.aR, [k.aR[0] + 5, k.aR[1] + 1], 4, C.body);
            o += `<path d="M${f1(k.sL[0] - 2)} ${f1(k.sL[1] - 2)}L${f1(k.sR[0] + 2)} ${f1(k.sR[1] - 2)}L${f1(k.hR[0] + 2)} ${f1(k.hR[1] + 2)}L${f1(k.hL[0] - 2)} ${f1(k.hL[1] + 2)}Z" fill="${col('torso')}" stroke="${col('torso')}" stroke-width="4" stroke-linejoin="round"/>`;
            if (h('hip')) o += ci(k.H, 7, C.hot);
            o += ln(k.sL, k.eL, 6.5, col('ua')) + ln(k.eL, k.wL, 5.5, col('fa')) + ln(k.sR, k.eR, 6.5, col('ua')) + ln(k.eR, k.wR, 5.5, col('fa'));
            o += ci(k.head, HR, C.body);
            return o;
        }
        const cf = s => h(s) ? C.hotFar : C.far, cn = s => h(s) ? C.hot : C.body;
        const toe = (a, ft) => add(a, dir(ft, FOOT));
        o += ln(k.H, k.kf, 8.5, cf('th')) + ln(k.kf, k.af, 6.5, cf('sh')) + ln(k.af, toe(k.af, k.ft2), 4.5, C.far);
        o += ln(k.S, k.ef, 6.5, cf('ua')) + ln(k.ef, k.wf, 5.5, cf('fa'));
        o += ln(k.H, k.S, 11, cn('torso'));
        if (h('hip')) o += ci(k.H, 6.5, C.hot);
        o += ci(k.head, HR, C.body);
        o += ln(k.H, k.kn, 8.5, cn('th')) + ln(k.kn, k.an, 6.5, cn('sh')) + ln(k.an, toe(k.an, k.ft), 4.5, C.body);
        o += ln(k.S, k.en, 6.5, cn('ua')) + ln(k.en, k.wn, 5.5, cn('fa'));
        return o;
    }

    /* ---- equipamento ---- */
    function equip(list, k, layer) {
        let o = '';
        for (const e of list) {
            const [ty, ...p] = e;
            const front = ['bar', 'db', 'kb', 'barF', 'dbF', 'handle', 'dbChest', 'pad', 'sled', 'rope'].includes(ty);
            if ((layer === 'front') !== front) continue;
            const W = k.v === 'f' ? k.wL : k.wn, W2 = k.v === 'f' ? k.wR : k.wf;
            switch (ty) {
                case 'floor': o += ln([2, FLOOR], [118, FLOOR], 2, C.mach2); break;
                case 'rect': o += rc(p[0], p[1], p[2], p[3], p[4] || C.mach); break;
                case 'line': o += ln([p[0], p[1]], [p[2], p[3]], p[4] || 5, p[5] || C.mach); break;
                case 'hbar': o += ln([p[1], p[0]], [p[2], p[0]], 3, C.steel); break;
                case 'pulley': o += ci([p[0], p[1]], 3.5, C.mach, C.steel); break;
                case 'cable': { const t = p[2] === 'foot' ? k.an : (p[2] === 'mid' ? [(W[0] + W2[0]) / 2, (W[1] + W2[1]) / 2] : W); o += ln([p[0], p[1]], t, 1.4, C.cable) + ci([p[0], p[1]], 3.5, C.mach, C.steel);
                    if (p[3] === 2) o += ln([p[0], p[1]], W2, 1.4, C.cable); break; }
                case 'cable2': o += ln([p[0], p[1]], W, 1.4, C.cable) + ln([p[2], p[3]], W2, 1.4, C.cable) + ci([p[0], p[1]], 3.5, C.mach, C.steel) + ci([p[2], p[3]], 3.5, C.mach, C.steel); break;
                case 'bar': o += ln([W[0] - 2, W[1]], [W[0] + 2, W[1]], 3, C.steel) + ci(W, 9.5, C.plate) + ci(W, 2.2, C.steel); break;
                case 'barF': { const a = W, b = W2, ex = 12; o += ln([a[0] - ex, a[1]], [b[0] + ex, b[1]], 2.6, C.steel) + rc(a[0] - ex - 3, a[1] - 9, 5, 18, C.plate) + rc(b[0] + ex - 2, b[1] - 9, 5, 18, C.plate); break; }
                case 'db': for (const w of [W2, W]) o += ci(w, 4.6, C.plate) + ci(w, 1.6, C.steel); break;
                case 'dbF': for (const w of [W, W2]) o += rc(w[0] - 2.5, w[1] - 7, 5, 14, C.plate) + ln([w[0], w[1] - 5], [w[0], w[1] + 5], 2, C.steel); break;
                case 'dbChest': o += rc(W[0] - 3, W[1] - 9, 6, 18, C.plate); break;
                case 'kb': o += ci([W[0], W[1] + 5], 6, C.plate) + `<path d="M${f1(W[0] - 3.5)} ${f1(W[1] + 1)}Q${f1(W[0])} ${f1(W[1] - 4)} ${f1(W[0] + 3.5)} ${f1(W[1] + 1)}" fill="none" stroke="${C.steel}" stroke-width="2"/>`; break;
                case 'handle': o += ln([W[0], W[1] - 4], [W[0], W[1] + 4], 3, C.steel); break;
                case 'pad': o += ci(add(k.an, [p[0] || 0, p[1] || -2]), 4.8, C.mach, C.steel); break;
                case 'sled': { const a = k.an, ang = p[0] || 45, v = dir(ang + 90, 13); o += ln([a[0] + 3 - v[0], a[1] - 2 - v[1]], [a[0] + 3 + v[0], a[1] - 2 + v[1]], 6, C.mach) + ln([a[0] + 3, a[1] - 2], [a[0] + 3 + 30 * Math.cos(rad(ang)), a[1] - 2 - 30 * Math.sin(rad(ang))], 2, C.steel); break; }
                case 'rope': { const ph = p[0] || 0, hx = (W[0] + W2[0]) / 2, hy = W[1], ry = 52 * Math.cos(ph * 2 * Math.PI); o += `<path d="M${f1(W[0])} ${f1(hy)}Q${f1(hx + 4 + 34 * Math.sin(ph * 2 * Math.PI))} ${f1(hy + ry)} ${f1(W2[0])} ${f1(W2[1])}" fill="none" stroke="${C.cable}" stroke-width="1.6"/>`; break; }
                case 'bike': o += ln([44, 66], [50, 92], 4, C.mach) + ln([50, 92], [82, 50], 4, C.mach) + ln([82, 50], [76, 38], 4, C.mach) + rc(37, 62, 14, 4, C.mach2) + ln([72, 38], [82, 38], 4, C.steel) + ci([56, 90], 13, 'none', C.mach) + rc(30, 102, 60, 5, C.mach2); break;
                case 'tread': o += ln([8, 110], [112, 98], 6, C.mach) + ln([104, 99], [100, 40], 4, C.mach) + ln([88, 42], [104, 40], 4, C.steel); break;
                case 'rower': o += ln([10, 104], [112, 104], 5, C.mach) + rc(26, 96, 34, 5, C.mach2) + ci([104, 92], 11, C.mach, C.steel) + rc(80, 96, 4, 10, C.mach); break;
            }
        }
        return o;
    }

    /* ---- movimentos ---- */
    const ST = { H: [58, 63], t: 90, a: [60, 63], l: [58, 106] };
    const lying = { H: [70, 80], t: 180, l: [94, 106], kb: 1 };
    const BENCH = ['rect', 18, 85, 66, 5], BLEG = ['line', 30, 90, 30, 108, 4], BLEG2 = ['line', 74, 90, 74, 108, 4];
    const PAT = {
        squat: { K: [{ H: [60, 63], t: 90, a: [55, 31], l: [60, 106], eb: -1 }, { H: [45, 85], t: 58, a: [57, 57], l: [60, 106], eb: -1 }], eq: [['bar']], hl: ['th', 'hip'], d: 2600 },
        goblet: { K: [{ H: [60, 63], t: 90, a: [68, 40], l: [60, 106] }, { H: [45, 85], t: 58, a: [70, 66], l: [60, 106] }], eq: [['dbChest']], hl: ['th', 'hip'], d: 2600 },
        hack: { K: [{ H: [60, 63], t: 90, a: [64, 32], l: [60, 106], eb: -1 }, { H: [45, 85], t: 58, a: [66, 58], l: [60, 106], eb: -1 }], eq: [['rect', 52, 104, 26, 4]], hl: ['th', 'hip'], d: 2600 },
        legpress: { K: [{ H: [54, 84], t: 140, a: [60, 90], l: [76, 68], kb: 1 }, { H: [54, 84], t: 140, a: [60, 90], l: [86, 59], kb: 1 }], eq: [['line', 28, 64, 60, 92, 6], ['rect', 50, 90, 20, 6], ['line', 58, 96, 58, 108, 4], ['sled', 45]], hl: ['th', 'hip'], d: 2400 },
        legext: { K: [{ H: [46, 74], t: 95, a: [50, 80], l: [66, 97], kb: 1 }, { H: [46, 74], t: 95, a: [50, 80], l: [84, 72], kb: 1 }], eq: [['rect', 30, 77, 30, 6], ['line', 36, 76, 36, 108, 5], ['line', 40, 78, 34, 44, 5], ['pad', 1, 0]], hl: ['th'], d: 2000 },
        legcurl: { K: [{ H: [64, 72], t: 180, a: [18, 84], l: [104, 72], kb: 1 }, { H: [64, 72], t: 180, a: [18, 84], l: [88, 52], kb: 1 }], eq: [['rect', 24, 77, 70, 5], ['line', 40, 82, 40, 108, 4], ['line', 84, 82, 84, 108, 4], ['pad', 0, -5]], hl: ['th'], d: 2000 },
        legcurlSeat: { K: [{ H: [46, 74], t: 95, a: [50, 80], l: [84, 74], kb: 1 }, { H: [46, 74], t: 95, a: [50, 80], l: [62, 98], kb: 1 }], eq: [['rect', 30, 77, 30, 6], ['line', 36, 76, 36, 108, 5], ['line', 40, 78, 34, 44, 5], ['pad', 0, 3]], hl: ['th'], d: 2000 },
        hinge: { K: [{ ...ST, a: [61, 64] }, { H: [52, 66], t: 18, a: [80, 88], l: [58, 106] }], eq: [['bar']], hl: ['th', 'hip'], d: 2600 },
        hingeDb: { K: [{ ...ST, a: [61, 64] }, { H: [52, 66], t: 18, a: [80, 88], l: [58, 106] }], eq: [['db']], hl: ['th', 'hip'], d: 2600 },
        deadlift: { K: [{ ...ST, a: [61, 64] }, { H: [47, 80], t: 35, a: [70, 94], l: [58, 106] }], eq: [['bar']], hl: ['th', 'hip', 'torso'], d: 2800 },
        swing: { K: [{ H: [50, 70], t: 30, a: [58, 92], l: [58, 106] }, { H: [58, 63], t: 90, a: [89, 37], l: [58, 106] }], eq: [['kb']], hl: ['th', 'hip'], d: 1400 },
        thrust: { K: [{ H: [52, 92], t: 155, a: [54, 88], l: [74, 106], kb: 1 }, { H: [52, 74], t: 178, a: [54, 72], l: [74, 106], kb: 1 }], eq: [['rect', 2, 80, 24, 6], ['bar']], hl: ['hip', 'th'], d: 2400 },
        bridge: { K: [{ H: [56, 101], t: 180, a: [50, 105], l: [76, 106], kb: 1 }, { H: [56, 88], t: 202, a: [50, 105], l: [76, 106], kb: 1 }], eq: [], hl: ['hip', 'th'], d: 2200 },
        calf: { K: [{ ...ST, a: [61, 64], l: [58, 101], ft: 0 }, { H: [58, 58], t: 90, a: [61, 59], l: [58, 96], ft: -50 }], eq: [['rect', 56, 102, 20, 6], ['line', 46, 63, 46, 20, 5]], hl: ['sh'], d: 1600 },
        calfDb: { K: [{ ...ST, a: [61, 64], l: [58, 101], ft: 0 }, { H: [58, 58], t: 90, a: [61, 59], l: [58, 96], ft: -50 }], eq: [['rect', 56, 102, 20, 6], ['db']], hl: ['sh'], d: 1600 },
        calfSeat: { K: [{ H: [46, 74], t: 95, a: [56, 76], l: [66, 103], kb: 1, ft: 0 }, { H: [46, 72], t: 95, a: [56, 74], l: [66, 98], kb: 1, ft: -50 }], eq: [['rect', 30, 77, 26, 6], ['rect', 62, 104, 18, 5], ['line', 56, 66, 78, 66, 6]], hl: ['sh'], d: 1600 },
        lunge: { K: [{ H: [58, 62], t: 90, a: [[60, 94], [57, 93]], l: [[74, 106], [40, 106]], eb: 1 }, { H: [56, 82], t: 90, a: [[58, 114], [55, 113]], l: [[76, 106], [34, 106]], kb2: -1 }], eq: [['db']], hl: ['th', 'hip'], d: 2400 },
        bulgarian: { K: [{ H: [58, 62], t: 90, a: [[60, 94], [57, 93]], l: [[74, 106], [30, 82]] }, { H: [56, 80], t: 90, a: [[58, 112], [55, 111]], l: [[76, 106], [30, 82]] }], eq: [['rect', 14, 84, 28, 6], ['line', 22, 90, 22, 108, 4], ['db']], hl: ['th', 'hip'], d: 2400 },
        bench: { K: [{ ...lying, a: [40, 46] }, { ...lying, a: [45, 72], eb: -1 }], eq: [BENCH, BLEG, BLEG2, ['bar']], hl: ['torso', 'ua'], d: 2400 },
        benchDb: { K: [{ ...lying, a: [40, 47] }, { ...lying, a: [45, 73], eb: -1 }], eq: [BENCH, BLEG, BLEG2, ['db']], hl: ['torso', 'ua'], d: 2400 },
        benchMac: { K: [{ H: [40, 74], t: 95, a: [76, 36], l: [64, 106], kb: 1 }, { H: [40, 74], t: 95, a: [56, 38], l: [64, 106], kb: 1, eb: -1 }], eq: [['rect', 26, 76, 28, 6], ['line', 30, 78, 26, 30, 6], ['handle']], hl: ['torso', 'ua'], d: 2200 },
        incline: { K: [{ H: [64, 84], t: 145, a: [44, 32], l: [94, 106], kb: 1 }, { H: [64, 84], t: 145, a: [52, 58], l: [94, 106], kb: 1, eb: -1 }], eq: [['line', 18, 58, 62, 90, 6], ['rect', 56, 88, 22, 5], ['line', 60, 92, 60, 108, 4], ['bar']], hl: ['torso', 'ua'], d: 2400 },
        inclineDb: { K: [{ H: [64, 84], t: 145, a: [44, 33], l: [94, 106], kb: 1 }, { H: [64, 84], t: 145, a: [52, 59], l: [94, 106], kb: 1, eb: -1 }], eq: [['line', 18, 58, 62, 90, 6], ['rect', 56, 88, 22, 5], ['line', 60, 92, 60, 108, 4], ['db']], hl: ['torso', 'ua'], d: 2400 },
        flyLying: { K: [{ ...lying, a: [40, 47] }, { ...lying, a: [38, 98], eb: -1 }], eq: [BENCH, BLEG, BLEG2, ['db']], hl: ['torso', 'ua'], d: 2600 },
        flyFront: { K: [{ v: 'f', H: [60, 66], a: [18, 36], l: [54, 106], eb: 1 }, { v: 'f', H: [60, 66], a: [56, 46], l: [54, 106], eb: 1 }], eq: [['cable2', 6, 12, 114, 12]], hl: ['torso', 'ua'], d: 2400 },
        flyMac: { K: [{ v: 'f', H: [60, 70], a: [18, 40], l: [50, 106], eb: 1 }, { v: 'f', H: [60, 70], a: [55, 46], l: [50, 106], eb: 1 }], eq: [['rect', 44, 70, 32, 6], ['handle']], hl: ['torso', 'ua'], d: 2400 },
        pushup: { K: [{ H: [62, 88], t: 154, a: [34, 106], l: [100, 106], eb: -1, ft: -60 }, { H: [59, 99], t: 170, a: [34, 106], l: [100, 106], eb: -1, ft: -60 }], eq: [], hl: ['torso', 'ua'], d: 2000 },
        dip: { K: [{ H: [42, 59], t: 80, a: [50, 60], l: [36, 92], kb: 1 }, { H: [40, 76], t: 80, a: [50, 60], l: [32, 106], kb: 1 }], eq: [['hbar', 61, 36, 66], ['line', 62, 62, 62, 108, 4]], hl: ['torso', 'ua'], d: 2200 },
        benchDip: { K: [{ H: [37, 73], t: 97, a: [28, 77], l: [92, 106], eb: -1 }, { H: [38, 89], t: 97, a: [28, 77], l: [92, 106], eb: -1 }], eq: [['rect', 12, 78, 28, 5], ['line', 18, 82, 18, 108, 4]], hl: ['ua'], d: 2000 },
        pulldown: { K: [{ v: 'f', H: [60, 74], a: [32, 10], l: [50, 106], eb: 1 }, { v: 'f', H: [60, 74], a: [34, 40], l: [50, 106], eb: 1 }], eq: [['cable', 60, 0, 'mid'], ['rect', 42, 76, 36, 6], ['barF']], hl: ['torso', 'ua'], d: 2400 },
        pullup: { K: [{ v: 'f', H: [60, 78], a: [36, 12], l: [54, 112], eb: 1 }, { v: 'f', H: [60, 60], a: [36, 12], l: [54, 96], eb: 1 }], eq: [['hbar', 12, 14, 106]], hl: ['torso', 'ua'], d: 2400 },
        rowBent: { K: [{ H: [50, 64], t: 30, a: [78, 82], l: [58, 106] }, { H: [50, 64], t: 30, a: [64, 66], l: [58, 106], eb: -1 }], eq: [['bar']], hl: ['torso', 'ua'], d: 2200 },
        rowCable: { K: [{ H: [40, 86], t: 80, a: [72, 62], l: [86, 100], kb: 1 }, { H: [40, 86], t: 98, a: [52, 72], l: [86, 100], kb: 1, eb: -1 }], eq: [['rect', 18, 89, 40, 5], ['rect', 86, 88, 5, 16], ['cable', 114, 64], ['handle']], hl: ['torso', 'ua'], d: 2400 },
        rowMac: { K: [{ H: [40, 78], t: 92, a: [74, 52], l: [64, 106], kb: 1 }, { H: [40, 78], t: 92, a: [52, 58], l: [64, 106], kb: 1, eb: -1 }], eq: [['rect', 26, 80, 28, 6], ['rect', 60, 36, 6, 26], ['handle']], hl: ['torso', 'ua'], d: 2200 },
        rowOne: { K: [{ H: [44, 70], t: 8, a: [[76, 98], [78, 80]], l: [[40, 106], [56, 80]], eb: 1 }, { H: [44, 70], t: 8, a: [[62, 72], [78, 80]], l: [[40, 106], [56, 80]], eb: -1 }], eq: [['rect', 50, 81, 44, 5], ['line', 60, 86, 60, 108, 4], ['line', 86, 86, 86, 108, 4], ['db']], hl: ['torso', 'ua'], d: 2200 },
        sapd: { K: [{ H: [52, 63], t: 80, a: [82, 16], l: [56, 106] }, { H: [52, 63], t: 80, a: [62, 64], l: [56, 106] }], eq: [['cable', 100, 2], ['handle']], hl: ['torso', 'ua'], d: 2200 },
        press: { K: [{ v: 'f', H: [60, 76], a: [38, 42], l: [50, 106], eb: 1 }, { v: 'f', H: [60, 76], a: [44, 10], l: [50, 106], eb: 1 }], eq: [['rect', 44, 78, 32, 6], ['dbF']], hl: ['ua'], d: 2200 },
        pressMac: { K: [{ v: 'f', H: [60, 76], a: [38, 42], l: [50, 106], eb: 1 }, { v: 'f', H: [60, 76], a: [44, 12], l: [50, 106], eb: 1 }], eq: [['rect', 44, 78, 32, 6], ['handle']], hl: ['ua'], d: 2200 },
        pressBar: { K: [{ v: 'f', H: [60, 64], a: [38, 30], l: [52, 106], eb: 1 }, { v: 'f', H: [60, 64], a: [44, 0], l: [52, 106], eb: 1 }], eq: [['barF']], hl: ['ua'], d: 2200 },
        lateral: { K: [{ v: 'f', H: [60, 64], a: [44, 64], l: [54, 106], eb: -1 }, { v: 'f', H: [60, 64], a: [18, 36], l: [54, 106], eb: -1 }], eq: [['dbF']], hl: ['ua'], d: 2200 },
        lateralCable: { K: [{ v: 'f', H: [60, 64], a: [62, 66], ar: [80, 64], l: [54, 106], eb: -1 }, { v: 'f', H: [60, 64], a: [62, 66], ar: [102, 36], l: [54, 106], eb: -1 }], eq: [['cable2', 112, 106, 6, 106]], hl: ['ua'], d: 2200 },
        front: { K: [{ ...ST, a: [61, 64] }, { ...ST, a: [92, 32] }], eq: [['db']], hl: ['ua'], d: 2000 },
        rear: { K: [{ H: [50, 64], t: 22, a: [80, 86], l: [58, 106] }, { H: [50, 64], t: 22, a: [74, 58], l: [58, 106] }], eq: [['db']], hl: ['ua', 'torso'], d: 2000 },
        facepull: { K: [{ H: [58, 63], t: 95, a: [88, 30], l: [58, 106] }, { H: [58, 63], t: 95, a: [66, 22], l: [58, 106], eb: -1 }], eq: [['cable', 118, 28], ['handle']], hl: ['ua'], d: 2000 },
        curl: { K: [{ ...ST, a: [61, 64] }, { ...ST, a: [67, 34], eb: -1 }], eq: [['bar']], hl: ['ua'], d: 1800 },
        curlDb: { K: [{ ...ST, a: [61, 64] }, { ...ST, a: [67, 34], eb: -1 }], eq: [['db']], hl: ['ua'], d: 1800 },
        curlCable: { K: [{ ...ST, a: [61, 64] }, { ...ST, a: [67, 34], eb: -1 }], eq: [['cable', 66, 106], ['handle']], hl: ['ua'], d: 1800 },
        curlAlt: { K: [{ ...ST, a: [[61, 64], [57, 34]], eb2: -1 }, { ...ST, a: [[67, 34], [58, 62]], eb: -1, eb2: 1 }], eq: [['db']], hl: ['ua'], d: 2400 },
        scott: { K: [{ H: [40, 76], t: 92, a: [82, 66], l: [62, 106], kb: 1 }, { H: [40, 76], t: 92, a: [66, 40], l: [62, 106], kb: 1, eb: -1 }], eq: [['rect', 26, 78, 28, 6], ['line', 52, 56, 70, 72, 6], ['bar']], hl: ['ua'], d: 2000 },
        pushdown: { K: [{ H: [56, 62], t: 85, a: [74, 46], l: [58, 106], eb: -1 }, { H: [56, 62], t: 85, a: [66, 64], l: [58, 106] }], eq: [['cable', 80, 0], ['handle']], hl: ['ua'], d: 1800 },
        skull: { K: [{ ...lying, a: [40, 46] }, { ...lying, a: [30, 66], eb: 1 }], eq: [BENCH, BLEG, BLEG2, ['bar']], hl: ['ua'], d: 2200 },
        french: { K: [{ H: [56, 74], t: 92, a: [56, 8], l: [76, 106], kb: 1 }, { H: [56, 74], t: 92, a: [44, 34], l: [76, 106], kb: 1, eb: -1 }], eq: [['rect', 42, 76, 28, 6], ['dbChest']], hl: ['ua'], d: 2200 },
        shrug: { K: [{ v: 'f', H: [60, 64], a: [44, 66], l: [54, 106] }, { v: 'f', H: [60, 64], tl: 1.12, a: [44, 62], l: [54, 106] }], eq: [['dbF']], hl: ['torso'], d: 1600 },
        plank: { K: [{ H: [64, 93], t: 168, a: [48, 106], l: [100, 106], eb: -1, ft: -60 }, { H: [64, 91], t: 167, a: [48, 106], l: [100, 106], eb: -1, ft: -60 }], eq: [], hl: ['torso'], d: 3000 },
        crunch: { K: [{ H: [56, 100], t: 180, a: [18, 96], l: [80, 106], kb: 1 }, { H: [56, 100], t: 150, a: [22, 80], l: [80, 106], kb: 1 }], eq: [], hl: ['torso'], d: 1800 },
        legraise: { K: [{ H: [56, 102], t: 180, a: [46, 106], l: [97, 104] }, { H: [56, 102], t: 180, a: [46, 106], l: [60, 62] }], eq: [], hl: ['torso', 'th'], d: 2200 },
        cablecrunch: { K: [{ H: [56, 82], t: 90, a: [62, 44], l: [36, 106], kb: 1, ft: 180 }, { H: [56, 82], t: 38, a: [84, 56], l: [36, 106], kb: 1, ft: 180 }], eq: [['cable', 70, 0]], hl: ['torso'], d: 2000 },
        bike: { cyc: { c: [56, 90], r: 9 }, K: [{ H: [44, 62], t: 78, a: [78, 40], l: [56, 99], kb: 1 }], eq: [['bike']], hl: ['th', 'sh'], d: 1100 },
        walk: { walk: 1, K: [{ H: [56, 60], t: 92, a: [60, 62], l: [56, 104] }], eq: [['tread']], hl: ['th', 'hip'], d: 1300 },
        rower: { K: [{ H: [56, 95], t: 62, a: [88, 84], l: [82, 100], kb: 1 }, { H: [36, 95], t: 108, a: [48, 72], l: [76, 100], kb: 1, eb: -1 }], eq: [['rower']], hl: ['th', 'torso', 'ua'], d: 1800 },
        burpee: { seq: 1, K: [{ ...ST }, { H: [56, 90], t: 30, a: [86, 106], l: [58, 106], kb: -1 }, { H: [56, 93], t: 18, a: [86, 106], l: [16, 106], eb: -1, ft: -60 }, { H: [56, 90], t: 30, a: [86, 106], l: [58, 106], kb: -1 }, { ...ST }, { H: [58, 52], t: 90, a: [62, 10], l: [58, 98] }], eq: [], hl: ['th', 'torso'], d: 3600 },
        climber: { K: [{ H: [56, 93], t: 18, a: [86, 106], l: [[66, 98], [18, 106]], kb: 1, kb2: -1, ft: -60, ft2: -60 }, { H: [56, 93], t: 18, a: [86, 106], l: [[18, 106], [66, 98]], kb: -1, kb2: 1, ft: -60, ft2: -60 }], eq: [], hl: ['torso', 'th'], d: 800 },
        jacks: { K: [{ v: 'f', H: [60, 64], a: [46, 64], l: [56, 106], eb: -1 }, { v: 'f', H: [60, 61], a: [30, 6], l: [40, 104], eb: -1 }], eq: [], hl: ['th', 'ua'], d: 900 },
        rope: { rope: 1, K: [{ H: [58, 63], t: 90, a: [70, 66], l: [58, 106], eb: 1 }, { H: [58, 58], t: 90, a: [70, 61], l: [58, 101], eb: 1, ft: -40 }], eq: [['rope']], hl: ['sh'], d: 650 },
        stand: { K: [{ ...ST }, { ...ST, H: [58, 62] }], eq: [], hl: [], d: 3000 }
    };
    const MAP = {
        'supino-reto': 'bench', 'supino-incl': 'incline', 'supino-halter': 'benchDb', 'supino-incl-halter': 'inclineDb', 'supino-maquina': 'benchMac', 'crucifixo': 'flyLying', 'crossover': 'flyFront', 'voador': 'flyMac',
        'flexao': 'pushup', 'paralelas': 'dip', 'puxada-frontal': 'pulldown', 'barra-fixa': 'pullup', 'remada-curvada': 'rowBent', 'remada-unilateral': 'rowOne', 'remada-baixa': 'rowCable', 'remada-cavalinho': 'rowBent',
        'remada-maquina': 'rowMac', 'pulldown': 'sapd', 'terra': 'deadlift', 'encolhimento': 'shrug', 'desenv-halter': 'press', 'desenv-militar': 'pressBar', 'desenv-maquina': 'pressMac', 'elev-lateral': 'lateral',
        'elev-lateral-polia': 'lateralCable', 'elev-frontal': 'front', 'crucifixo-inv': 'rear', 'face-pull': 'facepull', 'rosca-direta': 'curl', 'rosca-alternada': 'curlAlt', 'rosca-martelo': 'curlDb', 'rosca-scott': 'scott',
        'rosca-concentrada': 'curlDb', 'rosca-polia': 'curlCable', 'triceps-corda': 'pushdown', 'triceps-barra': 'pushdown', 'triceps-testa': 'skull', 'triceps-frances': 'french', 'triceps-banco': 'benchDip', 'supino-fechado': 'bench',
        'agachamento': 'squat', 'agach-goblet': 'goblet', 'leg-press': 'legpress', 'hack': 'hack', 'extensora': 'legext', 'bulgaro': 'bulgarian', 'afundo': 'lunge', 'stiff': 'hinge', 'terra-romeno': 'hingeDb',
        'flexora-mesa': 'legcurl', 'flexora-cadeira': 'legcurlSeat', 'hip-thrust': 'thrust', 'ponte-gluteo': 'bridge', 'abdutora': 'legext', 'gluteo-polia': 'stand', 'panturrilha-pe': 'calf', 'panturrilha-sentado': 'calfSeat',
        'panturrilha-uni': 'calfDb', 'prancha': 'plank', 'abd-crunch': 'crunch', 'elev-pernas': 'legraise', 'abd-polia': 'cablecrunch', 'bike': 'bike', 'esteira': 'walk', 'remo': 'rower', 'burpee': 'burpee', 'escalador': 'climber',
        'polichinelo': 'jacks', 'corda': 'rope', 'kb-swing': 'swing'
    };
    // movimentos que pedem desenho próprio do equipamento
    PAT.abd = PAT.legext;
    PAT.kick = { K: [{ H: [52, 62], t: 100, a: [70, 40], l: [[56, 106], [56, 106]], kb2: -1 }, { H: [52, 62], t: 100, a: [70, 40], l: [[56, 106], [26, 90]], kb2: 1 }], eq: [['cable', 4, 104, 'foot2'], ['line', 74, 20, 74, 108, 5]], hl: ['hip', 'th'], d: 2000 };
    MAP['gluteo-polia'] = 'kick';
    PAT.abdutor = { K: [{ v: 'f', H: [60, 74], a: [46, 78], l: [54, 106] }, { v: 'f', H: [60, 74], a: [46, 78], l: [36, 104] }], eq: [['rect', 42, 76, 36, 6]], hl: ['hip', 'th'], d: 2000 };
    MAP['abdutora'] = 'abdutor';

    const lerp = (a, b, u) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], u)) : (typeof a === 'number' && typeof b === 'number' ? a + (b - a) * u : (u < .5 ? a : b));
    function poseAt(P, ph) {
        const K = P.K;
        if (P.cyc) {
            const th = ph * 2 * Math.PI, c = P.cyc.c, r = P.cyc.r, base = K[0];
            return { ...base, l: [[c[0] + r * Math.cos(th), c[1] + r * Math.sin(th)], [c[0] + r * Math.cos(th + Math.PI), c[1] + r * Math.sin(th + Math.PI)]], kb2: 1 };
        }
        if (P.walk) {
            const th = ph * 2 * Math.PI, b = K[0], st = (s) => [b.l[0] + 12 * Math.sin(th + s), b.l[1] - Math.max(0, 5 * Math.cos(th + s))];
            return { ...b, H: [b.H[0], b.H[1] - 1.5 * Math.abs(Math.sin(th))], l: [st(0), st(Math.PI)], a: [[b.a[0] - 9 * Math.sin(th), b.a[1] - 1], [b.a[0] + 9 * Math.sin(th) - 3, b.a[1] - 2]] };
        }
        const n = K.length;
        if (n === 1) return K[0];
        if (n === 2 && !P.seq) { const u = (1 - Math.cos(ph * 2 * Math.PI)) / 2; return lerp(K[0], K[1], u); }
        const x = ph * n, i = Math.floor(x) % n, f = x - Math.floor(x), u = f * f * (3 - 2 * f);
        return lerp(K[i], K[(i + 1) % n], u);
    }
    function frame(id, ph) {
        const P = PAT[MAP[id]] || PAT.stand;
        const pose = poseAt(P, ph);
        const k = skel(pose);
        const eq = P.eq.map(e => e[0] === 'cable' && e[3] === 'foot2' ? ['line', e[1], e[2], k.af[0], k.af[1], 1.4, C.cable] : e[0] === 'rope' ? ['rope', ph] : e);
        const floor = P.noFloor || MAP[id] === 'pullup' ? '' : ln([2, FLOOR], [118, FLOOR], 2, C.mach2);
        return floor + equip(eq, k, 'back') + body(k, P.hl) + equip(eq, k, 'front');
    }

    /* ---- execução: só anima o que está na tela; sem movimento se o aparelho pedir ---- */
    const live = new Set();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0, last = 0;
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { e.target._vis = e.isIntersecting; }), { rootMargin: '60px' }) : null;
    function tick(ts) {
        raf = 0;
        if (ts - last > 33) {
            last = ts;
            for (const el of live) {
                if (!el.isConnected) { live.delete(el); io && io.unobserve(el); continue; }
                if (io && !el._vis) continue;
                const P = PAT[MAP[el.dataset.ex]] || PAT.stand;
                el.innerHTML = frame(el.dataset.ex, ((ts + (el._off || 0)) % P.d) / P.d);
            }
        }
        if (live.size && !document.hidden) raf = requestAnimationFrame(tick);
    }
    function svg(id, cls) { return `<svg class="${cls || 'anim'}" viewBox="0 0 120 120" data-ex="${String(id).replace(/[^a-z0-9-]/gi, '')}" aria-hidden="true">${frame(id, .3)}</svg>`; }
    function start(root) {
        (root || document).querySelectorAll('svg[data-ex]').forEach(el => {
            if (live.has(el)) return;
            el._off = Math.random() * 1000; live.add(el); el._vis = !io;
            io && io.observe(el);
        });
        if (!reduce.matches && !raf && live.size) raf = requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && live.size && !raf && !reduce.matches) raf = requestAnimationFrame(tick); });
    window.LXFIT_ANIM = { svg, start, frame, has: id => !!MAP[id], MAP, PAT };
})();
