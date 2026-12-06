// Teste de gravação das preferências do PRO: cria uma meta, confere que ela foi ENVIADA ao Supabase (simulado na rede),
// recarrega a página e confere que a meta continua lá. Pega o tipo de defeito em que tudo parece salvo na tela mas nada chega ao banco.
// Uso: node tests/pro/gravacao.cjs http://localhost:8766
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8766';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600, EMAIL = 'dono@teste.com';
const USER = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: EMAIL, factors: [], app_metadata: { provider: 'google' }, user_metadata: {} };
const SESSAO = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, email: EMAIL, role: 'authenticated', aal: 'aal1', amr: [{ method: 'oauth', timestamp: exp - 3600 }], exp })}.YXNzaW5hdHVyYS1kZS10ZXN0ZQ`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: USER };
(async () => {
    const br = await chromium.launch(), falhas = [], ok = m => console.log('ok  ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); };
    let guardado = null, envios = 0;   // o "banco": o que o PRO gravou em pro_config
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(s => { localStorage.setItem('lx-pro-auth', s); }, JSON.stringify(SESSAO));
    const p = await ctx.newPage(); p.on('pageerror', e => erro('pageerror: ' + e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com|brapi\.dev|bcb\.gov\.br/, r => r.abort());
    await p.route('**/pro/config.js*', r => r.fulfill({ contentType: 'application/javascript', body: "window.LX_PRO_CONFIG={supabaseUrl:'https://teste.supabase.co',supabaseKey:'chave-publica-de-teste'};" }));
    await p.route('https://teste.supabase.co/**', async r => {
        const u = r.request().url(), m = r.request().method(), cors = { 'access-control-allow-origin': '*' };
        if (u.includes('/rpc/lx_registrar_acesso') || u.includes('/rpc/lx_autorizado')) return r.fulfill({ contentType: 'application/json', body: 'true' });
        if (u.includes('/auth/v1/user')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(USER) });
        if (u.includes('/rest/v1/pro_config')) {
            if (m === 'GET') return guardado ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ prefs: guardado }) }) : r.fulfill({ status: 406, contentType: 'application/json', body: '{"code":"PGRST116"}' });
            if (m === 'POST' || m === 'PATCH') { envios++; const d = JSON.parse(r.request().postData() || '{}'), row = Array.isArray(d) ? d[0] : d; guardado = row.prefs; return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
        }
        if (u.includes('/rest/v1/pro_carteiras')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'c1', nome: 'Toro', instituicao: 'Toro', moeda: 'BRL' }]) });
        if (u.includes('/rest/v1/pro_ativos')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'a1', codigo: 'PETR4', classe: 'acao', moeda: 'BRL' }]) });
        if (u.includes('/rest/v1/pro_movimentacoes')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'm1', carteira_id: 'c1', ativo_id: 'a1', data: '2026-11-03', tipo: 'compra', quantidade: 100, preco: 30, taxas: 0, valor: null }]) });
        if (u.includes('/functions/v1/')) return r.fulfill({ contentType: 'application/json', headers: cors, body: '{}' });
        if (u.includes('/rest/v1/')) return r.fulfill({ contentType: 'application/json', body: '[]' });
        return r.fulfill({ contentType: 'application/json', body: '{}' });
    });
    await p.goto(BASE + '/pro/#/metas'); await p.waitForTimeout(2500);
    if (!(await p.isVisible('#mt-criar'))) { erro('a página de Metas não abriu'); }
    else {
        await p.fill('#mt-alvo', '123456'); await p.click('#mt-criar'); await p.waitForTimeout(1600);
        envios > 0 ? ok('a meta foi enviada ao banco') : erro('a meta NÃO foi enviada ao banco (preferências não gravam)');
        (await p.evaluate(() => { const e = document.getElementById('prefs-aviso'); return !!e && !e.hidden && e.textContent.includes('Salvo'); })) ? ok('aparece "✓ Salvo" depois que o banco confirma') : erro('não apareceu "✓ Salvo"');
        const metas = (guardado && guardado.metas) || [];
        metas.some(x => Number(x.alvo) === 123456) ? ok('o banco recebeu a meta com o valor certo') : erro('o banco não recebeu a meta: ' + JSON.stringify(guardado));
        await p.reload(); await p.waitForTimeout(2500);
        (await p.textContent('#main')).includes('123.456') ? ok('depois de recarregar, a meta continua na tela') : erro('depois de recarregar, a meta sumiu');
        // trocar de aba logo depois de mudar algo também tem que gravar (sem esperar o atraso)
        const antes = envios; await p.click('[data-mt-del]').catch(() => { }); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
        await p.waitForTimeout(400); envios > antes ? ok('ao esconder a página, grava na hora') : erro('ao esconder a página, não gravou');
    }
    await br.close();
    console.log(falhas.length ? `${falhas.length} FALHA(S) NA GRAVAÇÃO` : 'GRAVAÇÃO DAS PREFERÊNCIAS OK');
    process.exit(falhas.length ? 1 : 0);
})();
