"""Coleta cotações (atraso ~15–30 min) do Ibovespa e das ações de maior peso.

Fontes (02/12/2026): preço pelo Yahoo Finance (gráfico v8, sem chave); a brapi gratuita fica de reserva para o preço
e é usada para o valor de mercado (tamanho dos quadrados do mapa de calor) só UMA vez por dia, guardado em 'mcap'.
Motivo: o plano grátis da brapi passou a recusar (HTTP 429) e o Ibovespa ficou parado de 27/11 a 01/12.

Grava data/cotacoes.json, lido pela faixa "B3" e pelo mapa de calor do Mercado Hoje.
Roda no GitHub Actions a cada 30 minutos durante o pregão (workflow "Cotações B3").
Uso local: BRAPI_TOKEN=... python3 coletor/cotacoes.py
Só biblioteca padrão do Python.
"""
import json, os, sys, time, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta

TOKEN = os.environ.get('BRAPI_TOKEN', '')
# Ibovespa + 10 ações de maior peso no índice (ordem de exibição)
ATIVOS = [('^BVSP', 'Ibovespa'), ('PETR4', 'Petrobras'), ('VALE3', 'Vale'), ('ITUB4', 'Itaú'), ('BBDC4', 'Bradesco'),
          ('BBAS3', 'Banco do Brasil'), ('B3SA3', 'B3'), ('AXIA3', 'Axia (ex-Eletrobras)'), ('WEGE3', 'WEG'), ('ABEV3', 'Ambev'), ('PRIO3', 'PRIO')]
# Mapa de calor: ações líquidas do Ibovespa agrupadas por setor (o tamanho vem do valor de mercado informado pela brapi).
# Coletado de hora em hora (rodadas com minuto < 30); as 10 da faixa acima são reaproveitadas.
SETORES = {
    'Petróleo e gás': ['PETR4', 'PRIO3', 'VBBR3', 'UGPA3', 'CSAN3'],
    'Mineração e siderurgia': ['VALE3', 'GGBR4', 'CMIN3'],
    'Bancos e financeiro': ['ITUB4', 'BBDC4', 'BBAS3', 'ITSA4', 'BPAC11', 'B3SA3', 'BBSE3', 'CXSE3'],
    'Energia e saneamento': ['AXIA3', 'SBSP3', 'EQTL3', 'CMIG4', 'ENEV3'],
    'Consumo e varejo': ['ABEV3', 'LREN3', 'MGLU3', 'ASAI3', 'RADL3'],
    'Indústria e serviços': ['WEGE3', 'RENT3', 'TOTS3'],
    'Saúde': ['RDOR3', 'HAPV3'],
    'Papel e celulose': ['SUZB3', 'KLBN11'],
    'Telecom': ['VIVT3', 'TIMS3'],
}
BRT = timezone(timedelta(hours=-3))
SAIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'cotacoes.json')


def cotar(ticker):
    q = f'?token={urllib.parse.quote(TOKEN)}' if TOKEN else ''
    url = f'https://brapi.dev/api/quote/{urllib.parse.quote(ticker)}{q}'
    req = urllib.request.Request(url, headers={'User-Agent': 'lectnex-coletor/1.0'})
    with urllib.request.urlopen(req, timeout=20) as r:
        j = json.load(r)
    x = (j.get('results') or [{}])[0]
    preco, pct = x.get('regularMarketPrice'), x.get('regularMarketChangePercent')
    if preco is None:
        raise ValueError('sem preço')
    t = x.get('regularMarketTime')
    mc = x.get('marketCap')
    return {'preco': round(float(preco), 2), 'var_pct': None if pct is None else round(float(pct), 2), 'hora': t,
            'mcap': None if mc in (None, 0) else float(mc), 'nome_longo': x.get('shortName') or x.get('longName')}


