"""Edições do dia (Meio do pregão e Fechamento): regra do topo escrito no HTML, conferência antes do commit e página do dia.
Uso: python3 tests/edicoes.py"""
import copy
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path[:0] = [os.path.join(R, 'coletor'), os.path.join(R, 'scripts')]
import edicoes as ed  # noqa: E402
import valida_edicoes as v  # noqa: E402

falhas = 0


def confere(ok, msg):
    global falhas
    print(('ok   ' if ok else 'ERRO ') + msg)
    falhas += not ok


EX = json.load(open(os.path.join(R, 'tests/edicoes_exemplo.json'), encoding='utf-8'))
DIA = EX['data']
LEI = {'data': DIA, 'tipo': 'pregao', 'titulo': 'Título da manhã', 'gerado_em': f'{DIA}T07:50:00-03:00', 'resumo': ['a'], 'pontos': [{'titulo': 'p', 'texto': 't'}]}
so = lambda *c: {k: x for k, x in EX.items() if k in ('data', *c)}
em = lambda s: dt.datetime.fromisoformat(s + ':00-03:00')
ids = lambda d: [x['id'] + ('?' if x.get('espera') else '') for x in d['lista']]
ONTEM = dict(so('meio', 'fechamento'), data='2026-12-28')

d = ed.do_dia(LEI, {'data': None}, em(f'{DIA}T08:10'))
confere(ids(d) == ['manha'], 'sem edições novas saindo, a home fica como antes')
d = ed.do_dia(LEI, ONTEM, em(f'{DIA}T08:10'))
confere(ids(d) == ['manha', 'meio?', 'fech?'] and 'perto das 13h' in d['prox'], 'de manhã, a Leitura no topo e as outras com a hora')
d = ed.do_dia(LEI, so('meio'), em(f'{DIA}T13:00'))
confere(ids(d) == ['manha', 'meio', 'fech?'] and d['nova']['id'] == 'meio', '13h: Meio do pregão no topo')
d = ed.do_dia(LEI, ONTEM, em(f'{DIA}T14:30'))
confere(ids(d) == ['manha', 'fech?'], 'Meio do pregão que falhou some depois das 14h')
d = ed.do_dia(LEI, so('meio', 'fechamento'), em('2026-12-30T04:27'))
confere(d['nova']['id'] == 'fech' and d['dia'] == DIA and d['nova']['url'].endswith('#fechamento'), 'de madrugada, o Fechamento de ontem no topo')
d = ed.do_dia({'data': '2027-01-02', 'tipo': 'sem-pregao', 'titulo': 'Sábado', 'resumo': ['a']}, so('meio', 'fechamento'), em('2027-01-02T09:00'))
confere(ids(d) == ['manha'], 'sem pregão, só a Leitura do Dia')

SES = {'ibov': {'anterior': 166996.88, 'pontos': [['17:55', 168224.94]]}, 'dolar': {'anterior': 5.6796, 'pontos': [['16:55', 5.6751]]}}
confere(not v.erros(EX, 'meio', DIA) and not v.erros(EX, 'fechamento', DIA, SES), 'exemplo do manual passa na conferência')


def ruim(campo, mexe, trecho, sessao=SES):
    x = copy.deepcopy(EX)
    mexe(x)
    e = ' | '.join(v.erros(x, campo, DIA, sessao))
    confere(trecho in e, f'barra: {trecho} ({e[:90]})')


