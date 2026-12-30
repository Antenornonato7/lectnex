"""Bolsa (acoes.html): preço, volume, faixa do ano e dividendos de todas as ações com balanço na CVM, e o quadro do filtro de ações.

Dois arquivos, no mesmo formato por ação (ver resumir()):
- data/bolsa-ibov.json: as ações da carteira do Ibovespa, de hora em hora no pregão. Quem grava é coletor/amplitude.py, que já baixa
  essas séries para o termômetro: não há pedido a mais.
- data/bolsa-todas.json: todas as ações com balanço (~400 códigos), uma vez por dia, depois do fechamento, mais a lista 'empresas' do
  filtro (lucro dos últimos trimestres, lucro contra o último ano fechado e dívida), tirada de data/fundamentos.
Fontes: barras diárias do Yahoo Finance (um pedido por ação traz preço, volume e proventos de um ano), proventos da B3
(data/acoes-proventos.json) quando a ação está lá, e balanços da CVM. Só biblioteca padrão do Python.
"""
import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

BRT = timezone(timedelta(hours=-3))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.path.join(RAIZ, 'data')
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
SEMANA, MES, VOLUME = 5, 21, 20   # pregões

# Setor da tela a partir do setor da CVM (o prefixo "Emp. Adm. Part. - " sai antes)
SETOR = {
    'Petróleo e Gás': 'Petróleo e gás', 'Bancos': 'Bancos e financeiro', 'Intermediação Financeira': 'Bancos e financeiro',
    'Seguradoras e Corretoras': 'Bancos e financeiro', 'Crédito Imobiliário': 'Bancos e financeiro', 'Extração Mineral': 'Mineração e siderurgia',
    'Metalurgia e Siderurgia': 'Mineração e siderurgia', 'Energia Elétrica': 'Energia e saneamento', 'Saneamento, Serv. Água e Gás': 'Energia e saneamento',
    'Telecomunicações': 'Telecom', 'Papel e Celulose': 'Papel e celulose', 'Embalagens': 'Papel e celulose', 'Serviços Médicos': 'Saúde',
    'Farmacêutico e Higiene': 'Saúde', 'Comércio (Atacado e Varejo)': 'Consumo e varejo', 'Bebidas e Fumo': 'Consumo e varejo',
    'Têxtil e Vestuário': 'Consumo e varejo', 'Brinquedos e Lazer': 'Consumo e varejo', 'Hospedagem e Turismo': 'Consumo e varejo',
    'Alimentos': 'Alimentos e agro', 'Agricultura (Açúcar, Álcool e Cana)': 'Alimentos e agro', 'Educação': 'Educação',
    'Construção Civil, Mat. Constr. e Decoração': 'Construção e shoppings', 'Const. Civil, Mat. Const. e Decoração': 'Construção e shoppings',
}
# Onde o setor da CVM engana, ou a empresa não está nos fundamentos
SETOR_TK = {'ALOS3': 'Construção e shoppings', 'IGTI11': 'Construção e shoppings', 'NATU3': 'Consumo e varejo', 'CEAB3': 'Consumo e varejo',
            'MBRF3': 'Alimentos e agro', 'CBAV3': 'Mineração e siderurgia', 'GPAR3': 'Indústria e serviços', 'INTB3': 'Indústria e serviços',
            'GSHP3': 'Construção e shoppings', 'ALPK3': 'Indústria e serviços', 'OPCT3': 'Petróleo e gás', 'BNBR3': 'Bancos e financeiro',
            'PNVL3': 'Saúde', 'PGMN3': 'Saúde', 'PFRM3': 'Saúde', 'DMVF3': 'Saúde', 'VVEO3': 'Saúde', 'MEAL3': 'Consumo e varejo', 'QUAL3': 'Saúde'}


def ler(nome, padrao=None):
    try:
        return json.load(open(os.path.join(DADOS, nome), encoding='utf-8'))
    except Exception:
        return {} if padrao is None else padrao


