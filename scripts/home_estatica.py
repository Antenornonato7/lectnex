"""Mercado Hoje (index.html) com conteúdo real já no HTML, para buscadores e IAs que não rodam JavaScript.

Preenche, no próprio HTML, os mesmos blocos que o JavaScript monta ao abrir a página (que depois os substitui pelos
valores ao vivo): a Leitura do Dia (título e até três pontos) e o último fechamento do Ibovespa e do dólar, sempre com a
data. Nada de texto escondido: é o mesmo conteúdo que a pessoa vê.
Fontes: data/leitura.json e data/dias/<último pregão>.json. Roda no workflow "Arquivo da Leitura".
Uso: python3 scripts/home_estatica.py  (imprime PAGINAS=index.html se mudou)
"""
import datetime as dt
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
        g = re.search(r'T(\d{2}):(\d{2})', lt.get('gerado_em') or '')
        hora = f' · <i>{int(g.group(1))}h{g.group(2)}</i>' if g else ''
        tit = lt.get('titulo') or lt['resumo'][0]
        # mesmo desenho de leitura() em assets/lectnex-home.js; data-edicao evita que o JavaScript refaça o que já está certo
        s = re.sub(r'(<article id="ed-lead"[^>]*?)(?: data-edicao="[^"]*")?>', lambda x: f'{x.group(1)} data-edicao="{e(lt["data"])} {e(lt.get("gerado_em") or "")}">', s, count=1)
        s = re.sub(r'<span class="lx-ed-cat">Leitura do Dia.*?</span>', lambda x: f'<span class="lx-ed-cat">Leitura do Dia · {d}/{m}{hora}</span>', s, count=1)
        s = re.sub(r'<h2 class="lx-ed-manchete">.*?</h2>', lambda x: f'<h2 class="lx-ed-manchete"><a href="leitura/{e(lt["data"])}.html">{e(tit)}</a></h2>', s, count=1, flags=re.S)
        s = troca(s, 'ed-pontos', ''.join(f'<li><strong>{e(p.get("titulo"))}</strong> <span>{e(p.get("texto"))}</span></li>' for p in (lt.get('pontos') or [])[:3]))
        s = re.sub(r'(<a id="ed-analise"[^>]*href=")[^"]*(")', lambda x: f'{x.group(1)}leitura/{e(lt["data"])}.html{x.group(2)}', s, count=1)
    # último pregão arquivado: o quadro começa pelo fechamento; o JavaScript troca pelo pré-mercado ou pelo pregão
    dias = sorted(glob.glob(os.path.join(R, 'data/dias/????-??-??.json')))
    if dias:
        sess = json.load(open(dias[-1], encoding='utf-8'))
        cambio.normalizar(sess, R)
        a, m, d = sess['data'].split('-')
        itens = []
        for k, nome, casas, pre in (('ibov', 'Ibovespa', 0, ''), ('dolar', 'Dólar', 4, 'R$ ')):
            x = sess.get(k) or {}
            if x.get('pontos'):
                u = x['pontos'][-1][1]
                v = (u / x['anterior'] - 1) * 100 if x.get('anterior') else None
                cor = ' lx-ed-pos' if v and v > 0 else ' lx-ed-neg' if v and v < 0 else ''
                # dólar sem o fechamento oficial da Leitura do Dia = barra das 16h55 do Yahoo: provisório
                prov = ' <span class="lx-prov">provisório</span>' if k == 'dolar' and not x.get('oficial') else ''
                itens.append(f'<li><span class="lx-hm-rot">{nome}</span><strong class="lx-hm-num">{pre}{num(u, casas)}</strong>'
                             f'<span class="lx-hm-var{cor}">{pct(v) if v is not None else ""}</span>{prov}</li>')
        if itens:
            s = troca(s, 'fx-lista', ''.join(itens))
            s = troca(s, 'qd-hora', f'{DIAS[dt.date(int(a), int(m), int(d)).weekday()][:3]} {d}/{m}')
    # agenda dos próximos dias junto com a página: eventos e Plantão já nascem na tela, sem empurrar o que está embaixo
    try:
        cal = json.load(open(os.path.join(R, 'data/calendario.json'), encoding='utf-8'))
        hoje = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
        ate = (hoje + dt.timedelta(days=10)).isoformat()
        evs = [{c: x[c] for c in ('data', 'hora', 'pais', 'evento', 'importancia', 'consenso', 'anterior', 'resultado', 'impacto', 'tipo') if x.get(c) is not None}
               for x in cal.get('eventos', []) if hoje.isoformat() <= x.get('data', '') <= ate]
        bruto = json.dumps({'eventos': evs}, ensure_ascii=False).replace('<', '\\u003c')
        s = re.sub(r'(<script type="application/json" id="agenda-pronta">).*?(</script>)', lambda x: x.group(1) + bruto + x.group(2), s, count=1, flags=re.S)
    except Exception as err:
        print(f'::warning::Agenda não entrou no HTML da home: {err}')
    antigo = open(arq, encoding='utf-8').read()
    if s != antigo:
        open(arq, 'w', encoding='utf-8').write(s)
        print('::notice::index.html: conteúdo estático atualizado')
        print('PAGINAS=index.html')
    else:
        print('index.html sem mudança')


if __name__ == '__main__':
    main()
