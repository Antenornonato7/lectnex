// Lectnex PRO · Edge Function "gemini": assistente do PRO com a API do Gemini (plano gratuito, chave em GEMINI_API_KEY).
// Só responde para quem o banco confirma como autorizado (lx_autorizado). Recebe só texto público (manchete) ou a pergunta digitada;
// nunca carteira, quantidades ou valores. No plano gratuito o Google pode usar o conteúdo para melhorar os produtos dele: por isso o PRO avisa.
// Proteções de cota: memória de respostas (pro_ia_cache), teto diário (LIMITE) e troca de modelo quando um esgota (429).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGENS = ['https://lectnex.com.br', 'https://www.lectnex.com.br', 'https://antenornonato7.github.io'];
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': o && ORIGENS.includes(o) ? o : ORIGENS[0], 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' });
const LIMITE = 300;   // chamadas novas ao Gemini por dia (as da memória não contam)
// preferência: o que tem mais cota grátis primeiro; a lista real vem da própria API (os nomes mudam com o tempo)
// Flash Lite primeiro (responde direto, 500/dia no grátis); Gemma só de reserva (tende a mostrar o raciocínio)
const PREFERE = [/^gemini-[\d.]+-flash-lite(-preview)?(-\d+)?$/, /^gemini-[\d.]+-flash(-preview)?(-\d+)?$/, /gemma-4-31b/, /gemma-4-26b/];
let MODELOS: string[] | null = null, MODELOS_EM = 0;

const SIS: Record<string, string> = {
    manchete: 'Você explica notícias de mercado para um trader brasileiro de mini índice (WIN), mini dólar (WDO) e juros (DI). Responda em português do Brasil, em no máximo 3 frases curtas: o que aconteceu e por que costuma mexer (ou não) no WIN, no WDO e no DI. Seja factual, sem exagero, sem recomendar compra ou venda e sem inventar números que não estejam no título. Se o título não tiver relação com mercado, diga isso em uma frase.',
    pregao: 'Você recebe os números de fechamento de um pregão da B3 (Ibovespa, que o mini índice WIN acompanha, e dólar à vista, que o mini dólar WDO acompanha) e as manchetes do dia com horário. Em português do Brasil, escreva 3 frases curtas: como o índice e o dólar se comportaram e quais manchetes provavelmente explicam o movimento, citando o horário quando ajudar. Use só os números e manchetes recebidos, sem inventar dados, e diga "provavelmente" quando a ligação não for certa. Não recomende compra ou venda.',
    pergunta: 'Você é o assistente educacional do Lectnex, para um trader e investidor brasileiro. Responda em português do Brasil, de forma didática e direta, em até 180 palavras, com exemplo numérico simples quando ajudar. Regras de 2026 no Brasil quando o assunto for imposto (day trade 20% + IRRF 1%; swing trade de ações 15% com isenção de vendas até R$ 20 mil/mês; FII 20%). Não recomende comprar ou vender ativos específicos; diga quando a resposta depende de regra que pode ter mudado e sugira conferir na fonte oficial.',
};

async function listaModelos(key: string): Promise<string[]> {
    if (MODELOS && Date.now() - MODELOS_EM < 6 * 3600_000) return MODELOS;
    try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
        const j = r.ok ? await r.json() : {};
        const nomes: string[] = (j.models ?? []).filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m: { name: string }) => m.name.replace(/^models\//, ''));
        const ord: string[] = []; PREFERE.forEach(re => nomes.filter(n => re.test(n) && !ord.includes(n)).sort().reverse().forEach(n => ord.push(n)));
        MODELOS = ord.slice(0, 6); MODELOS_EM = Date.now();
    } catch (_) { MODELOS = []; }
    return MODELOS ?? [];
}

type Msg = { r: string; t: string };
async function gerar(key: string, modelo: string, sistema: string, texto: string, hist: Msg[] = []) {
    const gemma = /gemma/.test(modelo);   // Gemma não aceita instrução de sistema separada: vai junto da primeira mensagem
    const msgs = [...hist, { r: 'u', t: texto }].map(m => ({ role: m.r === 'm' ? 'model' : 'user', parts: [{ text: m.t }] }));
    if (gemma) msgs[0].parts[0].text = sistema + '\nResponda somente com o texto final em português, sem mostrar raciocínio, rascunho ou lista de requisitos.\n\n' + msgs[0].parts[0].text;
    const generationConfig = { maxOutputTokens: 1024, temperature: 0.3 };
    const body = gemma ? { contents: msgs, generationConfig } : { systemInstruction: { parts: [{ text: sistema }] }, contents: msgs, generationConfig };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, { method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) return { status: r.status, texto: null };
    const j = await r.json(); const cand = j.candidates?.[0];
    if (cand?.finishReason === 'MAX_TOKENS') return { status: 502, texto: null };   // cortada no meio: tenta o próximo modelo
    const t = (cand?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? '').join('').trim();
    if (/^\s*\*\s*(Inputs?|Input|Output Format|Constraints|Task|Role)\s*:/im.test(t) || /\bSentence \d:/.test(t)) return { status: 502, texto: null };   // veio o raciocínio em vez da resposta
    return { status: t ? 200 : 502, texto: t || null };
}

