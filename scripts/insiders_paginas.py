"""Páginas estáticas e indexáveis de insiders por empresa: insiders/<ticker>.html + insiders/index.html.

Lê data/insiders.json (coletor/insiders.py: compras e vendas à vista declaradas à CVM por diretores, conselheiros e
controladores, art. 11 da Resolução CVM 44, licença ODbL) e gera uma página por empresa com negociação relevante
nos últimos 6 meses. Atualiza o sitemap. Roda no workflow "Insiders da CVM" depois da coleta.
Imprime na última linha as páginas alteradas (para o IndexNow)."""
import datetime as dt, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from semana import BASE, MESES, e, foot, head
from acoes_paginas import nome as nome_curto, url as url_fundos

MIN_VOLUME = 100_000   # empresa com menos que isso negociado em 6 meses não vira página (conteúdo raso)
IMG = BASE + 'assets/brand/og-acoes.jpg'
PASTA = 'insiders'
MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']


def url(tk):
    return f'{PASTA}/{tk.lower()}.html'


def mes_ano(m):
    y, mm = m.split('-')
    return f'{MESES[int(mm) - 1]} de {y}'


def mes_c(m):
    y, mm = m.split('-')
    return f'{MES_CURTO[int(mm) - 1]}/{y[2:]}'


def reais(v):
    a = abs(v)
    for lim, um, varios in ((1e9, ' bilhão', ' bilhões'), (1e6, ' milhão', ' milhões'), (1e3, ' mil', ' mil')):
        if a >= lim:
            x = a / lim
            return 'R$ ' + f'{x:.1f}'.replace('.', ',') + (varios if x >= 1.95 else um)
    return 'R$ ' + f'{a:,.0f}'.replace(',', '.')


def saldo(v, html=True):
    if not v:
        return 'zero'
    t = ('+' if v > 0 else '−') + reais(v)
    return f'<span class="{"text-emerald-600 dark:text-emerald-400" if v > 0 else "text-rose-600 dark:text-rose-400"} font-semibold">{t}</span>' if html else t


def nome(info):
    return nome_curto(info['tickers'][0]) or info['empresa'].title().replace(' S.A.', '').replace(' S.A', '').replace(' Sa', '').strip()


def cabeca(titulo, desc, canon, ld):
    return (head(titulo, desc, canon, ld, IMG).replace('data-page="semana"', 'data-page="acoes"')
            .replace('scripts/semana.py', 'scripts/insiders_paginas.py').replace('content="article"', 'content="website"'))