def cotar_yahoo(ticker):
    """Reserva quando a brapi recusa (HTTP 429 no plano gratuito): gráfico do Yahoo, mesmo atraso de ~15–30 min."""
    sym = ticker if ticker.startswith('^') else ticker + '.SA'
    erro = None
    for host in ('query2', 'query1'):
        try:
            req = urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?interval=5m&range=1d',
                                         headers={'User-Agent': 'Mozilla/5.0 (lectnex-coletor)'})
            with urllib.request.urlopen(req, timeout=20) as r:
                m = json.load(r)['chart']['result'][0]['meta']
            preco = m.get('regularMarketPrice')
            if preco is None:
                raise ValueError('sem preço')
            ant = m.get('previousClose') or m.get('chartPreviousClose')
            t = m.get('regularMarketTime')
            hora = datetime.fromtimestamp(t, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z') if t else None
            return {'preco': round(float(preco), 2), 'var_pct': round((float(preco) / float(ant) - 1) * 100, 2) if ant else None,
                    'hora': hora, 'mcap': None, 'nome_longo': m.get('shortName') or m.get('longName')}
        except Exception as e:
            erro = e
    raise erro


def preco(tk):
    """Preço: Yahoo primeiro; se falhar, brapi. Devolve (dados, fonte)."""
    try:
        return cotar_yahoo(tk), 'yahoo'
    except Exception as e1:
        try:
            return cotar(tk), 'brapi'
        except Exception as e2:
            raise RuntimeError(f'Yahoo: {e1} | brapi: {e2}')


def valores_de_mercado(antigo, tickers):
    """Valor de mercado (só para o tamanho no mapa): brapi uma vez por dia; nos outros horários, o guardado."""
    hoje = datetime.now(BRT).date().isoformat()
    mc = dict(antigo.get('mcap') or {})
    for m in antigo.get('mapa') or []:          # migração: arquivos antigos só tinham o mcap dentro do mapa
        if m.get('mcap'):
            mc.setdefault(m['ticker'], m['mcap'])
    if 'ELET3' in mc:                            # Eletrobras virou Axia (AXIA3) em 10/11/2025
        mc.setdefault('AXIA3', mc['ELET3'])
    faltam = [t for t in tickers if not mc.get(t)]
    if antigo.get('mcap_em') == hoje and not faltam:
        return mc, antigo.get('mcap_em'), 0
    alvo = tickers if antigo.get('mcap_em') != hoje else faltam
    novos = 0
    for tk in alvo:
        try:
            v = cotar(tk).get('mcap')
            if v:
                mc[tk] = v; novos += 1
        except Exception as e:
            print(f'valor de mercado de {tk} pela brapi falhou ({e}); mantido o anterior')
        time.sleep(0.5)
    return mc, (hoje if novos else antigo.get('mcap_em')), novos


def main():
    antigo_full = {}
    try:
        antigo_full = json.load(open(SAIDA, encoding='utf-8'))
    except Exception:
        pass
    antigo = {i['ticker']: i for i in antigo_full.get('itens', [])}
    if 'ELET3' in antigo:
        antigo.setdefault('AXIA3', dict(antigo['ELET3'], ticker='AXIA3', nome='Axia (ex-Eletrobras)'))
    itens, falhas, fontes = [], [], {'yahoo': 0, 'brapi': 0}
    cache = {}
    for tk, nome in ATIVOS:
        nome_tk = 'IBOV' if tk == '^BVSP' else tk
        try:
            d, f = preco(tk)
            fontes[f] += 1
            cache[tk] = d
            itens.append({'ticker': nome_tk, 'nome': nome, **{k: v for k, v in d.items() if k != 'mcap'}})
        except Exception as e:
            falhas.append(f'{tk}: {e}')
            if nome_tk in antigo:  # mantém o último valor bom
                itens.append(antigo[nome_tk])
        time.sleep(0.3)
    for f in falhas:
        print(f'::warning title=Cotação falhou::{f}')
    if not itens:
        print('::error::nenhuma cotação obtida'); sys.exit(1)
    todos = [t for tks in SETORES.values() for t in tks]
    mc, mcap_em, novos = valores_de_mercado(antigo_full, todos)
    # Mapa de calor (de hora em hora, ou se ainda não existe / for disparo manual)
    mapa = antigo_full.get('mapa') or []
    mapa_em = antigo_full.get('mapa_em')
    if datetime.now(timezone.utc).minute < 30 or not mapa or os.environ.get('FORCAR_MAPA'):
        velho = {m['ticker']: m for m in mapa}
        novo = []
        for setor, tks in SETORES.items():
            for tk in tks:
                try:
                    if tk in cache:
                        d = cache[tk]
                    else:
                        d, f = preco(tk); fontes[f] += 1
                        time.sleep(0.3)
                    novo.append({'ticker': tk, 'setor': setor, 'preco': d['preco'], 'var_pct': d['var_pct'], 'mcap': mc.get(tk)})
                except Exception as e:
                    print(f'::warning title=Mapa: cotação falhou::{tk}: {e}')
                    if tk in velho:
                        novo.append(dict(velho[tk], mcap=mc.get(tk) or velho[tk].get('mcap')))
        if novo:
            mapa, mapa_em = novo, datetime.now(BRT).isoformat(timespec='minutes')
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'Yahoo Finance e brapi.dev (atraso de ~15–30 min)',
           'itens': [{k: v for k, v in i.items() if k not in ('nome_longo', 'mcap')} for i in itens],
           'mapa_em': mapa_em, 'mapa': mapa, 'mcap_em': mcap_em, 'mcap': {t: mc[t] for t in todos if mc.get(t)}}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{len(itens)} cotações gravadas, {len(falhas)} falhas · preço: {fontes["yahoo"]} Yahoo, {fontes["brapi"]} brapi · valor de mercado: {novos} buscado(s) na brapi')


if __name__ == '__main__':
    main()
