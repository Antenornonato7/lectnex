"""Mercado Hoje (index.html) com conteúdo real já no HTML, para buscadores e IAs que não rodam JavaScript.

Preenche, no próprio HTML, os mesmos blocos que o JavaScript monta ao abrir a página (que depois os substitui pelos
valores ao vivo): a manchete e os dois destaques da Leitura do Dia e uma linha "Último fechamento" com Ibovespa,
dólar e Selic, sempre com a data. Nada de texto escondido: é o mesmo conteúdo que a pessoa vê.
Fontes: data/leitura.json, data/dias/<último pregão>.json, LX.copom2026 (Selic). Roda no workflow "Arquivo da Leitura".
Uso: python3 scripts/home_estatica.py  (imprime PAGINAS=index.html se mudou)
"""
import glob
import html
import json
import os
import re
import sys

R = os.path.join(os.path.dirname(__file__), '..')
sys.path.insert(0, os.path.join(R, 'coletor'))
import cambio  # noqa: E402  dólar à vista: fechamento das 17h e fechamento anterior arquivado
DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
e = lambda s: html.escape(str(s if s is not None else ''), quote=True)


def num(v, casas):
    return f'{v:,.{casas}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def pct(v):
    return ('+' if v > 0 else '−' if v < 0 else '') + num(abs(v), 2) + '%'


def troca(s, ident, novo):
    """Troca o conteúdo interno do elemento com id=ident (h2, ol, ul ou span, sem aninhar o mesmo tipo)."""
    m = re.search(rf'(<(\w+)[^>]*\bid="{ident}"[^>]*>)(.*?)(</\2>)', s, re.S)
    if not m:
        raise SystemExit(f'::error::index.html sem o elemento #{ident}')
    return s[:m.start(3)] + novo + s[m.end(3):]


def main():
    arq = os.path.join(R, 'index.html')
    s = open(arq, encoding='utf-8').read()
    try:
        lt = json.load(open(os.path.join(R, 'data/leitura.json'), encoding='utf-8'))
    except Exception:
        lt = None
    if lt and lt.get('data') and (lt.get('titulo') or lt.get('resumo')):
        a, m, d = lt['data'].split('-')
        s = troca(s, 'ms-resumo-quando', f'Leitura do Dia · {d}/{m}/{a}')
        s = troca(s, 'ms-resumo-t', e(lt.get('titulo') or lt['resumo'][0]))
        pts = [(p.get('titulo') or '', p.get('texto') or '') for p in (lt.get('pontos') or [])][:2]
        forte = lambda t: f'<strong class="block text-slate-900 dark:text-white">{e(t)}</strong>' if t else ''
        s = troca(s, 'ms-pontos', ''.join(
            f'<li class="min-w-0 text-sm leading-snug text-slate-700 dark:text-slate-300 pl-3 border-l-2 border-lect-teal/60">'
            f'{forte(t)}<span class="line-clamp-3">{e(x)}</span></li>' for t, x in pts))
        s = re.sub(r'(<a id="ms-analise" href=")[^"]*(")', rf'\g<1>leitura/{lt["data"]}.html\g<2>', s)
        # manchete estática da capa editorial (v3.1): a Leitura do Dia, com data e link para a edição arquivada.
        # Ao abrir a página, o JavaScript troca pela manchete ao vivo do noticiário; sem JavaScript, fica esta.
        tit = lt.get('titulo') or lt['resumo'][0]
        sub = (lt.get('resumo') or [''])[0] if lt.get('titulo') else ''
        s = troca(s, 'ed-lead', f'<span class="lx-ed-cat">Leitura do Dia · {d}/{m}/{a}</span>'
                  f'<h2 class="lx-ed-manchete"><a href="leitura/{e(lt["data"])}.html">{e(tit)}</a></h2>'
                  + (f'<p class="lx-ed-meta">{e(sub)}</p>' if sub else '')
                  + '<p class="lx-ed-meta">Análise do Lectnex · <a href="leitura/" class="lx-ed-fonte">todas as edições</a></p>')
    # último pregão arquivado
    dias = sorted(glob.glob(os.path.join(R, 'data/dias/????-??-??.json')))
    itens = []
    if dias:
        sess = json.load(open(dias[-1], encoding='utf-8'))
        cambio.normalizar(sess, R)
        a, m, d = sess['data'].split('-')
        for k, nome, casas, pre in (('ibov', 'Ibovespa', 0, ''), ('dolar', 'Dólar comercial', 4, 'R$ ')):
            x = sess.get(k) or {}
            if x.get('pontos'):
                u = x['pontos'][-1][1]
                # dólar sem o fechamento oficial da Leitura do Dia = barra das 16h55 do Yahoo: provisório (o JavaScript da página
                # tira o selo sozinho quando o oficial chega ou o pregão seguinte abre; este texto vale para quem abre sem JavaScript)
                rot = ('fechamento oficial de' if x.get('oficial') else 'fechamento provisório de') if k == 'dolar' else 'fechamento de'
                v = f' <span class="text-xs">({pct((u / x["anterior"] - 1) * 100)})</span>' if x.get('anterior') else ''
                itens.append(f'<li class="py-2 px-2 sm:px-4 first:pl-0"><span class="block font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400">{nome}</span>'
                             f'<span class="block text-sm sm:text-[15px] font-semibold tabular-nums">{pre}{num(u, casas)}{v}</span>'
                             f'<span class="block font-mono text-[10px] text-slate-600 dark:text-slate-400">{rot} {d}/{m}/{a}</span></li>')
    js = open(os.path.join(R, 'assets/lectnex-core.js'), encoding='utf-8').read()
    cp = re.findall(r"\['(\d{4})-(\d{2})-(\d{2})',\s*'([\d,]+)%", re.search(r'LX\.copom2026\s*=\s*\[(.*?)\];', js, re.S).group(1))
    if cp:
        a, m, d, v = cp[-1]
        itens.append(f'<li class="py-2 px-2 sm:px-4"><span class="block font-mono text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400">Selic</span>'
                     f'<span class="block text-sm sm:text-[15px] font-semibold tabular-nums">{v}%</span>'
                     f'<span class="block font-mono text-[10px] text-slate-600 dark:text-slate-400">meta · Copom de {d}/{m}/{a}</span></li>')
    if itens:
        s = troca(s, 'fx-lista', '\n                ' + ''.join(itens) + '\n            ')
    antigo = open(arq, encoding='utf-8').read()
    if s != antigo:
        open(arq, 'w', encoding='utf-8').write(s)
        print('::notice::index.html: conteúdo estático atualizado')
        print('PAGINAS=index.html')
    else:
        print('index.html sem mudança')


if __name__ == '__main__':
    main()
