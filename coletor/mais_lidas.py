"""Mais lidas da semana (home do site): data/mais-lidas.json a partir do Google Analytics (Data API).

Usa a MESMA conta de serviço e a mesma propriedade do teste do menu (coletor/teste_menu.py): segredo GSC_SERVICE_ACCOUNT,
propriedade 561843941 (ou o segredo GA_PROPERTY_ID). Lê as páginas mais vistas dos últimos 7 dias e guarda só o título,
o endereço e a seção: nenhum número de visitas vai para o site. Ficam de fora a home, o PRO, páginas legais e de sistema.
Sem a chave ou sem acesso, não mexe no arquivo (o bloco do site continua escondido). Roda todo dia às 6h55 pelo Relógio.
Uso: python3 coletor/mais_lidas.py   (TESTE=1 só imprime)
"""
import datetime as dt
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from teste_menu import sessao, relatorio  # noqa: E402  (mesma chave do Google)

R = os.path.join(os.path.dirname(__file__), '..')
BRT = dt.timezone(dt.timedelta(hours=-3))
FORA = re.compile(r'^/(index\.html)?$|^/(pro|push|social|tests|data|assets)/|^/(privacidade|termos|status|404|links|tiktok-callback|comece|sobre)\.html$|\?|^/(macro|futuros|acoes|laboratorio|simulador|ferramentas|glossario)\.html$', re.I)  # páginas do menu ficam de fora: a lista é de conteúdo
SECOES = [(r'^/leitura/', 'Leitura do Dia'), (r'^/acoes/', 'Ações'), (r'^/insiders/', 'Insiders'), (r'^/glossario', 'Glossário'),
          (r'^/dados/', 'Dados econômicos'), (r'^/manchetes', 'Manchetes'), (r'^/semana/', 'Agenda da semana'), (r'^/juros/', 'Juros'),
          (r'^/(macro|copom)', 'Agenda & Juros'), (r'^/(calculadora|valor-do-ponto|vencimento)', 'Ferramentas'), (r'^/(futuros|simulador|laboratorio)', 'Ferramentas')]


def secao(caminho):
    return next((nome for rx, nome in SECOES if re.search(rx, caminho)), '')


def limpar_titulo(t):
    t = html.unescape(t or '').strip()
    t = re.sub(r'\s*[|·–-]\s*Lectnex.*$', '', t)
    return t[:120]


def main():
    prop = os.environ.get('GA_PROPERTY_ID', '').strip() or '561843941'
    try:
        s = sessao()
    except Exception as ex:
        print(f'::warning::Mais lidas: a chave do Google não funcionou ({ex.__class__.__name__}).'); return
    if s is None:
        print('::warning::Mais lidas: falta o segredo GSC_SERVICE_ACCOUNT.'); return
    corpo = {'dateRanges': [{'startDate': '7daysAgo', 'endDate': 'yesterday'}],
             'dimensions': [{'name': 'pagePath'}, {'name': 'pageTitle'}], 'metrics': [{'name': 'screenPageViews'}],
             'orderBys': [{'metric': {'metricName': 'screenPageViews'}, 'desc': True}], 'limit': 80}
    try:
        linhas = relatorio(s, prop, corpo)
    except Exception as ex:
        print(f'::warning::Mais lidas: o Analytics recusou ({str(ex)[:200]}).'); return
    soma, titulo = {}, {}
    for (caminho, tit), (vistas,) in linhas:
        c = '/' + caminho.split('?')[0].lstrip('/')
        c = re.sub(r'^/lectnex/', '/', c)  # endereço antigo do GitHub Pages
        if FORA.search(c) or not os.path.exists(os.path.join(R, c.lstrip('/') or 'index.html')):
            continue
        soma[c] = soma.get(c, 0) + vistas
        if c not in titulo and limpar_titulo(tit):
            titulo[c] = limpar_titulo(tit)
    top = [c for c, _ in sorted(soma.items(), key=lambda x: -x[1]) if c in titulo][:5]
    out = {'atualizado_em': dt.datetime.now(BRT).isoformat(timespec='minutes'), 'periodo': 'últimos 7 dias',
           'fonte': 'Google Analytics (páginas mais vistas do site)',
           'itens': [{'titulo': titulo[c], 'url': c.lstrip('/'), 'secao': secao(c)} for c in top]}
    if os.environ.get('TESTE') == '1':
        print(json.dumps(out, ensure_ascii=False, indent=1)); return
    if len(out['itens']) < 3:
        print('Mais lidas: menos de 3 páginas com dado; arquivo mantido.'); return
    with open(os.path.join(R, 'data/mais-lidas.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Mais lidas: ' + ' | '.join(x['titulo'] for x in out['itens']))


if __name__ == '__main__':
    main()