def gravar(nome, d):
    json.dump(d, open(os.path.join(DADOS, nome), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def catalogo():
    """{código: setor} do catálogo da página (const CATALOG em acoes.html), que manda sobre o setor da CVM."""
    try:
        s = open(os.path.join(RAIZ, 'acoes.html'), encoding='utf-8').read()
        s = s[s.index('const CATALOG'):]
        return dict(re.findall(r"\['([A-Z][A-Z0-9]{3}\d{1,2})', '[^']*', '([^']*)'\]", s[:s.index('].map')]))
    except Exception as e:
        print(f'::warning title=Bolsa::não li o catálogo de acoes.html ({e})')
        return {}


def setor(tk, cvm, cat):
    return SETOR_TK.get(tk) or cat.get(tk) or SETOR.get((cvm or '').replace('Emp. Adm. Part. - ', '')) or 'Indústria e serviços'


def barras(res):
    """Resposta do Yahoo (barras de um dia) → [{d, c, h, l, v}], com o preço mais recente na última."""
    q, out = res['indicators']['quote'][0], []
    vol = q.get('volume') or []
    for i, ts in enumerate(res.get('timestamp') or []):
        c = q['close'][i]
        if c is None:
            continue
        h, l = q['high'][i], q['low'][i]
        b = {'d': datetime.fromtimestamp(ts, BRT).date().isoformat(), 'c': c, 'h': c if h is None else h, 'l': c if l is None else l,
             'v': (vol[i] if i < len(vol) else 0) or 0}
        if out and out[-1]['d'] == b['d']:
            out[-1] = b
        else:
            out.append(b)
    m = res.get('meta') or {}
    p, t = m.get('regularMarketPrice'), m.get('regularMarketTime')
    dia = datetime.fromtimestamp(t, BRT).date().isoformat() if p and t else ''
    if out and dia > out[-1]['d']:   # de madrugada o Yahoo já tem o preço do último pregão, mas a barra dele vem vazia e sem volume
        out.append({'d': dia, 'c': p, 'h': p, 'l': p, 'v': 0})
    if out and dia == out[-1]['d']:
        b = out[-1]
        b.update(c=p, h=max(b['h'], m.get('regularMarketDayHigh') or 0, p), l=min(b['l'], m.get('regularMarketDayLow') or 1e18, p),
                 v=max(b['v'], m.get('regularMarketVolume') or 0))
    return out


def proventos(res, desde):
    """Soma dos proventos por ação com data ex a partir de `desde` (o Yahoo já ajusta por desdobramento)."""
    ev = ((res.get('events') or {}).get('dividends') or {}).values()
    return round(sum(e.get('amount') or 0 for e in ev if datetime.fromtimestamp(e['date'], BRT).date().isoformat() >= desde), 4)


def resumir(bs, div=None):
    """Uma ação: p preço, d/s/m variação em % no dia, em 5 e em 21 pregões, v volume do dia (ações; None quando a fonte ainda não deu), vm média dos 20 pregões
    anteriores, x/n máxima e mínima de um ano, h dia do último negócio, div proventos por ação em 12 meses (R$)."""
    if len(bs) < 2:
        return None
    u = bs[-1]
    var = lambda k: round((u['c'] / bs[-1 - k]['c'] - 1) * 100, 2) if len(bs) > k and bs[-1 - k]['c'] else None
    ant = [b['v'] for b in bs[-1 - VOLUME:-1]]
    r = {'p': round(u['c'], 2), 'd': var(1), 's': var(SEMANA), 'm': var(MES), 'v': int(u['v']) or None,
         'vm': int(sum(ant) / len(ant)) if len(ant) == VOLUME else None, 'x': round(max(b['h'] for b in bs), 2), 'n': round(min(b['l'] for b in bs), 2), 'h': u['d']}
    if div is not None:
        r['div'] = div
    return r


def baixar(tk):
    erro = None
    for host in ('query2', 'query1'):
        try:
            url = f'https://{host}.finance.yahoo.com/v8/finance/chart/{tk}.SA?interval=1d&range=1y&events=div'
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                return json.load(r)['chart']['result'][0]
        except Exception as e:
            erro = e
            if getattr(e, 'code', None) == 404:
                break
            time.sleep(0.5)
    raise erro


def nomes():
    n = {}
    for e in ler('fundamentos/resumo.json').get('empresas') or []:
        limpo = re.sub(r'\s+(S\.?/?A\.?|S/A)$', '', e['nome'], flags=re.I).strip()
        for t in e.get('tks') or [e['tk']]:
            n[t] = limpo
    for t, x in (ler('busca.json').get('acoes') or []):
        if x and x != t:
            n[t] = re.sub(r'\s+(ON|PN[A-C]?|unit)$', '', re.sub(r'\s*\(.*?\)', '', x), flags=re.I)
    return n


def empresas(acoes, cat):
    """Quadro do filtro: uma linha por empresa com balanço. l = lucro dos 8 últimos trimestres (R$ mi); cr = lucro de 12 meses contra o
    último ano fechado, em %; al = dívida líquida ÷ EBITDA (None em banco e seguradora, ou sem geração de caixa)."""
    out, nome = [], nomes()
    for e in ler('fundamentos/resumo.json').get('empresas') or []:
        tks = [t for t in (e.get('tks') or [e['tk']]) if t in acoes]
        d = ler(f"fundamentos/{e['tk']}.json")
        if not tks or not d.get('anual') or not d.get('trimestral'):
            continue
        tks.sort(key=lambda t: -(acoes[t].get('vm') or 0) * acoes[t]['p'])
        ano, ttm = d['anual'][-1], (d.get('ttm') or {}).get('lucro')
        base = ano.get('lucro')
        out.append({'tk': tks[0], 'tks': tks, 'n': nome.get(tks[0]) or e['nome'], 's': setor(tks[0], e.get('setor'), cat), 'mc': e.get('mcap'),
                    'l': [None if q.get('lucro') is None else round(q['lucro'] / 1e6, 1) for q in d['trimestral'][-8:]], 'tr': d['trimestral'][-1]['fim'],
                    'ano': ano['ano'], 'cr': round((ttm / base - 1) * 100, 1) if base and base > 0 and ttm is not None else None, 'lu': None if ttm is None else round(ttm / 1e6, 1),
                    'fin': bool(e.get('fin')), 'al': None if e.get('fin') or not (e.get('ebitda') or 0) > 0 else e.get('dlebitda')})
    return out


def main():
    cat, resumo, amp = catalogo(), ler('fundamentos/resumo.json').get('empresas') or [], ler('amplitude.json')
    cvm = {t: e.get('setor') for e in resumo for t in (e.get('tks') or [e['tk']])}
    lista = list(dict.fromkeys([*cvm, *(amp.get('carteira') or []), *cat]))
    velho = ler('bolsa-todas.json').get('acoes') or {}
    hoje = datetime.now(BRT).date()
    desde, vivo = (hoje - timedelta(days=365)).isoformat(), (hoje - timedelta(days=12)).isoformat()
    b3 = ler('acoes-proventos.json').get('acoes') or {}

    def uma(tk):
        try:
            res = baixar(tk)
            div = round(sum(x['valor'] for x in b3[tk] if desde <= x['com'] <= hoje.isoformat()), 4) if tk in b3 else proventos(res, desde)
            return tk, resumir(barras(res), div), None
        except Exception as e:
            return tk, None, f'{e.__class__.__name__}: {e}'

    acoes, falhas = {}, []
    with ThreadPoolExecutor(4) as ex:
        for tk, r, erro in ex.map(uma, lista):
            r = r or (velho.get(tk) if erro and '404' not in erro else None)
            if r and r['h'] >= vivo:   # sem negócio há mais de 12 dias: fora
                acoes[tk] = dict(r, st=setor(tk, cvm.get(tk), cat))
            if erro:
                falhas.append(f'{tk} ({erro})')
    print(f'{len(acoes)} de {len(lista)} ações com negócio recente; {len(falhas)} falhas: ' + '; '.join(falhas)[:1500])
    if len(acoes) < 200:
        print('::error::poucas ações lidas; o arquivo anterior fica')
        sys.exit(1)
    emp = empresas(acoes, cat)
    gravar('bolsa-todas.json', {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'pregao': max(a['h'] for a in acoes.values()),
                                'fonte': 'Yahoo Finance (barras diárias), B3 (proventos) e CVM (balanços)', 'acoes': acoes, 'empresas': emp})
    print(f'{len(emp)} empresas no filtro')


if __name__ == '__main__':
    main()