def pagina(tk, info, d, ordem, fundos):
    nm, meses = nome(info), info['meses']
    canon = BASE + url(tk)
    comp, vend = sum(m['compras'] for m in meses), sum(m['vendas'] for m in meses)
    adm, ctrl, tot = sum(m['adm'] for m in meses), sum(m['ctrl'] for m in meses), comp - vend
    p0, p1 = mes_ano(d['meses'][-1]), mes_ano(d['mes'])
    lado = 'compraram mais do que venderam' if tot > 0 else 'venderam mais do que compraram' if tot < 0 else 'compraram e venderam o mesmo valor'
    titulo = f'Insiders de {nm} ({tk}): diretores e controladores compraram ou venderam?'
    desc = (f'Entre {p0} e {p1}, diretores, conselheiros e controladores da {nm} {lado}: saldo de {saldo(tot, False)} '
            f'(compras de {reais(comp)}, vendas de {reais(vend)}). Dados declarados à CVM, mês a mês.')
    ult = next((m for m in meses if m['mes'] == d['mes']), None)
    resumo = [f'Entre <strong>{p0}</strong> e <strong>{p1}</strong>, quem está dentro da {e(nm)} <strong>{lado}</strong> as ações da própria empresa: '
              f'saldo de <strong>{saldo(tot)}</strong>, com compras de {reais(comp)} e vendas de {reais(vend)}.']
    partes = []
    if adm:
        partes.append(f'diretoria e conselhos: {saldo(adm)}')
    if ctrl:
        partes.append(f'controladores: {saldo(ctrl)}')
    if partes:
        resumo.append('Por grupo, ' + ' · '.join(partes) + '.')
    resumo.append(f'Em {p1}, mês mais recente com prazo de entrega encerrado, o saldo foi de <strong>{saldo(ult["compras"] - ult["vendas"])}</strong>.' if ult
                  else f'Em {p1}, mês mais recente com prazo de entrega encerrado, não houve compra nem venda à vista declarada.')
    cards = [('Saldo em 6 meses', saldo(tot), 'compras − vendas'), ('Compras', reais(comp), 'à vista'),
             ('Vendas', reais(vend), 'à vista'), ('Meses com negócio', str(len(meses)), f'de {len(d["meses"])}')]
    cards_html = ''.join(f'<div class="p-3 bg-slate-50 dark:bg-lect-bgDark border border-slate-200 dark:border-lect-borderDark"><span class="term-label block">{a}</span><strong class="block mt-0.5 font-mono">{b}</strong><span class="text-[10px] text-slate-500">{c}</span></div>' for a, b, c in cards)
    linhas = ''.join(f'''<tr><td class="py-2 px-3 font-mono font-bold whitespace-nowrap">{mes_c(m["mes"])}</td>
                <td class="py-2 px-3 text-right font-mono whitespace-nowrap">{reais(m["compras"]) if m["compras"] else "—"}</td>
                <td class="py-2 px-3 text-right font-mono whitespace-nowrap">{reais(m["vendas"]) if m["vendas"] else "—"}</td>
                <td class="py-2 px-3 text-right font-mono whitespace-nowrap">{saldo(m["compras"] - m["vendas"])}</td>
                <td class="py-2 px-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{saldo(m["adm"]) if m["adm"] else "—"}</td>
                <td class="py-2 px-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{saldo(m["ctrl"]) if m["ctrl"] else "—"}</td>
                <td class="py-2 px-3 text-right">{f'<a href="{e(m["doc"])}" target="_blank" rel="noopener nofollow" class="text-lect-teal hover:underline font-mono">abrir ↗</a>' if m.get("doc") else ""}</td></tr>''' for m in meses)
    tabela = f'''<section class="term-panel overflow-hidden"><h2 class="px-5 py-3 border-b border-slate-200 dark:border-lect-borderDark font-display font-bold">Mês a mês: compras e vendas declaradas</h2>
            <div class="overflow-x-auto"><table class="w-full text-left text-xs tabular-nums"><thead class="quote-head uppercase font-mono"><tr><th class="py-2 px-3">Mês</th><th class="py-2 px-3 text-right">Compras</th><th class="py-2 px-3 text-right">Vendas</th><th class="py-2 px-3 text-right">Saldo</th><th class="py-2 px-3 text-right hidden sm:table-cell">Diretoria/conselho</th><th class="py-2 px-3 text-right hidden sm:table-cell">Controlador</th><th class="py-2 px-3 text-right">Documento</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-lect-borderDark">{linhas}</tbody></table></div>
            <p class="px-5 py-2 text-[11px] text-slate-500 border-t border-slate-200 dark:border-lect-borderDark">Meses sem linha: nenhuma compra ou venda à vista declarada.</p></section>'''
    i = ordem.index(tk)
    viz = [t for t in ordem[max(0, i - 5):i + 6] if t != tk]
    rel = ''.join(f'<a href="{url(t)}" class="px-2.5 py-1 border border-slate-300 dark:border-lect-borderDark hover:border-lect-teal font-mono text-xs">{t}</a>' for t in viz)
    outras = ', '.join(info['tickers'])
    fundos_lnk = f'<a href="{url_fundos(tk)}" class="px-3.5 py-2 border border-slate-300 dark:border-lect-borderDark hover:border-lect-teal">Quais fundos têm {tk}</a>' if tk in fundos else ''
    ld = [{'@type': 'WebPage', 'name': titulo, 'description': desc, 'url': canon, 'inLanguage': 'pt-BR',
           'publisher': {'@id': BASE + '#org'}, 'primaryImageOfPage': IMG},
          {'@type': 'BreadcrumbList', 'itemListElement': [
              {'@type': 'ListItem', 'position': 1, 'name': 'Ações B3', 'item': BASE + 'acoes.html'},
              {'@type': 'ListItem', 'position': 2, 'name': 'Insiders', 'item': BASE + PASTA + '/'},
              {'@type': 'ListItem', 'position': 3, 'name': tk, 'item': canon}]}]
    return cabeca(f'Insiders {tk}: {nm} | Lectnex', desc, canon, ld) + f'''
        <section class="border-b border-slate-300 dark:border-lect-borderDark grid-bg"><div class="max-w-4xl mx-auto px-4 sm:px-6 py-10">
            <nav class="font-mono text-[11px] text-slate-500"><a href="acoes.html" class="hover:text-lect-teal">Ações B3</a> / <a href="{PASTA}/" class="hover:text-lect-teal">Insiders</a> / {tk}</nav>
            <span class="term-label text-lect-orange font-bold block mt-3">DIRETORES E CONTROLADORES · CVM · ATÉ {e(p1).upper()}</span>
            <h1 class="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">{e(titulo)}</h1>
            <p class="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{" ".join(resumo)}</p>
            <div class="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">{cards_html}</div>
            <div class="mt-5 flex flex-wrap gap-2 font-mono text-xs">
                <a href="acoes.html?ticker={tk}#insiders" class="px-3.5 py-2 bg-lect-teal text-white font-semibold">Cotação e gráfico de {tk} →</a>
                {fundos_lnk}
            </div>
        </div></section>
        <div class="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            {tabela}
            <section class="term-panel p-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed space-y-2">
                <h2 class="font-display font-bold text-base text-lect-navy dark:text-white">Como ler estes números</h2>
                <p>Todo mês, as companhias abertas informam à CVM o que seus diretores, conselheiros (de administração e fiscal), membros de órgãos estatutários e controladores, além de pessoas ligadas a eles, negociaram das ações da própria empresa. É a regra do art. 11 da Resolução CVM 44. Esta página soma as compras e vendas à vista de ações e units da {e(info["empresa"])} ({e(outras)}).</p>
                <p>Compra de quem conhece a empresa por dentro costuma chamar atenção. Venda tem muitos motivos que nada dizem sobre a empresa: pagar impostos, diversificar o patrimônio, venda programada ou de controlador reorganizando a participação. Por isso o saldo é só uma pista, nunca uma conclusão.</p>
                <p>Não entram ações recebidas em plano de remuneração, empréstimo de ações, subscrição, bonificação, herança ou doação. As empresas entregam o formulário até o dia 10 do mês seguinte, então o mês mais recente aqui é {e(p1)}. Valores vêm como declarados e podem ter erro de digitação: abra o documento de cada mês antes de tirar conclusão.</p>
                <p class="text-xs text-slate-500">Fonte: <a class="text-lect-teal underline" href="https://dados.cvm.gov.br/dataset/cia_aberta-doc-vlmo" target="_blank" rel="noopener">CVM, Valores Mobiliários Negociados e Detidos</a>, dados abertos sob licença ODbL. Conteúdo educacional, não é recomendação de investimento.</p>
            </section>
            <section><h2 class="term-label font-bold mb-2">VEJA TAMBÉM OS INSIDERS DE</h2><div class="flex flex-wrap gap-1.5">{rel}<a href="{PASTA}/" class="px-2.5 py-1 font-mono text-xs text-lect-teal hover:underline">todas as empresas →</a></div></section>
            <div class="hidden" data-lx-news="chamada" data-titulo="Receba a leitura do mercado todo dia de manhã."></div>
        </div>
''' + foot()


