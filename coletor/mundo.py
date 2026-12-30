"""Mundo agora (futuros.html): as cinco maiores bolsas do mundo e o Ibovespa, lado a lado.

Dois arquivos:
- mundo.json (o dia): barras de 5 min da última sessão de cada bolsa. coletor/noticias.py chama rodar() no laço das notícias (6h às
  23h59) e publica no branch 'ao-vivo', que o site lê; a cópia em data/ na main é a reserva, atualizada a cada ~30 min.
- data/mundo-ano.json (o passado): um ano de fechamentos e os últimos 5 pregões em barras de 1 hora. Uma vez por dia, no fechamento:
  python3 coletor/mundo.py --ano
Fonte: Yahoo Finance. Bolsa que falhar mantém o que já estava gravado; o horário da leitura vai junto e aparece na tela.
Os índices: Nasdaq Composto, NYSE Composto, SSE Composto (Xangai), Nikkei 225 (Tóquio), Euronext 100 e Ibovespa.
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

BRT = dt.timezone(dt.timedelta(hours=-3))
SAIDA, SAIDA_ANO = 'data/mundo.json', 'data/mundo-ano.json'
# id: (símbolo no Yahoo, fuso, abre, fecha) no horário local da bolsa. O nome que aparece na tela fica em assets/lectnex-winwdo.js.
BOLSAS = {
    'toquio': ('^N225', 'Asia/Tokyo', (9, 0), (15, 30)),
    'xangai': ('000001.SS', 'Asia/Shanghai', (9, 30), (15, 0)),
    'euronext': ('^N100', 'Europe/Paris', (9, 0), (17, 30)),
    'ibov': ('^BVSP', 'America/Sao_Paulo', (10, 0), (17, 55)),
    'nyse': ('^NYA', 'America/New_York', (9, 30), (16, 0)),
    'nasdaq': ('^IXIC', 'America/New_York', (9, 30), (16, 0)),
}


def baixar(sym, params):
    ua = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', 'Accept': 'application/json'}
    erro = None
    for host in ('query2', 'query1'):
        try:
            url = f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?{params}'
            with urllib.request.urlopen(urllib.request.Request(url, headers=ua), timeout=20) as r:
                return json.loads(r.read())['chart']['result'][0]
        except Exception as e:
            erro = e
    raise erro


def b3_fecha(dia):
    """Fechamento do pregão à vista: 17h55 quando os EUA estão no horário de inverno, 17h no de verão (a B3 acompanha Nova York)."""
    inverno = dt.datetime(dia.year, dia.month, dia.day, 12, tzinfo=ZoneInfo('America/New_York')).utcoffset() == dt.timedelta(hours=-5)
    return (17, 55) if inverno else (17, 0)


def sessao(bid, res):
    """Última sessão da bolsa: abertura, fechamento, valor anterior e pontos [minutos desde a abertura, valor]."""
    _, tz, abre, fecha = BOLSAS[bid]
    z = ZoneInfo(tz)
    q = res['indicators']['quote'][0].get('close') or []
    pts = [(t, c) for t, c in zip(res.get('timestamp') or [], q) if c]
    if not pts:
        raise ValueError('sem barras')
    dia = dt.datetime.fromtimestamp(pts[-1][0], z).date()
    if bid == 'ibov':
        fecha = b3_fecha(dia)
    a = int(dt.datetime(dia.year, dia.month, dia.day, *abre, tzinfo=z).timestamp())
    f = int(dt.datetime(dia.year, dia.month, dia.day, *fecha, tzinfo=z).timestamp())
    m = res['meta']
    # O último valor vai na hora certa dele. No Ibovespa isso importa: o Yahoo para nas barras das 16h55 e entrega o fechamento oficial
    # numa barra marcada 17h, mas de novembro a março o pregão vai até 17h55. O site desenha esse trecho sem barras em tracejado.
    preco, hora = m.get('regularMarketPrice') or pts[-1][1], m.get('regularMarketTime') or pts[-1][0]
    pts = [(t, c) for t, c in pts if a <= t < f and not (bid == 'ibov' and t >= hora_ibov(dia, z))]
    hora = min(hora, f)
    if hora >= a and (not pts or hora > pts[-1][0]):
        pts.append((hora, preco))
    if not pts:
        raise ValueError('sem barras na sessão')
    ant = m.get('chartPreviousClose') or m.get('previousClose')
    if not ant:
        raise ValueError('sem fechamento anterior')
    return {'dia': dia.isoformat(), 'abre': a, 'fecha': f, 'anterior': round(ant, 2), 'preco': round(pts[-1][1], 2),
            'pontos': [[round((t - a) / 60), round(c, 2)] for t, c in pts]}


def hora_ibov(dia, z):
    return int(dt.datetime(dia.year, dia.month, dia.day, 17, 0, tzinfo=z).timestamp())


def ler(p):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return {}


def gravar(p, d):
    os.makedirs(os.path.dirname(p) or '.', exist_ok=True)
    json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


ULTIMA = 0


def rodar(saida=SAIDA, espera=270):
    """Lê o dia das seis bolsas. No laço das notícias (a cada 2,5 min) só roda de novo depois de `espera` segundos. True se gravou."""
    global ULTIMA
    if time.time() - ULTIMA < espera:
        return False
    ULTIMA = time.time()
    novo, ok = dict(ler(saida).get('bolsas') or {}), 0
    for bid, (sym, *_r) in BOLSAS.items():
        try:
            novo[bid] = dict(sessao(bid, baixar(sym, 'interval=5m&range=1d')), lido=int(time.time()))
            ok += 1
        except Exception as e:
            print(f'::warning::Mundo agora: {bid} indisponível ({e.__class__.__name__}: {e})')
    if not ok:
        return False
    gravar(saida, {'atualizado_em': dt.datetime.now(BRT).isoformat(timespec='seconds'), 'bolsas': novo})
    print(f'Mundo agora: {ok} de {len(BOLSAS)} bolsas lidas.')
    return True


def ano(saida=SAIDA_ANO):
    """Um ano de fechamentos [data, valor] e os últimos 5 pregões em barras de 1 hora [segundos, valor]."""
    novo, ok = dict(ler(saida).get('bolsas') or {}), 0
    for bid, (sym, tz, _, fecha) in BOLSAS.items():
        z = ZoneInfo(tz)
        try:
            r = baixar(sym, 'interval=1d&range=1y')
            dias, agora = {}, dt.datetime.now(z)
            for t, c in zip(r['timestamp'], r['indicators']['quote'][0]['close']):
                d = dt.datetime.fromtimestamp(t, z).date()
                f = b3_fecha(d) if bid == 'ibov' else fecha
                if c and dt.datetime(d.year, d.month, d.day, *f, tzinfo=z) <= agora:  # a sessão em andamento vem do mundo.json
                    dias[d.isoformat()] = round(c, 2)
            h = baixar(sym, 'interval=60m&range=5d')
            horas = [[t, round(c, 2)] for t, c in zip(h['timestamp'], h['indicators']['quote'][0]['close']) if c]
            novo[bid] = {'dias': sorted(dias.items()), 'horas': horas, 'horas_anterior': round(h['meta'].get('chartPreviousClose') or 0, 2) or None}
            ok += 1
        except Exception as e:
            print(f'::warning::Mundo agora, um ano: {bid} indisponível ({e.__class__.__name__}: {e})')
    if ok:
        gravar(saida, {'atualizado_em': dt.datetime.now(BRT).isoformat(timespec='seconds'), 'bolsas': novo})
    print(f'Mundo agora, um ano: {ok} de {len(BOLSAS)} bolsas lidas.')
    return ok


if __name__ == '__main__':
    sys.exit(0 if (ano() if '--ano' in sys.argv else rodar()) else 1)
