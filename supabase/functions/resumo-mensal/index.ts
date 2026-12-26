// Lectnex PRO · Edge Function "resumo-mensal": no dia 1º, avisa no celular que o mês fechou, com aportes, proventos e vencimentos do mês seguinte.
// Quem chama: o agendamento do próprio banco (pg_cron + pg_net, migração 0013), com um segredo guardado no Vault; a função confere o hash.
// Patrimônio, rentabilidade e IR são calculados no PRO ao abrir (com cotações); o aviso só traz números que dependem das movimentações.
// "Verify JWT" desligado: a autenticação é o cabeçalho x-lx-cron (comparado por hash SHA-256 com public.pro_cron_segredo).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
// o mesmo cálculo do PRO (pro/calc.js, versão fixada): apuração única de IR (swing trade, day trade e DARF do mês)
import 'https://raw.githubusercontent.com/Antenornonato7/lectnex/f515777f7f142cd4c8989f2455f870f7aea3b1dc/pro/calc.js';
// deno-lint-ignore no-explicit-any
const LXCalc = (globalThis as any).LXCalc as {
    opcIR: (prefs: Record<string, unknown>) => { dtNoLimite?: boolean };
    apuracaoIR: (m: unknown[], a: { id: string; classe: string }[], t: { data: string; liq: number; conta: string }[], opc?: { dtNoLimite?: boolean }) => { darf: { mes: string; sw: number; dt: number; acumAnterior: number; darf: number; vencimento: string }[] };
};

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function sha256(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

type Mov = { user_id: string; ativo_id: string; data: string; tipo: string; quantidade: number | null; preco: number | null; valor: number | null };
type Ativo = { id: string; user_id: string; codigo: string; moeda: string; rf_vencimento: string | null };

// mês que acabou, no horário de Brasília
export function mesFechado(agora: Date) {
    const b = new Date(agora.getTime() - 3 * 3600e3), y = b.getUTCFullYear(), m = b.getUTCMonth() + 1;
    const mes = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`, prox = `${y}-${String(m).padStart(2, '0')}`;
    return { mes, prox };
}
export function montarTexto(mes: string, prox: string, movs: Mov[], ativos: Ativo[]) {
    const brlIds = new Set(ativos.filter((a) => a.moeda !== 'USD').map((a) => a.id));
    const doMes = movs.filter((m) => m.data.startsWith(mes) && brlIds.has(m.ativo_id));
    const v = (m: Mov) => Number(m.quantidade || 0) * Number(m.preco || 0);
    const aporte = doMes.filter((m) => ['compra', 'saldo_inicial'].includes(m.tipo)).reduce((x, m) => x + v(m), 0) - doMes.filter((m) => m.tipo === 'venda').reduce((x, m) => x + v(m), 0);
    const prov = doMes.filter((m) => ['dividendo', 'jcp', 'rendimento'].includes(m.tipo)).reduce((x, m) => x + Number(m.valor || 0), 0);
    const comMov = new Set(movs.map((m) => m.ativo_id));
    const venc = ativos.filter((a) => (a.rf_vencimento || '').startsWith(prox) && comMov.has(a.id));
    const nm = (k: string) => MES[+k.slice(5) - 1];
    const titulo = `Lectnex PRO · ${nm(mes)[0].toUpperCase() + nm(mes).slice(1)} fechado`;
    const partes = [`aportes ${brl(aporte)}`, `proventos ${brl(prov)}`, venc.length ? `${venc.length} vencimento${venc.length > 1 ? 's' : ''} em ${nm(prox)}` : `nenhum vencimento em ${nm(prox)}`];
    return { titulo, corpo: `${partes.join(' · ')}. Toque para ver patrimônio, rentabilidade contra o CDI e o IR do mês.`, aporte, prov, venc: venc.length };
}

// feriados nacionais da B3 (fixos) e os móveis de 2026–2027; fim de semana também não tem pregão
const FERIADOS = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-24', '12-25', '12-31',
    '2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04', '2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27']);
export function diaDePregao(agora: Date) {
    const b = new Date(agora.getTime() - 3 * 3600e3), d = b.toISOString().slice(0, 10), w = b.getUTCDay();
    return w > 0 && w < 6 && !FERIADOS.has(d.slice(5)) && !FERIADOS.has(d);
}
// Quarta-feira de Cinzas (dia seguinte à terça de Carnaval): a B3 só abre às 13h, então às 10h o indicador ainda não mandou nada
export function abreMaisTarde(agora: Date) {
    const b = new Date(agora.getTime() - 3 * 3600e3), ontem = new Date(b.getTime() - 864e5).toISOString().slice(0, 10);
    return b.getUTCDay() === 3 && b.getUTCHours() < 14 && b.getUTCMonth() < 3 && FERIADOS.has(ontem);
}
async function push(app: string, key: string, uid: string, idemTxt: string, titulo: string, corpo: string, url: string) {
    const h = await sha256(idemTxt), idem = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
    const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + key },
        body: JSON.stringify({ app_id: app, target_channel: 'push', include_aliases: { external_id: [uid] }, idempotency_key: idem, headings: { en: titulo, pt: titulo }, contents: { en: corpo, pt: corpo }, url, ttl: 21600 }) });
    return r.ok ? 'enviado' : `OneSignal recusou (${r.status})`;
}
// dias úteis bancários entre hoje e uma data (exclusive hoje, inclusive a data); mesmo calendário do vencimento em pro/calc.js
const FERIADOS_BANCO = new Set(['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25', '2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04', '2027-02-08', '2027-02-09', '2027-03-26', '2027-05-27']);
export function diasUteisAte(agora: Date, ate: string) {
    let n = 0; const b = new Date(agora.getTime() - 3 * 3600e3); b.setUTCHours(12, 0, 0, 0);
    for (let d = new Date(b.getTime() + 864e5); d.toISOString().slice(0, 10) <= ate; d = new Date(d.getTime() + 864e5)) {
        const k = d.toISOString().slice(0, 10), w = d.getUTCDay(); if (w > 0 && w < 6 && !FERIADOS_BANCO.has(k.slice(5)) && !FERIADOS_BANCO.has(k)) n++;
    }
    return n;
}
// Lê a tabela inteira em páginas de 1.000 linhas (o banco corta cada resposta nesse tamanho): histórico pela metade dá DARF errado sem erro nenhum.
// deno-lint-ignore no-explicit-any
export async function lerTudo(pagina: (de: number, ate: number) => PromiseLike<{ data: any[] | null; error: { message: string } | null }>, teto = 60000) {
    // deno-lint-ignore no-explicit-any
    const L: any[] = [];
    for (let de = 0; de < teto; de += 1000) {
        const { data, error } = await pagina(de, de + 999);
        if (error) throw new Error(error.message);
        L.push(...(data || []));
        if (!data || data.length < 1000) break;
    }
    return L;
}
type TradeBanco = { data: string; direcao: string; entrada: number; saida: number; multiplicador: number; contratos: number; custos: number; conta?: string | null; ir?: boolean | null };
// DARF único 6015 do mês, com as MESMAS regras da tela "IR do mês" do PRO:
//  · regra do limite de R$ 20 mil escolhida em Configurações (prefs.irDtLimite: 'sim' | 'nao' | sem escolha);
//  · operação de conta marcada "sem IR" (mesa proprietária, simulador) fica fora;
//  · operação antiga sem conta gravada pertence à conta padrão (a primeira da lista), para o IRRF de 1% por corretora.
export function darfDoMes(mes: string, movs: unknown[], ativos: { id: string; classe: string }[], tr: TradeBanco[], prefs: Record<string, unknown>) {
    const contas = Array.isArray(prefs.contas) && prefs.contas.length ? prefs.contas as { nome: string }[] : [{ nome: 'Santander' }];
    const liq = (t: TradeBanco) => (Number(t.saida) - Number(t.entrada)) * (t.direcao === 'venda' ? -1 : 1) * Number(t.multiplicador) * Number(t.contratos) - (Number(t.custos) || 0);
    const trades = tr.filter((t) => t.ir !== false).map((t) => ({ data: t.data, liq: liq(t), conta: t.conta || contas[0].nome }));
    const df = LXCalc.apuracaoIR(movs, ativos, trades, LXCalc.opcIR(prefs)).darf.find((m) => m.mes === mes);
    return { swing: df && df.darf ? Math.round((df.sw + df.acumAnterior) * 100) / 100 : 0, dayTrade: df && df.darf ? df.dt : 0, total: df ? df.darf : 0, vencimento: df ? df.vencimento : '' };
}
// lembrete do DARF 6015 (swing + day trade do mês anterior): 5 dias úteis antes do vencimento e no dia do vencimento
// deno-lint-ignore no-explicit-any
async function lembreteDarf(sb: any, app: string, key: string) {
    const agora = new Date(), { mes } = mesFechado(agora), hoje = new Date(agora.getTime() - 3 * 3600e3).toISOString().slice(0, 10), out: string[] = [];
    const { data: donos } = await sb.from('pro_ativos').select('user_id');
    const { data: dDt } = await sb.from('pro_trades').select('user_id');
    for (const uid of [...new Set([...(donos || []), ...(dDt || [])].map((d: { user_id: string }) => d.user_id))]) {
        const { data: cfg } = await sb.from('pro_config').select('prefs').eq('user_id', uid).maybeSingle();
        const prefs = ((cfg && cfg.prefs) || {}) as Record<string, unknown>;
        if (prefs.darfPush === false) { out.push('desligado'); continue; }
        // carteira_id entra na leitura: day trade e IRRF são por corretora (sem ele, compra numa corretora e venda em outra viravam day trade)
        const [movs, { data: ats }, tr] = await Promise.all([
            lerTudo((de, ate) => sb.from('pro_movimentacoes').select('id, carteira_id, ativo_id, data, tipo, quantidade, preco, valor, taxas, fator').eq('user_id', uid).order('data').order('id').range(de, ate)),
            sb.from('pro_ativos').select('id, classe').eq('user_id', uid),
            lerTudo((de, ate) => sb.from('pro_trades').select('id, data, direcao, entrada, saida, multiplicador, contratos, custos, conta, ir').eq('user_id', uid).order('data').order('id').range(de, ate))]);
        const { swing: vSw, dayTrade: vDt, total, vencimento } = darfDoMes(mes, movs, (ats || []) as { id: string; classe: string }[], tr as TradeBanco[], prefs);
        if (!total) { out.push('sem DARF'); continue; }
        const venc = vencimento, faltam = diasUteisAte(agora, venc);
        if (!(faltam === 5 || venc === hoje)) { out.push(`faltam ${faltam} dias úteis`); continue; }
        const nm = MES[+mes.slice(5) - 1], quando = venc === hoje ? 'vence HOJE' : `vence em ${venc.split('-').reverse().join('/')}`;
        const partes = [vSw ? `swing trade ${brl(vSw)}` : '', vDt ? `day trade ${brl(vDt)}` : ''].filter(Boolean).join(' + ');
        out.push(await push(app, key, uid, `darf:${uid}:${mes}:${venc === hoje ? 'dia' : '5d'}`, `Lectnex PRO · DARF de ${nm} ${quando}`, `${brl(total)} (${partes}), código 6015. Estimativa pelos seus lançamentos: confira com as notas antes de pagar.`, 'https://lectnex.com.br/pro/#/ir'));
    }
    return Response.json({ darf: out });
}

// "indicador mudo": dia de pregão, token ativo e nada do TradingView (estado do painel ou sinal) na última 1 h
// deno-lint-ignore no-explicit-any
async function vigiaIndicador(sb: any, app: string, key: string) {
    if (!diaDePregao(new Date())) return Response.json({ vigia: 'sem pregão hoje' });
    if (abreMaisTarde(new Date())) return Response.json({ vigia: 'Quarta-feira de Cinzas: a B3 abre às 13h' });
    const { data: toks } = await sb.from('pro_webhook_tokens').select('user_id, ativo, ultimo_uso').eq('ativo', true);
    const desde = new Date(Date.now() - 3600e3).toISOString(), out: string[] = [];
    for (const uid of [...new Set((toks || []).map((t: { user_id: string }) => t.user_id))]) {
        const { data: cfg } = await sb.from('pro_config').select('prefs').eq('user_id', uid).maybeSingle();
        if ((((cfg && cfg.prefs) || {}) as Record<string, unknown>).mudoPush === false) { out.push('desligado'); continue; }
        const [{ count: ne }, { count: ns }] = await Promise.all([
            sb.from('pro_lectnex_estados').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('recebido_em', desde),
            sb.from('pro_sinais').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('recebido_em', desde)]);
        if ((ne || 0) + (ns || 0) > 0) { out.push('ok'); continue; }
        const ult = (toks || []).filter((t: { user_id: string }) => t.user_id === uid).map((t: { ultimo_uso: string | null }) => t.ultimo_uso).filter(Boolean).sort().pop();
        const quando = ult ? `último contato em ${new Date(ult).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : 'nenhum dado recebido até hoje';
        const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
        out.push(await push(app, key, uid as string, `mudo:${uid}:${dia}`, 'Lectnex PRO · Indicador sem sinal', `Nenhum dado do LECTNEX chegou do TradingView desde as 9h (${quando}). Confira se o alerta com webhook está ativo.`, 'https://lectnex.com.br/pro/#/sinais'));
    }
    return Response.json({ vigia: out });
}

// lembrete da declaração anual do IR: dia 16/03 (temporada aberta) e 15/05 (reta final); o prazo exato sai todo ano em instrução da Receita
export function textoIrpf(agora: Date) {
    const b = new Date(agora.getTime() - 3 * 3600e3), y = b.getUTCFullYear(), ano = y - 1, final = b.getUTCMonth() + 1 === 5;
    const titulo = final ? `Lectnex PRO · Reta final do IR ${y}` : `Lectnex PRO · Declaração do IR ${y} aberta`;
    const corpo = ano >= 2027
        ? `Bens e Direitos em 31/12/${ano}, rendimentos e renda variável mês a mês já estão montados em Declaração anual. ${final ? 'O prazo costuma terminar no fim de maio: confira a data na Receita.' : 'Entregar cedo adianta a restituição.'}`
        : `O Lectnex monta a declaração a partir do ano de 2027. Para a de ${ano}, use os informes de rendimentos das corretoras. ${final ? 'O prazo costuma terminar no fim de maio: confira a data na Receita.' : ''}`.trim();
    return { titulo, corpo, url: 'https://lectnex.com.br/pro/#/ir-anual', chave: `${y}:${final ? 'final' : 'abertura'}` };
}
// deno-lint-ignore no-explicit-any
async function lembreteIrpf(sb: any, app: string, key: string) {
    const T = textoIrpf(new Date()), out: string[] = [];
    const { data: donos } = await sb.from('pro_ativos').select('user_id');
    for (const uid of [...new Set((donos || []).map((d: { user_id: string }) => d.user_id))]) {
        const { data: cfg } = await sb.from('pro_config').select('prefs').eq('user_id', uid).maybeSingle();
        if ((((cfg && cfg.prefs) || {}) as Record<string, unknown>).irpfPush === false) { out.push('desligado'); continue; }
        out.push(await push(app, key, uid as string, `irpf:${uid}:${T.chave}`, T.titulo, T.corpo, T.url));
    }
    return Response.json({ irpf: out });
}

// pessoa convidada (papel 'membro') entrou pela primeira vez: avisa só o(s) dono(s). Chamado pelo gatilho da migração 0024.
export function textoNovoMembro(email: string, quando: Date) {
    const hora = quando.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return { titulo: 'Lectnex PRO · Nova pessoa entrou', corpo: `${email} entrou no PRO pela primeira vez (${hora}, Brasília). Ela vê só a área dela; os acessos ficam em Segurança.`, url: 'https://lectnex.com.br/pro/#/seguranca' };
}
// deno-lint-ignore no-explicit-any
async function avisoNovoMembro(sb: any, app: string, key: string) {
    const { data: aut } = await sb.from('pro_autorizados').select('email, papel');
    const donos = (aut || []).filter((a: { papel: string }) => a.papel === 'dono').map((a: { email: string }) => a.email);
    const membros = (aut || []).filter((a: { papel: string }) => a.papel === 'membro').map((a: { email: string }) => a.email);
    if (!donos.length || !membros.length) return Response.json({ membro: 'ninguém para avisar' });
    const { data: acc } = await sb.from('pro_acessos').select('user_id, email, quando').eq('autorizado', true).in('email', [...donos, ...membros]).order('quando', { ascending: true });
    const uidDonos = [...new Set((acc || []).filter((a: { email: string }) => donos.includes(a.email)).map((a: { user_id: string }) => a.user_id))] as string[];
    // primeiro acesso de cada membro; só os que aconteceram nos últimos 15 minutos
    const primeiro = new Map<string, { email: string; quando: string }>();
    for (const a of (acc || []) as { user_id: string; email: string; quando: string }[]) if (membros.includes(a.email) && !primeiro.has(a.user_id)) primeiro.set(a.user_id, a);
    const recentes = [...primeiro.entries()].filter(([, a]) => Date.now() - new Date(a.quando).getTime() < 15 * 60e3), out: string[] = [];
    for (const [uidM, a] of recentes) {
        const t = textoNovoMembro(a.email, new Date(a.quando));
        for (const uidD of uidDonos) out.push(await push(app, key, uidD, `membro:${uidM}:${uidD}`, t.titulo, t.corpo, t.url));
    }
    return Response.json({ membro: out.length ? out : 'nenhum primeiro acesso recente' });
}

// ---------- aviso do treino (Lectnex Fit) ----------
// A pessoa liga em Fit › Ajustes › Aviso do treino (dias, horário e fuso ficam em fit_dados.dados.aviso). O banco chama este tipo
// a cada 15 minutos (migração 0026); o aviso sai na rodada que cai dentro dos 15 minutos depois do horário escolhido, uma vez por dia
// (idempotência do OneSignal), e não sai se já houve treino naquele dia.
type Aviso = { on?: boolean; dias?: number[]; hora?: string; tz?: string };
type PlanoFit = { next?: number; days?: { l?: string; name?: string; ex?: { s?: number; rest?: number }[] }[] };
export function agoraLocal(agora: Date, tz: string): { dia: string; w: number; min: number } {
    let p: Record<string, string>;
    try {
        p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
            .formatToParts(agora).map((x) => [x.type, x.value]));
    } catch (_) { return agoraLocal(agora, 'America/Sao_Paulo'); }
    return { dia: `${p.year}-${p.month}-${p.day}`, w: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}
export function avisoDevido(av: Aviso | null | undefined, agora: Date): string | null {
    if (!av || av.on !== true || !Array.isArray(av.dias) || !/^\d{2}:\d{2}$/.test(av.hora || '')) return null;
    const L = agoraLocal(agora, av.tz || 'America/Sao_Paulo'), [h, m] = (av.hora as string).split(':').map(Number), alvo = h * 60 + m;
    if (!av.dias.includes(L.w) || L.min < alvo || L.min >= alvo + 15) return null;
    return L.dia;
}
export function textoTreino(plan: PlanoFit | null | undefined, datas: number[], agora: Date, tz: string) {
    const dias = plan?.days || []; if (!dias.length) return null;
    const hoje = agoraLocal(agora, tz).dia;
    if (datas.some((d) => agoraLocal(new Date(d), tz).dia === hoje)) return null;   // já treinou hoje
    const titulo = 'Lectnex Fit · Hoje é dia de treino', url = 'https://lectnex.com.br/pro/fit/';
    const ult = datas.length ? Math.max(...datas) : 0, gap = ult ? Math.floor((agora.getTime() - ult) / 864e5) : 0;
    if (ult && gap >= 5) return { titulo, corpo: `Faz ${gap} dias sem treinar. Hoje é o treino de volta: corpo inteiro e mais leve. Toque para começar.`, url };
    const d = dias[(plan?.next || 0) % dias.length], ex = d.ex || [], series = ex.reduce((a, x) => a + (Number(x.s) || 0), 0);
    const min = Math.round(ex.reduce((a, x) => a + (Number(x.s) || 0) * (35 + (Number(x.rest) || 90)), 0) / 60 + ex.length * 1.5);
    return { titulo, corpo: `Treino ${d.l || ''} · ${d.name || ''}: ${ex.length} exercícios, ${series} séries, cerca de ${min} min. Toque para começar.`, url };
}
// deno-lint-ignore no-explicit-any
async function avisoTreino(sb: any, app: string, key: string) {
    const agora = new Date(), out: string[] = [];
    const { data: rows, error } = await sb.from('fit_dados').select('user_id, dados');
    if (error) return Response.json({ erro: 'leitura do Fit: ' + error.message }, { status: 500 });
    for (const r of (rows || []) as { user_id: string; dados: { aviso?: Aviso; plan?: PlanoFit } }[]) {
        const av = r.dados?.aviso, dia = avisoDevido(av, agora);
        if (!dia) continue;
        const { data: ses } = await sb.from('fit_sessoes').select('d:dados->date').eq('user_id', r.user_id).eq('apagado', false);
        const datas = ((ses || []) as { d: unknown }[]).map((x) => Number(x.d)).filter((x) => x > 0);
        const t = textoTreino(r.dados?.plan, datas, agora, (av as Aviso).tz || 'America/Sao_Paulo');
        if (!t) { out.push('já treinou hoje ou sem rotina'); continue; }
        out.push(await push(app, key, r.user_id, `treino:${r.user_id}:${dia}`, t.titulo, t.corpo, t.url));
    }
    return Response.json({ treino: out.length ? out : 'ninguém no horário' });
}

export async function tratar(req: Request): Promise<Response> {
    if (req.method !== 'POST') return new Response('método não permitido', { status: 405 });
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const seg = req.headers.get('x-lx-cron') || '';
    if (seg.length < 32) return new Response('não autorizado', { status: 401 });
    const { data: s } = await sb.from('pro_cron_segredo').select('hash').eq('id', 1).maybeSingle();
    if (!s || s.hash !== await sha256(seg)) return new Response('não autorizado', { status: 401 });
    const app = Deno.env.get('ONESIGNAL_APP_ID'), key = Deno.env.get('ONESIGNAL_API_KEY');
    if (!app || !key) return Response.json({ erro: 'segredos do OneSignal ausentes' }, { status: 500 });
    let corpo: { tipo?: string } = {}; try { corpo = await req.json(); } catch (_) { /* vazio */ }
    if (corpo.tipo === 'indicador') return vigiaIndicador(sb, app, key);
    if (corpo.tipo === 'darf') return lembreteDarf(sb, app, key);
    if (corpo.tipo === 'irpf') return lembreteIrpf(sb, app, key);
    if (corpo.tipo === 'novo_membro') return avisoNovoMembro(sb, app, key);
    if (corpo.tipo === 'treino') return avisoTreino(sb, app, key);
    const { mes, prox } = mesFechado(new Date()), out: Record<string, string> = {};
    // donos com ativos cadastrados (a preferência fica em pro_config; sem linha lá, o aviso vale como ligado)
    const { data: donos, error: e1 } = await sb.from('pro_ativos').select('user_id');
    if (e1) return Response.json({ erro: 'leitura dos ativos: ' + e1.message }, { status: 500 });
    for (const uid of [...new Set((donos || []).map((d) => d.user_id as string))]) {
        const c = { user_id: uid };
        const { data: cfg } = await sb.from('pro_config').select('prefs').eq('user_id', uid).maybeSingle();
        const prefs = ((cfg && cfg.prefs) || {}) as Record<string, unknown>;
        if (prefs.resumoPush === false) { out[c.user_id] = 'desligado'; continue; }
        const [{ data: movs }, { data: ativos }] = await Promise.all([
            sb.from('pro_movimentacoes').select('user_id, ativo_id, data, tipo, quantidade, preco, valor').eq('user_id', c.user_id),
            sb.from('pro_ativos').select('id, user_id, codigo, moeda, rf_vencimento').eq('user_id', c.user_id)]);
        if (!movs || !movs.length) { out[c.user_id] = 'sem movimentações'; continue; }
        const t = montarTexto(mes, prox, movs as Mov[], (ativos || []) as Ativo[]);
        const h = await sha256(`resumo:${c.user_id}:${mes}`), idem = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
        const r = await fetch('https://api.onesignal.com/notifications', { method: 'POST', signal: AbortSignal.timeout(6000), headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + key },
            body: JSON.stringify({ app_id: app, target_channel: 'push', include_aliases: { external_id: [c.user_id] }, idempotency_key: idem, headings: { en: t.titulo, pt: t.titulo }, contents: { en: t.corpo, pt: t.corpo }, url: 'https://lectnex.com.br/pro/#/visao', ttl: 86400 }) });
        out[c.user_id] = r.ok ? 'enviado' : `OneSignal recusou (${r.status})`;
    }
    return Response.json({ mes, resultado: Object.values(out) });
}
if (!(globalThis as Record<string, unknown>).__LX_TESTE__) Deno.serve(tratar);