def indice(d, ordem, emp):
    canon = BASE + PASTA + '/'
    p1 = mes_ano(d['mes'])
    titulo = 'Insiders da B3: diretores e controladores que compraram e venderam ações'
    desc = (f'Ranking de {p1} e histórico de 6 meses das compras e vendas de ações por diretores, conselheiros e controladores '
            f'de {len(ordem)} empresas da B3, com os dados declarados à CVM.')
    def rank(lst, cor):
        return ''.join(f'''<li><a href="{url(x["ticker"]) if x["ticker"] in emp else f'acoes.html?ticker={x["ticker"]}#insiders'}" class="grid grid-cols-[1.5rem_4.5rem_1fr_auto] gap-2 items-baseline px-4 py-2 hover:bg-slate-50 dark:hover:bg-lect-bgDark text-xs">
            <span class="text-slate-400 font-mono">{i + 1}</span><strong class="font-mono text-sm">{x["ticker"]}</strong><span class="truncate text-slate-600 dark:text-slate-300">{e(nome_curto(x["ticker"]) or x["empresa"].title())}</span>{saldo(x["liquido"])}</a></li>''' for i, x in enumerate(lst))
    linhas = ''.join(f'''<tr><td class="py-2 px-3"><a href="{url(k)}" class="font-mono font-bold text-lect-teal hover:underline">{k}</a> <span class="text-slate-500">{e(nome(emp[k]))}</span></td>
            <td class="py-2 px-3 text-right font-mono whitespace-nowrap">{saldo(sum(m["compras"] - m["vendas"] for m in emp[k]["meses"]))}</td>
            <td class="py-2 px-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{reais(sum(m["compras"] for m in emp[k]["meses"]))}</td>
            <td class="py-2 px-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{reais(sum(m["vendas"] for m in emp[k]["meses"]))}</td></tr>''' for k in sorted(ordem))
    ld = [{'@type': 'CollectionPage', 'name': titulo, 'description': desc, 'url': canon, 'inLanguage': 'pt-BR'}]
    return cabeca(titulo + ' | Lectnex', desc, canon, ld) + f'''
        <section class="border-b border-slate-300 dark:border-lect-borderDark grid-bg"><div class="max-w-4xl mx-auto px-4 sm:px-6 py-10">
            <span class="term-label text-lect-orange font-bold">DIRETORES E CONTROLADORES · CVM · {e(p1).upper()}</span>
            <h1 class="font-display text-3xl font-bold tracking-tight mt-1">{titulo}</h1>
            <p class="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">Quem está dentro da empresa informa à CVM, todo mês, o que comprou e vendeu das ações dela. Abaixo, quem mais comprou e mais vendeu em {e(p1)} e o saldo dos últimos 6 meses de {len(ordem)} empresas. Saldo = compras − vendas à vista, conforme declarado.</p>
        </div></section>
        <div class="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                <section class="term-panel overflow-hidden"><h2 class="px-4 py-3 border-b border-slate-200 dark:border-lect-borderDark font-display font-bold text-emerald-600 dark:text-emerald-400">Mais compraram em {e(p1)}</h2><ol class="divide-y divide-slate-100 dark:divide-lect-borderDark">{rank(d["compras"], "e")}</ol></section>
                <section class="term-panel overflow-hidden"><h2 class="px-4 py-3 border-b border-slate-200 dark:border-lect-borderDark font-display font-bold text-rose-600 dark:text-rose-400">Mais venderam em {e(p1)}</h2><ol class="divide-y divide-slate-100 dark:divide-lect-borderDark">{rank(d["vendas"], "r")}</ol></section>
            </div>
            <section class="term-panel overflow-x-auto"><h2 class="px-5 py-3 border-b border-slate-200 dark:border-lect-borderDark font-display font-bold">Todas as empresas · últimos 6 meses</h2><table class="w-full text-left text-xs tabular-nums"><thead class="quote-head uppercase font-mono"><tr><th class="py-2 px-3">Empresa</th><th class="py-2 px-3 text-right">Saldo</th><th class="py-2 px-3 text-right hidden sm:table-cell">Compras</th><th class="py-2 px-3 text-right hidden sm:table-cell">Vendas</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-lect-borderDark">{linhas}</tbody></table></section>
            <p class="text-[11px] text-slate-500">Fonte: CVM, Valores Mobiliários Negociados e Detidos (art. 11 da Resolução CVM 44), dados abertos sob licença ODbL. Não entram planos de remuneração, empréstimo, subscrição ou herança. Valores como declarados pelas empresas. Conteúdo educacional, não é recomendação de investimento.</p>
        </div>
''' + foot()


