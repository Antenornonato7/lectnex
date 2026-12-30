"""Medidas das ações da B3 para o Lectnex PRO (Mapa da bolsa, Movimentos do dia, Página da ação e Filtro).

Grava data/medidas.json: por ação, o preço, a variação (dia, semana, mês, 3 meses, 6 meses e ano), a faixa do ano, a distância
das médias de 50 e 200 pregões, o IFR de 14 dias, o volume contra a média de 20 pregões e uma linha curta de 3 meses.
Entram as ações da carteira do Ibovespa e as empresas com negócio médio de R$ 1 milhão ou mais por dia (data/fundamentos/resumo.json).

Variação sem o degrau do provento: no dia em que a ação passa a ser negociada sem direito ao dividendo, o preço cai junto e isso não é queda.
O fechamento anterior é ajustado pelo provento da B3 (data/acoes-proventos.json): o dividendo inteiro e o JCP já sem o imposto de
17,5% retido na fonte, que é como o fechamento ajustado sai (conferido com BBDC4, RENT3 e VIVT3 em 29/12/2026).
Preço, máximas, mínimas, médias e IFR usam o preço de tela, sem ajuste.

Também grava data/manchetes-acoes.json: as últimas manchetes de cada ação, tiradas de data/manchetes.json.

Fonte: Yahoo Finance (barras diárias, atraso de ~15 min) e carteira do Ibovespa publicada pela B3.
Roda junto com o Termômetro da bolsa (amplitude.yml), de hora em hora no pregão. Só biblioteca padrão do Python.
"""
import json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from amplitude import BRT, RAIZ, carteira, get   # noqa: E402

SAIDA = os.path.join(RAIZ, 'data', 'medidas.json')
LIQ_MIN = 1e6
JCP_LIQUIDO = 0.825


def ler(nome):
    try:
        return json.load(open(os.path.join(RAIZ, 'data', nome), encoding='utf-8'))
    except Exception:
        return {}


def barras(tk):
    """[(data, abre, máx, mín, fecha, volume)] do último ano, com a última cotação valendo como fechamento do dia dela."""
    for tentativa in range(3):
        try:
            r = get(f'https://query{2 - tentativa % 2}.finance.yahoo.com/v8/finance/chart/{tk}.SA?interval=1d&range=1y', 15)['chart']['result'][0]
            break
        except Exception:
            if tentativa == 2:
                raise
            time.sleep(1 + tentativa)
    q, m, out = r['indicators']['quote'][0], r.get('meta') or {}, []
    dia = lambda t: datetime.fromtimestamp(t, BRT).date().isoformat()
    for t, o, h, l, c, v in zip(r.get('timestamp') or [], q['open'], q['high'], q['low'], q['close'], q['volume']):
        if c is None:
            continue
        b = (dia(t), o or c, h or c, l or c, c, v or 0)
        if out and out[-1][0] == b[0]:
            out[-1] = b
        else:
            out.append(b)
    p, t = m.get('regularMarketPrice'), m.get('regularMarketTime')
    if p and t and out and dia(t) >= out[-1][0]:
        d = dia(t)
        a = out.pop() if out[-1][0] == d else (d, None, p, p, p, 0)
        out.append((d, a[1] or p, max(a[2], p, m.get('regularMarketDayHigh') or 0), min(a[3], p, m.get('regularMarketDayLow') or 1e18),
                    p, m.get('regularMarketVolume') or a[5]))
    return out


def ajustar(bs, proventos):
    """Fechamentos descontados dos proventos que saíram depois deles (só para calcular variação)."""
    aj = [b[4] for b in bs]
    por_dia = {}
    for p in proventos or []:
        if p.get('com') and p.get('valor'):
            por_dia[p['com']] = por_dia.get(p['com'], 0) + p['valor'] * (JCP_LIQUIDO if p.get('tipo') == 'jcp' else 1)
    for com, v in por_dia.items():
        i = max((j for j, b in enumerate(bs) if b[0] <= com), default=-1)
        if 0 <= i < len(bs) - 1 and v < bs[i][4]:
            f = 1 - v / bs[i][4]
            aj = [x * f if j <= i else x for j, x in enumerate(aj)]
    return aj


def ifr(c, n=14):
    """Índice de força relativa de Wilder."""
    if len(c) <= n + 1:
        return None
    d = [c[i] - c[i - 1] for i in range(1, len(c))]
    g, p = sum(max(0, x) for x in d[:n]) / n, sum(max(0, -x) for x in d[:n]) / n
    for x in d[n:]:
        g, p = (g * (n - 1) + max(0, x)) / n, (p * (n - 1) + max(0, -x)) / n
    return 100 if p == 0 else round(100 - 100 / (1 + g / p))