ruim('meio', lambda x: x.update(data='2026-12-28'), '"data"')
ruim('meio', lambda x: x['meio']['pontos'].pop(), 'exatamente 3')
ruim('meio', lambda x: x['meio']['pontos'][0].update(titulo='x' * 46), 'até 45')
ruim('meio', lambda x: x['meio'].update(gerado_em=f'{DIA}T16:50:00-03:00'), 'fora do horário')
ruim('meio', lambda x: x['meio'].update(fontes=[]), 'fontes')
ruim('meio', lambda x: x.update(ligado=True), 'não existem')
ruim('fechamento', lambda x: x['fechamento'].update(titulo='Ibovespa sobe 0,90% com Petrobras e bancos'), 'quadro da home')
ruim('fechamento', lambda x: x['fechamento']['pontos'][1].update(titulo='Dólar cai a R$ 5,6490'), 'quadro da home')
ruim('fechamento', lambda x: x['fechamento']['pontos'][0].update(texto='O modelo acertou o dia, com alta espalhada.'), 'placar')
COT = {'itens': [{'ticker': 'PETR4', 'var_pct': 1.15, 'hora': f'{DIA}T21:05:30.000Z'}], 'mapa': [{'ticker': 'MGLU3', 'var_pct': -20.16, 'hora': f'{DIA}T20:46:00.000Z'}]}
x = copy.deepcopy(EX)
x['fechamento']['pontos'][0].update(texto='Petrobras PN +1,15%; Magazine Luiza −20,16%, depois de negar acordo.')
e = ' | '.join(v.erros(x, 'fechamento', DIA, SES, COT))
confere('MGLU3 de antes do leilão' in e and '1,15%' not in e, f'barra: preço de antes do leilão de fechamento ({e[:90]})')
COT['mapa'][0].update(var_pct=-19.76, hora=f'{DIA}T21:05:40.000Z')
x['fechamento']['pontos'][0].update(texto='Petrobras PN +1,15%; Magazine Luiza −19,76%, depois de negar acordo.')
confere(not v.erros(x, 'fechamento', DIA, SES, COT), 'preço do leilão de fechamento passa')
confere('20.16' in v.antes_do_leilao({'mapa': [{'ticker': 'MGLU3', 'var_pct': -20.16, 'hora': '2026-07-01T19:46:00.000Z'}]}, '2026-07-01')
        and not v.antes_do_leilao({'mapa': [{'ticker': 'MGLU3', 'var_pct': -20.16, 'hora': '2026-07-01T20:05:00.000Z'}]}, '2026-07-01'), 'no verão dos EUA o leilão é às 17h')

# página do dia e HTML da home, numa cópia
with tempfile.TemporaryDirectory() as t:
    for p in ('scripts', 'coletor', 'data/leitura', 'data/dias', 'leitura', 'assets/og', 'index.html', 'sitemap.xml', 'data/leitura.json', 'data/calendario.json'):
        o, q = os.path.join(R, p), os.path.join(t, p)
        os.makedirs(os.path.dirname(q), exist_ok=True)
        shutil.copytree(o, q, ignore=lambda *_: [f for f in _[1] if f.endswith('.jpg')]) if os.path.isdir(o) else shutil.copy(o, q)
    dia = json.load(open(os.path.join(t, 'data/leitura.json'), encoding='utf-8'))['data']
    json.dump(dict(EX, data=dia), open(os.path.join(t, 'data/edicoes.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    ambiente = dict(os.environ, GIT_CEILING_DIRECTORIES=os.path.dirname(t))
    for s in ('arquivo.py', 'home_estatica.py'):
        r = subprocess.run([sys.executable, 'scripts/' + s], cwd=t, capture_output=True, text=True, env=ambiente)
        confere(r.returncode == 0, f'{s} roda {r.stderr[-300:]}')
    pg = open(os.path.join(t, f'leitura/{dia}.html'), encoding='utf-8').read()
    confere('id="fechamento"' in pg and 'id="meio"' in pg and pg.index('id="fechamento"') < pg.index('id="meio"'), 'página do dia traz as duas edições')
    confere(os.path.exists(os.path.join(t, f'data/edicoes/{dia}.json')), 'edições guardadas no arquivo do dia')
    h = open(os.path.join(t, 'index.html'), encoding='utf-8').read()
    art = re.search(r'<article id="ed-lead".*?</article>', h, re.S).group(0)
    sem = json.load(open(os.path.join(t, 'data/leitura.json'), encoding='utf-8')).get('tipo') == 'sem-pregao'
    if not sem:
        confere(EX['fechamento']['titulo'] in art and art.count('data-ed=') == 3 and '#fechamento' in art, 'HTML da home abre no Fechamento, com os três botões')
    subprocess.run([sys.executable, 'scripts/home_estatica.py'], cwd=t, capture_output=True, env=ambiente)
    confere(open(os.path.join(t, 'index.html'), encoding='utf-8').read() == h, 'rodar de novo não muda o HTML')

print(f'\n{falhas} falha(s)' if falhas else '\nEdições do dia ok')
sys.exit(1 if falhas else 0)