const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map(b => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req) => {
    const h = cors(req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json' } });
    const u = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: ok, error } = await u.rpc('lx_autorizado');
    if (error || ok !== true) return json({ erro: 'não autorizado' }, 403);
    const key = Deno.env.get('GEMINI_API_KEY');
    if (!key) return json({ erro: 'chave', mensagem: 'A chave do Gemini ainda não foi salva no Supabase (GEMINI_API_KEY).' }, 503);
    let corpo: { tarefa?: string; texto?: string; status?: boolean; historico?: Msg[]; data?: string } = {};
    try { corpo = await req.json(); } catch (_) { /* vazio */ }
    const sv = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    if (corpo.status) { const { data } = await sv.from('pro_ia_uso').select('n, cache').eq('dia', hoje).maybeSingle(); return json({ usados: data?.n ?? 0, memoria: data?.cache ?? 0, limite: LIMITE, modelos: await listaModelos(key) }); }
    const tarefa = corpo.tarefa === 'manchete' ? 'manchete' : corpo.tarefa === 'pregao' ? 'pregao' : 'pergunta';
    const texto = String(corpo.texto ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, tarefa === 'pregao' ? 2000 : 600);
    const diaPregao = /^\d{4}-\d{2}-\d{2}$/.test(String(corpo.data ?? '')) ? String(corpo.data) : '';
    if (tarefa === 'pregao' && !diaPregao) return json({ erro: 'vazio' }, 400);
    if (texto.length < 3) return json({ erro: 'vazio' }, 400);
    // conversa: as últimas mensagens vão junto (só texto, cortado); com histórico a resposta não vai para a memória
    const hist: Msg[] = (Array.isArray(corpo.historico) ? corpo.historico : []).filter(m => m && typeof m.t === 'string' && (m.r === 'u' || m.r === 'm')).slice(-8).map(m => ({ r: m.r, t: m.t.slice(0, 1200) }));
    while (hist.length && hist[0].r !== 'u') hist.shift();
    const chave = tarefa === 'pregao' ? 'pregao|' + diaPregao : await sha(tarefa + '|' + texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w ]/g, ''));
    const { data: c } = hist.length ? { data: null } : await sv.from('pro_ia_cache').select('resposta, modelo').eq('chave', chave).maybeSingle();
    if (c) { const { data: n } = await sv.rpc('pro_ia_conta', { p_cache: true }); return json({ resposta: c.resposta, modelo: c.modelo, memoria: true, usados: n ?? null, limite: LIMITE }); }
    const { data: uso } = await sv.from('pro_ia_uso').select('n').eq('dia', hoje).maybeSingle();
    if ((uso?.n ?? 0) >= LIMITE) return json({ erro: 'limite', mensagem: `O assistente usou as ${LIMITE} respostas novas de hoje. Volta amanhã (as respostas já guardadas continuam valendo).` }, 429);
    const modelos = await listaModelos(key);
    if (!modelos.length) return json({ erro: 'modelos', mensagem: 'Não consegui listar os modelos do Gemini com esta chave.' }, 502);
    for (const m of modelos) {
        const r = await gerar(key, m, SIS[tarefa], texto, hist);
        if (r.status === 200 && r.texto) {
            const { data: n } = await sv.rpc('pro_ia_conta', { p_cache: false });
            if (!hist.length) await sv.from('pro_ia_cache').upsert({ chave, tarefa, pergunta: texto, resposta: r.texto, modelo: m });
            return json({ resposta: r.texto, modelo: m, memoria: false, usados: n ?? null, limite: LIMITE });
        }
        if (![429, 404, 400, 503, 502].includes(r.status)) break;   // erro de verdade: para; cota esgotada ou modelo indisponível: tenta o próximo
    }
    return json({ erro: 'gemini', mensagem: 'O Gemini não respondeu agora (cota do minuto ou instabilidade). Tente de novo em instantes.' }, 502);
});