def medir(bs, proventos=None):
    c, aj, p = [b[4] for b in bs], ajustar(bs, proventos), bs[-1][4]
    var = lambda n: round((p / aj[-1 - n] - 1) * 100, 2) if len(aj) > n else None
    media = lambda n: round((p / (sum(c[-n:]) / n) - 1) * 100, 1) if len(c) >= n else None
    ant = [b[5] for b in bs[-21:-1] if b[5]]
    mx, mn = max(b[2] for b in bs), min(b[3] for b in bs)
    ano = [i for i, b in enumerate(bs) if b[0] <= f'{int(bs[-1][0][:4]) - 1}{bs[-1][0][4:]}']
    return {'d': bs[-1][0], 'p': round(p, 2), 'a': round(bs[-1][1], 2), 'h': round(bs[-1][2], 2), 'l': round(bs[-1][3], 2), 'ant': round(aj[-2], 4) if len(aj) > 1 else None,
            'd1': var(1), 's1': var(5), 'm1': var(21), 'm3': var(63), 'm6': var(126), 'a1': round((p / aj[ano[-1] if ano else 0] - 1) * 100, 2) if len(bs) > 200 else None,
            'mx': round(mx, 2), 'mn': round(mn, 2), 'mm50': media(50), 'mm200': media(200), 'ifr': ifr(c),
            'vol': bs[-1][5] or None, 'vr': round(bs[-1][5] / (sum(ant) / len(ant)), 2) if len(ant) >= 10 and bs[-1][5] else None,
            'sp': [round(x, 2) for x in c[-64::3]]}


def manchetes(itens, por=8, trocas=(('EMBR3', 'EMBJ3'),)):
    """As manchetes mais novas de cada ação (campo 'tk' do robô das notícias), num arquivo pequeno para a Página da ação."""
    out, novo = {}, dict(trocas)
    for x in reversed(itens or []):
        for t in dict.fromkeys(novo.get(t, t) for t in x.get('tk') or []):
            l = out.setdefault(t, [])
            if len(l) < por and not any(y['t'][:34].lower() == x['t'][:34].lower() for y in l):
                l.append({k: x.get(k) for k in ('d', 'h', 't', 'f', 'u')})
    return out


def main():
    antigo, prov = ler('medidas.json'), ler('acoes-proventos.json').get('acoes') or {}
    emp = ler('fundamentos/resumo.json').get('empresas') or []
    try:
        ibov, data, pesos = carteira(200)
        pesos = {x['tk']: x['part'] for x in pesos}
    except Exception as e:
        print(f'::warning title=Carteira do Ibovespa::{e} (usando a última conhecida)')
        pesos, data = {t: a['pt'] for t, a in (antigo.get('acoes') or {}).items() if a.get('pt')}, antigo.get('carteira_data')
        ibov = list(pesos)
    tks = list(dict.fromkeys(ibov + [e['tk'] for e in emp if (e.get('liq') or 0) >= LIQ_MIN]))
    if not tks:
        print('::error::sem lista de ações; mantendo o arquivo anterior')
        sys.exit(1)

    # de madrugada o Yahoo zera o volume do último pregão: vale o que o robô das cotações guardou no mesmo dia
    cot = ler('cotacoes.json')
    vols = {x['ticker']: x['vol'] for x in cot.get('mapa') or [] if x.get('vol')}

    def um(tk):
        try:
            bs = barras(tk)
            if not bs[-1][5] and vols.get(tk) and str(cot.get('mapa_em'))[:10] == bs[-1][0]:
                bs[-1] = bs[-1][:5] + (vols[tk],)
            return tk, medir(bs, prov.get(tk)) if len(bs) >= 30 else None
        except Exception as e:
            print(f'::warning title=Medidas::{tk}: {e}')
            return tk, None
    with ThreadPoolExecutor(8) as ex:
        res = {t: m for t, m in ex.map(um, tks) if m}
    if len(res) < 0.8 * len(tks):
        print(f'::error::só {len(res)} de {len(tks)} ações; mantendo o arquivo anterior')
        sys.exit(1)
    dias = {}
    for m in res.values():
        dias[m['d']] = dias.get(m['d'], 0) + 1
    ref = max(d for d, n in dias.items() if n >= 0.5 * len(res))
    # papel sem negócio no pregão de referência fica de fora: a variação dele seria de outro dia
    acoes = {t: dict(m, **({'pt': pesos[t]} if pesos.get(t) else {})) for t, m in sorted(res.items()) if m['d'] >= ref}
    for a in acoes.values():
        a.pop('d', None)
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'pregao': ref, 'carteira_data': data,
           'fonte': 'Yahoo Finance, barras diárias (atraso de ~15 min); peso no Ibovespa: B3; proventos: B3',
           'sem_dados': sorted(set(tks) - set(acoes)), 'acoes': acoes}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    mj = ler('manchetes.json')
    if mj.get('itens'):
        json.dump({'gerado_em': mj.get('gerado_em'), 'acoes': manchetes(mj['itens'])}, open(SAIDA.replace('medidas', 'manchetes-acoes'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"{ref}: {len(acoes)} ações, {sum(1 for a in acoes.values() if a.get('pt'))} do Ibovespa, "
          f"{sum(1 for a in acoes.values() if a.get('vr'))} com volume; sem dados: {', '.join(out['sem_dados']) or 'nenhuma'}")


if __name__ == '__main__':
    main()
