// Servidor de teste do PRO com a rede controlada: o site, o banco (simulado, dados de demonstração) e as funções saem daqui,
// então o service worker também sente o sinal fraco (a simulação do navegador não alcança as buscas dele).
// Sem cache HTTP (max-age=0): é como abrir o app mais de 10 min depois, o prazo do GitHub Pages.
// Modos: bom | fraco (demora por resposta + poucos kbps, divididos entre tudo o que baixa) | pendurado (aceita e nunca responde) | sem (derruba).
const http = require('http'), fs = require('fs'), path = require('path');
const M = require('./mock.cjs');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const zlib = require('zlib');
async function subir({ raiz, porta, agoraMs = Date.now(), prefs = {} }) {
    const S = { modo: 'bom', demora: 1500, kbps: 150, pedidos: [], html: null, papel: 'dono', acesso: true, precos: null, token: null, falhas: null };
    // reaproveita as respostas do mock.cjs (feito para o Playwright) como banco de verdade na rede
    const rotas = []; let sessao = null;
    await M.instalar({ addInitScript: async (f, s) => { sessao = JSON.parse(s); } }, { route: async (p, f) => rotas.push([p, f]) }, { agoraMs, prefs });
    const banco = rotas.find(([p]) => p === 'https://teste.supabase.co/**')[1];
    const pausa = ms => new Promise(r => setTimeout(r, ms));
    let livreEm = 0;   // fila única da banda: quem chega depois espera
    async function enviar(res, status, tipo, corpo, gz) {
        if (S.modo === 'fraco') {
            await pausa(S.demora);
            const t = corpo.length * 8 / S.kbps, ini = Math.max(Date.now(), livreEm); livreEm = ini + t; await pausa(livreEm - Date.now());
        } else await pausa(30);
        if (res.destroyed) return;
        res.writeHead(status, Object.assign({ 'content-type': tipo, 'cache-control': 'max-age=0' }, gz ? { 'content-encoding': 'gzip' } : {})); res.end(corpo);
    }
    const srv = http.createServer(async (req, res) => {
        const url = new URL(req.url, 'http://x'); let corpo = ''; for await (const c of req) corpo += c;
        S.pedidos.push({ t: Date.now(), m: req.method, u: req.url, corpo, h: req.headers });
        if (S.modo === 'sem') return req.socket.destroy();
        if (S.modo === 'pendurado') return;                      // fica sem resposta até o navegador desistir
        if (S.falhas && S.falhas.test(req.url)) return req.socket.destroy();
        if (url.pathname.startsWith('/sb/')) {
            const j = o => enviar(res, 200, 'application/json', Buffer.from(JSON.stringify(o)));
            if (url.pathname.includes('/auth/v1/token')) return S.token ? j(S.token) : enviar(res, 400, 'application/json', Buffer.from('{"code":"refresh_token_not_found","error_code":"refresh_token_not_found","msg":"Invalid Refresh Token"}'));
            if (url.pathname.includes('/rpc/lx_papel')) return j(S.papel);
            if (url.pathname.includes('/rpc/lx_registrar_acesso')) return j(S.acesso);
            if (S.precos && url.pathname.includes('/functions/v1/cotacoes')) { const b = JSON.parse(corpo || '{}'); if (!b.intraday && !b.historico) return j({ cotacoes: Object.fromEntries((b.simbolos || []).map(s => [s, { preco: S.precos, var: 0.5, quando: Date.now() }])) }); }
            return banco({ request: () => ({ url: () => 'https://teste.supabase.co' + req.url.slice(3), method: () => req.method, postData: () => corpo }), abort: () => req.socket.destroy(),
                fulfill: o => enviar(res, o.status || 200, o.contentType || 'application/json', Buffer.from(o.body || '')) });
        }
        if (url.pathname === '/pro/config.js') return enviar(res, 200, TIPOS['.js'], Buffer.from(`window.LX_PRO_CONFIG={supabaseUrl:location.origin+'/sb',supabaseKey:'chave-publica-de-teste'};`));
        let f = path.join(raiz, decodeURIComponent(url.pathname)); if (f.endsWith('/')) f += 'index.html';
        if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return enviar(res, 404, 'text/plain', Buffer.from('404'));
        let b = fs.readFileSync(f); const ext = path.extname(f);
        if (S.html && url.pathname === '/pro/') b = Buffer.from(S.html(b.toString()));
        const gz = /html|javascript|css|json|svg/.test(TIPOS[ext] || ''); if (gz) b = zlib.gzipSync(b);   // como o GitHub Pages
        return enviar(res, 200, TIPOS[ext] || 'application/octet-stream', b, gz);
    });
    srv.keepAliveTimeout = 1; await new Promise(r => srv.listen(porta, r));
    return { S, sessao, base: 'http://localhost:' + porta, parar: () => { srv.closeAllConnections(); return new Promise(r => srv.close(r)); } };
}
// sem saída para a internet: só localhost (no Chromium, interceptar com route() desliga o service worker)
const opcoes = motor => motor === 'chromium' ? { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] } : {};
module.exports = { subir, opcoes };
