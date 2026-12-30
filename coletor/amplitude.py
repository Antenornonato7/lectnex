"""Termômetro da bolsa: amplitude (breadth) das ações da carteira do Ibovespa.

Grava data/amplitude.json, lido pelo bloco "Termômetro da bolsa" do Mercado Hoje:
  - quantas ações do Ibovespa sobem, caem ou ficam estáveis no dia;
  - novas máximas e mínimas de 52 semanas (pela máxima/mínima do dia contra as 52 semanas anteriores);
  - fatia das ações acima da média móvel de 200 e de 50 pregões;
  - histórico diário dessas medidas (recalculado das próprias séries) para o mini gráfico;
  - as 10 ações de maior peso no índice ("pesos"), da mesma carteira do dia da B3: as cinco primeiras abrem a aba Bolsa.

Fontes: composição da carteira teórica do Ibovespa (site da B3, informação pública de composição do índice;
não republicamos cotações da B3) e barras diárias do Yahoo Finance (atraso de ~15 min).
Roda pelo Relógio de hora em hora no pregão. Só biblioteca padrão do Python.
"""
import base64, json, os, sys, time, urllib.request
from datetime import datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'data', 'amplitude.json')
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
ESTAVEL = 0.05   # |variação| abaixo disso (em %) conta como estável
HIST = 60        # pregões no histórico

# Reserva caso a B3 não responda (carteira de set–dez/2026); a lista oficial é lida a cada rodada.
RESERVA = ('ALOS3 ABEV3 ASAI3 AURE3 AXIA3 AZZA3 B3SA3 BBSE3 BBDC3 BBDC4 BRAP4 BBAS3 BRKM5 BRAV3 BPAC11 CXSE3 CEAB3 CMIG4 COGN3 '
           'CPLE3 CSAN3 CPFE3 CMIN3 CURY3 CYRE3 DIRR3 EGIE3 EMBR3 ENEV3 ENGI11 EQTL3 FLRY3 GGBR4 GOAU4 HAPV3 HYPE3 IGTI11 '
           'IRBR3 ISAE4 ITSA4 ITUB4 KLBN11 LREN3 MGLU3 POMO4 MBRF3 MOTV3 MRVE3 MULT3 NATU3 PETR3 PETR4 RECV3 PRIO3 PSSA3 '
           'RADL3 RAIZ4 RDOR3 RAIL3 SBSP3 SANB11 CSNA3 SLCE3 SMFT3 SUZB3 TAEE11 VIVT3 TIMS3 TOTS3 UGPA3 USIM5 VALE3 VAMO3 '
           'VBBR3 VIVA3 WEGE3 YDUQ3').split()


def get(url, timeout=25):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.load(r)


def carteira(n=10):
    q = base64.b64encode(json.dumps({'language': 'pt-br', 'pageNumber': 1, 'pageSize': 150, 'index': 'IBOV', 'segment': '1'},
                                    separators=(',', ':')).encode()).decode()
    j = get('https://sistemaswebb3-listados.b3.com.br/indexProxy/indexCall/GetPortfolioDay/' + q)
    cods = [r['cod'].strip() for r in j.get('results', []) if r.get('cod')]
    if len(cods) < 50:
        raise ValueError(f'carteira curta ({len(cods)})')
    return cods, (j.get('header') or {}).get('date'), maiores(j.get('results', []), n)


def maiores(linhas, n=10):
    """As n ações de maior peso, do jeito que a B3 publica ('part': '11,159')."""
    out = []
    for r in linhas:
        try:
            p = float(str(r.get('part')).replace('.', '').replace(',', '.'))
        except ValueError:
            continue
        if r.get('cod') and 0 < p < 100:
            out.append({'tk': r['cod'].strip(), 'nome': (r.get('asset') or '').strip(), 'part': round(p, 2)})
    return sorted(out, key=lambda x: -x['part'])[:n]


def serie(tk):
    sym = tk if tk.startswith('^') else tk + '.SA'
    j = get(f'https://query2.finance.yahoo.com/v8/finance/chart/{sym}?interval=1d&range=1y')
    r = j['chart']['result'][0]
    q = r['indicators']['quote'][0]
    barras = []
    for i, ts in enumerate(r.get('timestamp') or []):
        c, h, l = q['close'][i], q['high'][i], q['low'][i]
        if c is None:
            continue
        d = datetime.fromtimestamp(ts, BRT).date().isoformat()
        b = {'d': d, 'c': c, 'h': h if h is not None else c, 'l': l if l is not None else c}
        if barras and barras[-1]['d'] == d:
            barras[-1] = b
        else:
            barras.append(b)
    m = r.get('meta') or {}
    if m.get('regularMarketPrice') and m.get('regularMarketTime') and barras:
        d = datetime.fromtimestamp(m['regularMarketTime'], BRT).date().isoformat()
        if barras[-1]['d'] == d:  # o preço mais recente vale mais que a barra do dia
            barras[-1]['c'] = m['regularMarketPrice']
            barras[-1]['h'] = max(barras[-1]['h'], m.get('regularMarketDayHigh') or 0, m['regularMarketPrice'])
            barras[-1]['l'] = min(barras[-1]['l'], m.get('regularMarketDayLow') or 1e18, m['regularMarketPrice'])
    return barras


