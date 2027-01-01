/* Lectnex Business · o endereço curto dos links que o cliente abre, com o cartão do WhatsApp de cada profissão.
   O código sorteado é o mesmo do banco, escrito em 22 letras e números (base 62). Sem _ nem -, que o WhatsApp pode ler como
   itálico ou cortar no fim. Ele vai sempre depois do #: não chega ao servidor do site. As páginas: scripts/cartoes_business.py */
(function () {
'use strict';
const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const curto = id => { let n = BigInt('0x' + id.replace(/-/g, '')), s = ''; for (let i = 0; i < 22; i++) { s = AZ[Number(n % 62n)] + s; n /= 62n; } return s; };
const longo = t => { let n = 0n; for (const c of t) n = n * 62n + BigInt(AZ.indexOf(c)); const h = n.toString(16).padStart(32, '0'); return h.length > 32 ? '' : h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'); };
// lê o endereço aberto: #22letras (novo) ou #c=uuid e #l=uuid (links mandados antes de 01/2027, que continuam valendo)
const lido = k => { const r = location.hash.slice(1), c = r.split('&')[0]; return /^[0-9A-Za-z]{22}$/.test(c) ? longo(c) : (new URLSearchParams(r).get(k) || '').toLowerCase(); };
// monta o endereço: pasta do site, profissão e código. O Business mora em pro/business/, e as pastas ficam na raiz do site
const endereco = (pasta, prof, id) => new URL('../../' + pasta + '/' + prof + '/#' + curto(id), location.origin + location.pathname).href;
window.LX_CODIGO = {curto, longo, lido, endereco};
})();
