"""Arquivo da Leitura do Dia: data/leitura/AAAA-MM-DD.json + leitura/AAAA-MM-DD.html + leitura/index.html (estáticos, indexáveis).
Na primeira execução recupera as edições antigas pelo histórico do git. Atualiza o sitemap. Última linha: PAGINAS=... (IndexNow)."""
import datetime as dt, glob, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(__file__))
from semana import head, foot, e, BASE, br  # mesmo cabeçalho/rodapé das páginas semanais
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'coletor'))
import edicoes as ed  # Meio do pregão e Fechamento

TERM = {'bullish': ('▲ Viés de alta', 'text-emerald-600 dark:text-emerald-400'), 'bearish': ('▼ Viés de baixa', 'text-rose-600 dark:text-rose-400'), 'neutro': ('● Neutro', 'text-slate-500')}
SETA = {'alta': '▲', 'baixa': '▼', 'neutro': '●', 'volatil': '↕'}
DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']


def valida(d):
    return isinstance(d, dict) and d.get('data') and isinstance(d.get('resumo'), list) and d['resumo']


def recuperar():
    """Pega a última versão de cada dia no histórico do git e a versão atual."""
    edicoes = {}
    try:
        shas = subprocess.run(['git', 'log', '--format=%H', '--reverse', '--', 'data/leitura.json'], capture_output=True, text=True).stdout.split()
    except Exception:
        shas = []
    for s in shas:
        try:
            d = json.loads(subprocess.run(['git', 'show', f'{s}:data/leitura.json'], capture_output=True, text=True, check=True).stdout)
            if valida(d): edicoes[d['data']] = d
        except Exception:
            pass
    try:
        d = json.load(open('data/leitura.json', encoding='utf-8'))
        if valida(d): edicoes[d['data']] = d
    except Exception:
        pass
    return edicoes