def medir(series, dia):
    """Medidas de um dia, com as séries cortadas até ele."""
    sobe = cai = est = 0
    maximas, minimas, acima200, n200, acima50, n50 = [], [], 0, 0, 0, 0
    for tk, bs in series.items():
        idx = next((i for i in range(len(bs) - 1, -1, -1) if bs[i]['d'] == dia), None)
        if idx is None or idx < 1:
            continue
        b, ant = bs[idx], bs[idx - 1]
        v = (b['c'] / ant['c'] - 1) * 100
        if abs(v) < ESTAVEL:
            est += 1
        elif v > 0:
            sobe += 1
        else:
            cai += 1
        janela = bs[max(0, idx - 251):idx]
        if len(janela) >= 200:
            if b['h'] > max(x['h'] for x in janela):
                maximas.append(tk)
            if b['l'] < min(x['l'] for x in janela):
                minimas.append(tk)
        if idx + 1 >= 200:
            n200 += 1
            acima200 += b['c'] > sum(x['c'] for x in bs[idx - 199:idx + 1]) / 200
        if idx + 1 >= 50:
            n50 += 1
            acima50 += b['c'] > sum(x['c'] for x in bs[idx - 49:idx + 1]) / 50
    return {'sobem': sobe, 'caem': cai, 'estaveis': est, 'total': sobe + cai + est,
            'maximas': sorted(maximas), 'minimas': sorted(minimas),
            'acima_mm200': acima200, 'com_mm200': n200, 'acima_mm50': acima50, 'com_mm50': n50}


def main():
    antigo = {}
    try:
        antigo = json.load(open(SAIDA, encoding='utf-8'))
    except Exception:
        pass
    try:
        cods, cart_data, pesos = carteira()
    except Exception as e:
        print(f'::warning title=Carteira do Ibovespa::{e} (usando a última conhecida)')
        cods, cart_data, pesos = antigo.get('carteira') or RESERVA, antigo.get('carteira_data'), []
    hoje = datetime.now(BRT).date()
    series, falhas = {}, []
    for tk in cods:
        try:
            bs = serie(tk)
            # papel sem negócio há mais de 7 dias (renomeado, suspenso) fica de fora
            if bs and (hoje - datetime.fromisoformat(bs[-1]['d']).date()).days <= 7:
                series[tk] = bs
            else:
                falhas.append(f'{tk}: sem barra recente')
        except Exception as e:
            falhas.append(f'{tk}: {e}')
        time.sleep(0.25)
    for f in falhas:
        print(f'::warning title=Amplitude::{f}')
    if len(series) < 0.8 * len(cods):
        print(f'::error::só {len(series)} de {len(cods)} séries; mantendo o arquivo anterior')
        sys.exit(1)
    # dia de referência: o mais recente presente na maioria das séries
    dias = {}
    for bs in series.values():
        for b in bs[-HIST - 1:]:
            dias[b['d']] = dias.get(b['d'], 0) + 1
    validos = sorted(d for d, n in dias.items() if n >= 0.8 * len(series))
    ref = validos[-1]
    atual = medir(series, ref)
    hist = []
    for d in validos[-HIST:]:
        m = medir(series, d)
        if m['total']:
            hist.append({'d': d, 'sobem': m['sobem'], 'caem': m['caem'], 'total': m['total'],
                         'max': len(m['maximas']), 'min': len(m['minimas']),
                         'mm200': round(100 * m['acima_mm200'] / m['com_mm200'], 1) if m['com_mm200'] else None})
    ibov_var = None
    try:  # variação do Ibovespa no mesmo dia, para o alerta de amplitude (coletor/alerta_amplitude.py)
        ib = serie('^BVSP')
        if len(ib) >= 2 and ib[-1]['d'] == ref:
            ibov_var = round((ib[-1]['c'] / ib[-2]['c'] - 1) * 100, 2)
    except Exception as e:
        print(f'::warning title=Ibovespa::{e}')
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'pregao': ref,
           'fonte': 'Carteira do Ibovespa (B3) · barras diárias Yahoo Finance, atraso ~15 min',
           'carteira_data': cart_data, 'pesos': pesos if len(pesos) >= 5 else antigo.get('pesos') or [], 'carteira': cods, 'sem_dados': sorted(set(cods) - set(series)),
           **atual, 'ibov_var': ibov_var, 'historico': hist,
           'nota': 'Histórico calculado com a carteira atual do índice (as trocas de carteira não são refeitas para trás).'}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f"{ref}: {atual['sobem']} sobem, {atual['caem']} caem, {atual['estaveis']} estáveis · "
          f"máx {len(atual['maximas'])} mín {len(atual['minimas'])} · >MM200 {atual['acima_mm200']}/{atual['com_mm200']}")


if __name__ == '__main__':
    main()