def main():
    d = json.load(open('data/insiders.json', encoding='utf-8'))
    emp = d['empresas']
    vol = {k: sum(m['compras'] + m['vendas'] for m in v['meses']) for k, v in emp.items()}
    ordem = sorted((k for k in emp if vol[k] >= MIN_VOLUME), key=lambda k: -vol[k])
    try:
        fundos = set(json.load(open('data/fundos-acoes.json', encoding='utf-8'))['tickers'])
    except Exception:
        fundos = set()
    fundos = {t for t in fundos if os.path.exists(url_fundos(t))}
    os.makedirs(PASTA, exist_ok=True)
    mudou = []

    def grava(arq, novo):
        velho = open(arq, encoding='utf-8').read() if os.path.exists(arq) else ''
        limpa = lambda s: re.sub(r'\?v=[0-9a-z]+', '', s)
        if limpa(novo) != limpa(velho):
            mudou.append(arq)
        if novo != velho:
            open(arq, 'w', encoding='utf-8').write(novo)

    pag_emp = {k: emp[k] for k in ordem}
    for k in ordem:
        grava(url(k), pagina(k, emp[k], d, ordem, fundos))
    grava(f'{PASTA}/index.html', indice(d, ordem, pag_emp))
    validas = {url(k) for k in ordem} | {f'{PASTA}/index.html'}
    for arq in os.listdir(PASTA):
        if arq.endswith('.html') and f'{PASTA}/{arq}' not in validas:
            os.remove(f'{PASTA}/{arq}')
    sm = open('sitemap.xml', encoding='utf-8').read()
    datas = dict(re.findall(r'<loc>' + re.escape(BASE) + r'(' + PASTA + r'/[^<]*)</loc><lastmod>([^<]+)</lastmod>', sm))
    sm = re.sub(r'\s*<url><loc>[^<]*/' + PASTA + r'/[^<]*</loc>.*?</url>', '', sm)
    hoje = dt.date.today().isoformat()
    data = lambda arq, loc: hoje if arq in mudou else datas.get(loc, hoje)
    novas = f'\n\n  <url><loc>{BASE}{PASTA}/</loc><lastmod>{data(PASTA + "/index.html", PASTA + "/")}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>'
    novas += ''.join(f'\n  <url><loc>{BASE}{url(k)}</loc><lastmod>{data(url(k), url(k))}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>' for k in ordem)
    open('sitemap.xml', 'w', encoding='utf-8').write(sm.replace('</urlset>', novas + '\n</urlset>'))
    print(f'::notice::Insiders: {len(ordem)} página(s), mês {d["mes"]}; alteradas: {len(mudou)}')
    print('PAGINAS=' + ' '.join(mudou))


if __name__ == '__main__':
    main()