def pagina(d, datas):
    dia = dt.date.fromisoformat(d['data'])
    url = f'{BASE}leitura/{d["data"]}.html'
    titulo = f'Leitura do Dia {br(dia, True)}: {d.get("titulo", "")}'
    desc = (' '.join(d['resumo']))[:155].rsplit(' ', 1)[0] + '…'
    sem = d.get('tipo') == 'sem-pregao'
    # Matéria de jornal: o primeiro ponto do resumo vira a linha fina (lide); os demais, o corpo do texto.
    lide = e(d['resumo'][0])
    corpo = ''.join(f'<p>{e(x)}</p>' for x in d['resumo'][1:])
    if d.get('termometro'):
        bloco = '<div class="lx-mt-termo">' + ''.join(f'<div class="term-panel p-4"><span class="term-label">{k.upper()}</span><strong class="block text-lg {TERM.get(v.get("leitura"), TERM["neutro"])[1]}">{TERM.get(v.get("leitura"), TERM["neutro"])[0]}</strong><p class="text-xs text-slate-500 mt-1">{e(v.get("motivo"))}</p></div>' for k, v in d['termometro'].items() if k in ('win', 'wdo')) + '</div>'
    elif d.get('proximo_pregao'):
        p = d['proximo_pregao']; pd = dt.date.fromisoformat(p['data'])
        bloco = f'<div class="lx-mt-quadro"><span class="term-label">Sem pregão · próximo pregão {DIAS[pd.weekday()]} {br(pd)}</span><p class="text-sm mt-1">{e(p.get("o_que_esperar"))}</p></div>'
    else:
        bloco = ''
    agenda = ''.join(f'<li><strong class="lx-mt-hora">{e(x.get("hora"))}</strong> {e(x.get("evento"))}<span class="lx-mt-pq">{e(x.get("por_que"))}</span></li>' for x in d.get('destaques', []))
    ext = ''.join(f'<li class="lx-mt-cot"><span>{e(x.get("ativo"))}</span><strong>{e(x.get("variacao"))}</strong></li>' for x in d.get('exterior', []))
    def item(n, impacto=True):
        chips = ''.join(f'<span>{k.upper()} {SETA.get(v, "")}</span>' for k, v in (n.get('impacto') or {}).items() if v in SETA) if impacto else ''
        return f'''<article class="lx-mt-nota"><span class="lx-mt-fonte">{e(n.get("fonte"))}{" · " + e(n.get("hora")) if n.get("hora") else ""}</span>
        <h3><a href="{e(n.get("url"))}" target="_blank" rel="noopener nofollow">{e(n.get("titulo"))}</a></h3>
        <p>{e(n.get("por_que"))}</p>{f'<div class="lx-mt-chips">{chips}</div>' if chips else ''}</article>'''
    news = ''.join(item(n) for n in d.get('noticias', []))
    def cartoes(lista):
        return ''.join(item(n, False) for n in lista if n.get('titulo'))
    upd = ''.join(f'''<section class="lx-mt-sec"><h2>Atualização das {e(u.get("hora"))}</h2>{f'<p class="lx-mt-sub">{e(u.get("resumo"))}</p>' if u.get("resumo") else ''}{cartoes(u.get("noticias") or [])}</section>''' for u in reversed(d.get('atualizacoes') or []) if u.get('noticias'))
    # as outras edições do mesmo dia, da mais nova para a mais antiga; a home aponta para #fechamento e #meio
    def edicao(campo, nome):
        x = (ed.do_arquivo(d['data']) or {}).get(campo)
        if not ed.valida(x): return ''
        links = ' · '.join(f'<a href="{e(f.get("url"))}" target="_blank" rel="noopener nofollow">{e(f.get("titulo") or f.get("url"))}</a>' for f in x.get('fontes') or [])
        return f'''<section class="lx-mt-sec lx-mt-ed" id="{campo}"><h2>{nome} · {ed.hora(x)}</h2><h3>{e(x["titulo"])}</h3><ul>{"".join(f'<li><strong>{e(p.get("titulo"))}</strong> {e(p.get("texto"))}</li>' for p in x["pontos"])}</ul>{f'<p class="lx-mt-sub">Fontes: {links}</p>' if links else ''}</section>'''
    outras = edicao('fechamento', 'Fechamento') + edicao('meio', 'Meio do pregão')
    fontes = ''.join(f'<li><a href="{e(f.get("url"))}" target="_blank" rel="noopener nofollow">{e(f.get("titulo") or f.get("url"))}</a></li>' for f in d.get('fontes', []))
    nf = len(d.get('fontes', []))
    i = datas.index(d['data']); ant = datas[i - 1] if i > 0 else None; prox = datas[i + 1] if i + 1 < len(datas) else None
    nav = f'''<nav class="lx-mt-nav" aria-label="Outras edições">{f'<a href="leitura/{ant}.html">← {br(dt.date.fromisoformat(ant))}</a>' if ant else '<span></span>'}<a href="leitura/">todas as edições</a>{f'<a href="leitura/{prox}.html">{br(dt.date.fromisoformat(prox))} →</a>' if prox else '<span></span>'}</nav>'''
    ld = [{'@type': 'Article', 'headline': titulo[:110], 'description': desc, 'url': url, 'inLanguage': 'pt-BR', 'datePublished': d.get('gerado_em') or d['data'],
           'dateModified': d.get('gerado_em') or d['data'], 'author': {'@id': BASE + '#org'}, 'accountablePerson': {'@type': 'Person', '@id': BASE + 'sobre.html#antenor', 'name': 'Antenor Nonato', 'url': BASE + 'sobre.html#antenor'}, 'publisher': {'@id': BASE + '#org'}, 'image': BASE + 'assets/brand/og-mercado.jpg'}]
    img = f'{BASE}assets/og/leitura-{d["data"]}.jpg' if os.path.exists(f'assets/og/leitura-{d["data"]}.jpg') else None
    if img: ld[0]['image'] = img
    ld.append({'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Lectnex', 'item': BASE},
                                                              {'@type': 'ListItem', 'position': 2, 'name': 'Arquivo da Leitura do Dia', 'item': BASE + 'leitura/'},
                                                              {'@type': 'ListItem', 'position': 3, 'name': f'Leitura de {br(dt.date.fromisoformat(d["data"]))}', 'item': url}]})
    lado = (f'<section class="lx-mt-box"><h2>Agenda</h2><ul class="lx-mt-agenda">{agenda}</ul></section>' if agenda else '') + (f'<section class="lx-mt-box"><h2>Exterior e mercado</h2><ul>{ext}</ul></section>' if ext else '')
    return head(titulo + ' | Lectnex', desc, url, ld, img, serifa=True) + f'''
        <article class="lx-mt">
            <header class="lx-mt-topo">
                <p class="lx-mt-chapeu"><a href="leitura/">Leitura do Dia</a> · {DIAS[dia.weekday()]}, {br(dia, True)}{" · sem pregão" if sem else ""}</p>
                <h1 class="lx-mt-tit">{e(d.get("titulo"))}</h1>
                <p class="lx-mt-lide">{lide}</p>
            </header>
            <div class="lx-mt-grade{"" if lado else " lx-mt-so"}">
                <div class="lx-mt-corpo">
                    {corpo}
                    {bloco}
                    {outras + upd}
                    {f'<section class="lx-mt-sec"><h2>Notícias que importaram</h2>{news}</section>' if news else ''}
                    {f'<details class="lx-mt-fontes"><summary>Ver fontes ({nf})</summary><ul>{fontes}</ul></details>' if fontes else ''}
                </div>
                {f'<aside class="lx-mt-lado" aria-label="Agenda e mercado">{lado}</aside>' if lado else ''}
            </div>
            <div class="lx-mt-pe">
                <div class="hidden" data-lx-news="chamada" data-titulo="Receba a Leitura do Dia todo dia às 7h40."></div>
                {nav}
                <p class="lx-mt-aviso">Gerado com IA (Claude) a partir de fontes públicas, pode conter imprecisões. Responsável: <a href="sobre.html#antenor">Antenor Nonato</a>, fundador do Lectnex. Conteúdo educacional, não é recomendação de investimento. <a href="index.html">Leitura de hoje no Mercado Hoje →</a></p>
            </div>
        </article>
''' + foot()


