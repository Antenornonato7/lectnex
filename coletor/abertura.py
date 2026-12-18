"""Abertura em 1 minuto (home do site, dias de pregão, 7h30–10h30): o exterior de madrugada em data/abertura.json.

Roda às 8h40 de Brasília pelo Relógio (coletor/relogio.py), só em dia de pregão. Para cada mercado guarda o último preço
e a variação sobre o fechamento anterior (Yahoo Finance, barras de 5 min, atraso de ~15 min). Agenda do dia, contratos
vigentes e a frase do Antenor o próprio site monta (calendário, regra de vencimento da B3 e Nota do site no PRO).
Mercado sem dado fica de fora: nada é inventado. Uso: python3 coletor/abertura.py
"""
import datetime as dt
import json
import os
import urllib.parse
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
R = os.path.join(os.path.dirname(__file__), '..')
MERCADOS = [  # (nome no site, símbolo no Yahoo)
    ('S&P 500 futuro', 'ES=F'),
    ('Nasdaq futuro', 'NQ=F'),
    ('Europa (Stoxx 50)', '^STOXX50E'),
    ('Japão (Nikkei)', '^N225'),
    ('China (Xangai)', '000001.SS'),
    ('Petróleo Brent', 'BZ=F'),
    ('Ouro', 'GC=F'),
    ('Dólar global (DXY)', 'DX-Y.NYB'),
]
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', 'Accept': 'application/json'}


def cotacao(sym):
    err = None
    for host in ('query2', 'query1'):
        try:
            u = f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?interval=5m&range=1d'
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20) as r:
                res = json.loads(r.read())['chart']['result'][0]
            m = res['meta']
            fech = [c for c in (res['indicators']['quote'][0].get('close') or []) if c]
            preco = fech[-1] if fech else m.get('regularMarketPrice')
            ant = m.get('chartPreviousClose') or m.get('previousClose')
            if not preco or not ant:
                return None
            t = (res.get('timestamp') or [None])[-1]
            return {'preco': round(preco, 4), 'var': round((preco / ant - 1) * 100, 2), 'quando': dt.datetime.fromtimestamp(t, BRT).isoformat(timespec='minutes') if t else None}
        except Exception as e:
            err = e
    print(f'::warning::Sem cotação de {sym}: {err.__class__.__name__ if err else "vazio"}')
    return None


def main():
    agora = dt.datetime.now(BRT)
    ex = []
    for nome, sym in MERCADOS:
        c = cotacao(sym)
        if c:
            # cotação velha (mais de 20 h) não é "de madrugada": fica de fora
            if c['quando'] and agora - dt.datetime.fromisoformat(c['quando']) > dt.timedelta(hours=20):
                continue
            ex.append({'nome': nome, 'simbolo': sym, **c})
    out = {'data': agora.date().isoformat(), 'gerado_em': agora.isoformat(timespec='minutes'), 'fonte': 'Yahoo Finance (atraso de ~15 min)', 'exterior': ex}
    with open(os.path.join(R, 'data/abertura.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'Abertura: {len(ex)} mercados')


if __name__ == '__main__':
    main()