def indice(edicoes, datas):
    url = BASE + 'leitura/'
    titulo = 'Arquivo da Leitura do Dia: o que moveu WIN, WDO e DI | Lectnex'
    desc = 'Todas as edições da Leitura do Dia do Lectnex: resumo do mercado, viés do modelo para mini índice e mini dólar, agenda e notícias de cada pregão.'
    # Capa de jornal: a edição mais recente em destaque; as anteriores agrupadas por semana (segunda a domingo).
    ult = datas[-1]; du = dt.date.fromisoformat(ult); eu = edicoes[ult]
    semanas = {}
    for dd in reversed(datas[:-1]):
        d0 = dt.date.fromisoformat(dd); seg = d0 - dt.timedelta(days=d0.weekday())
        semanas.setdefault(seg, []).append(dd)
    def linha(dd):
        d0 = dt.date.fromisoformat(dd)
        return f'''<li><a href="leitura/{dd}.html"><span class="lx-capa-dia">{DIAS[d0.weekday()][:3]} {br(d0)}</span><strong>{e(edicoes[dd].get("titulo"))}</strong></a></li>'''
    blocos = ''.join(f'''<section class="lx-capa-sem"><h2>Semana de {br(seg)} a {br(seg + dt.timedelta(days=6))}</h2><ul>{"".join(linha(dd) for dd in dds)}</ul></section>''' for seg, dds in semanas.items())
    return head(titulo, desc, url, [{'@type': 'CollectionPage', 'name': titulo, 'url': url, 'inLanguage': 'pt-BR'}], serifa=True) + f'''
        <div class="lx-capa">
            <header class="lx-capa-topo">
                <p class="lx-mt-chapeu">Arquivo</p>
                <h1>Leitura do Dia: todas as edições</h1>
                <p>O resumo de cada dia para quem opera mini índice, mini dólar e juros.</p>
            </header>
            <a href="leitura/{ult}.html" class="lx-capa-hoje">
                <span class="lx-mt-chapeu">Edição mais recente · {DIAS[du.weekday()]}, {br(du, True)}{" · sem pregão" if eu.get("tipo") == "sem-pregao" else ""}</span>
                <strong class="lx-mt-tit">{e(eu.get("titulo"))}</strong>
                <span class="lx-mt-lide">{e(eu["resumo"][0])}</span>
                <span class="lx-capa-ler">Ler a edição →</span>
            </a>
            {blocos}
        </div>
''' + foot()


def main():
    ed.arquivar()   # data/edicoes.json → data/edicoes/AAAA-MM-DD.json
    edicoes = {}
    for f in glob.glob('data/leitura/*.json'):
        try:
            d = json.load(open(f, encoding='utf-8'))
            if valida(d): edicoes[d['data']] = d
        except Exception:
            pass
    edicoes.update(recuperar())  # a versão mais nova de cada dia vence
    for dd, d in edicoes.items():
        arq = f'data/leitura/{dd}.json'
        if not os.path.exists(arq) or json.load(open(arq, encoding='utf-8')) != d:
            json.dump(d, open(arq, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    datas = sorted(edicoes)
    mudou = []
    for dd in datas:
        out = f'leitura/{dd}.html'; novo = pagina(edicoes[dd], datas)
        if not os.path.exists(out) or open(out, encoding='utf-8').read() != novo:
            open(out, 'w', encoding='utf-8').write(novo); mudou.append(out)
    ix = indice(edicoes, datas)
    if not os.path.exists('leitura/index.html') or open('leitura/index.html', encoding='utf-8').read() != ix:
        open('leitura/index.html', 'w', encoding='utf-8').write(ix); mudou.append('leitura/index.html')
    sm = open('sitemap.xml', encoding='utf-8').read()
    sm = re.sub(r'\s*<url><loc>[^<]*/leitura/[^<]*</loc>.*?</url>', '', sm)
    novas = ''.join(f'\n  <url><loc>{BASE}leitura/{dd}.html</loc><lastmod>{dd}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>' for dd in datas)
    novas += f'\n  <url><loc>{BASE}leitura/</loc><lastmod>{datas[-1] if datas else dt.date.today().isoformat()}</lastmod><changefreq>daily</changefreq><priority>0.6</priority></url>'
    open('sitemap.xml', 'w', encoding='utf-8').write(sm.replace('</urlset>', novas + '\n</urlset>'))
    print(f'::notice::Arquivo: {len(datas)} edição(ões); alteradas: {", ".join(mudou) or "nenhuma"}')
    print('PAGINAS=' + ' '.join(mudou))


if __name__ == '__main__':
    main()
