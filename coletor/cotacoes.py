"""Coleta cotações (com 15 min de atraso na fonte) do Ibovespa e das ações de maior peso.

Fontes (02/12/2026): preço pelo Yahoo Finance (gráfico v8, sem chave); a brapi gratuita fica de reserva para o preço
e é usada para o valor de mercado (tamanho dos quadrados do mapa de calor) só UMA vez por dia, guardado em 'mcap'.
Motivo: o plano grátis da brapi passou a recusar (HTTP 429) e o Ibovespa ficou parado de 27/11 a 01/12.

Segurança (20/12/2026): o token da brapi vem SÓ do Secret BRAPI_TOKEN do GitHub (nunca no código nem no navegador).
Sem o Secret, a brapi simplesmente não é usada. O valor de mercado vem primeiro de data/fundamentos/resumo.json
(CVM × cotação, coletor de fundamentos) e a brapi só completa o que faltar.
Também grava faixa de 52 semanas e volume (vêm no mesmo pedido ao Yahoo, sem custo extra) e cota as ações do
catálogo do Raio-X (acoes.html) que não estão no mapa, para a página não precisar falar com a brapi.

Ritmo (30/12/2026): todas as ações são cotadas a cada rodada, de 15 em 15 min no pregão (workflow "Cotações B3"). Antes a faixa saía a
cada 30 min e as outras 41 de hora em hora. A cada rodada o workflow manda os dois arquivos para o branch 'ao-vivo' (coletor/ao_vivo.py),
que o site lê sem esperar a publicação; a cópia em data/ na main é a reserva.
15 min não é acaso: é o intervalo da foto com atraso ("Atraso Snapshot") na política de market data da B3. Não encurte sem ler
docs/atraso-dos-dados.md. A brapi (plano grátis, já estourou uma vez) só entra de reserva na primeira rodada de cada hora.

Grava data/cotacoes.json, lido pela home, pela busca e pela Bolsa.
Uso local: BRAPI_TOKEN=... python3 coletor/cotacoes.py
Só biblioteca padrão do Python.
"""
import json, os, re, sys, time, urllib.request, urllib.parse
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
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'data', 'cotacoes.json')
RESUMO = os.path.join(RAIZ, 'data', 'fundamentos', 'resumo.json')
AMPLITUDE = os.path.join(RAIZ, 'data', 'amplitude.json')


def cinco_maiores():
    """As cinco ações de maior peso no Ibovespa (coletor/amplitude.py lê a carteira do dia na B3). Abrem a aba Bolsa,
    então são cotadas a cada rodada, com o gráfico do dia, mesmo quando não estão na faixa (ex.: PETR3)."""
    try:
        return [p['tk'] for p in json.load(open(AMPLITUDE, encoding='utf-8')).get('pesos') or []][:5]
    except Exception:
        return []


def catalogo_raio_x():
    """Tickers do catálogo do Raio-X da Ação (const CATALOG em acoes.html): uma lista só, mantida na página."""
    try:
        s = open(os.path.join(RAIZ, 'acoes.html'), encoding='utf-8').read()
        bloco = s[s.index('const CATALOG'):]
        bloco = bloco[:bloco.index('].map')]
        return list(dict.fromkeys(re.findall(r"\['([A-Z][A-Z0-9]{3}\d{1,2})'", bloco)))
    except Exception as e:
        print(f'::warning title=Catálogo do Raio-X::não li acoes.html ({e})')
        return []


def extras(d):
    """Faixa de 52 semanas e volume, só quando vieram."""
    return {k: d[k] for k in ('max52', 'min52', 'vol') if d.get(k) is not None}


def cotar(ticker):
    if not TOKEN:
        raise RuntimeError('sem o Secret BRAPI_TOKEN')
    url = f'https://brapi.dev/api/quote/{urllib.parse.quote(ticker)}?token={urllib.parse.quote(TOKEN)}'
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
            'mcap': None if mc in (None, 0) else float(mc), 'nome_longo': x.get('shortName') or x.get('longName'),
            'max52': num(x.get('fiftyTwoWeekHigh')), 'min52': num(x.get('fiftyTwoWeekLow')), 'vol': num(x.get('regularMarketVolume'), 0),
            'pl': num(x.get('priceEarnings'))}


def num(v, casas=2):
    try:
        return None if v in (None, '', 0) else round(float(v), casas) if casas else int(float(v))
    except (TypeError, ValueError):
        return None


def cotar_yahoo(ticker):
    """Gráfico do Yahoo (barras de 5 min do dia), com 15 min de atraso."""
    sym = ticker if ticker.startswith('^') else ticker + '.SA'
    erro = None
    for host in ('query2', 'query1'):
        try:
            req = urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(sym)}?interval=5m&range=1d',
                                         headers={'User-Agent': 'Mozilla/5.0 (lectnex-coletor)'})
            with urllib.request.urlopen(req, timeout=20) as r:
                res = json.load(r)['chart']['result'][0]
            m = res['meta']
            preco = m.get('regularMarketPrice')
            if preco is None:
                raise ValueError('sem preço')
            ant = m.get('previousClose') or m.get('chartPreviousClose')
            t = m.get('regularMarketTime')
            hora = datetime.fromtimestamp(t, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z') if t else None
            return {'preco': round(float(preco), 2), 'var_pct': round((float(preco) / float(ant) - 1) * 100, 2) if ant else None,
                    'hora': hora, 'mcap': None, 'nome_longo': m.get('shortName') or m.get('longName'),
                    'max52': num(m.get('fiftyTwoWeekHigh')), 'min52': num(m.get('fiftyTwoWeekLow')), 'vol': num(m.get('regularMarketVolume'), 0),
                    '_serie': serie_5min(res, ant)}
        except Exception as e:
            erro = e
    raise erro


def serie_5min(res, anterior):
    """Barras de 5 min do pregão (o mesmo pedido do preço, sem custo extra) → {'data', 'anterior', 'pontos': [['HH:MM', fech.]]}.
    Alimenta o gráfico das ações no painel do Mercado Hoje (data/acoes-dia.json)."""
    try:
        ts, cl = res.get('timestamp') or [], res['indicators']['quote'][0].get('close') or []
    except Exception:
        return None
    pts, dia = [], None
    for t, c in zip(ts, cl):
        if c is None:
            continue
        d = datetime.fromtimestamp(t, BRT)
        dia = dia or d.date().isoformat()
        if d.date().isoformat() == dia:
            pts.append([d.strftime('%H:%M'), round(float(c), 2)])
    return {'data': dia, 'anterior': round(float(anterior), 2) if anterior else None, 'pontos': pts} if len(pts) >= 2 else None


def reserva_liberada(agora=None):
    """A brapi grátis tem limite mensal: de reserva para o preço, só na primeira rodada de cada hora (minutos 0 a 19)."""
    return bool(TOKEN) and (agora or datetime.now(BRT)).minute < 20


def preco(tk):
    """Preço: Yahoo primeiro; se falhar, brapi (ver reserva_liberada). Devolve (dados, fonte)."""
    try:
        return cotar_yahoo(tk), 'yahoo'
    except Exception as e1:
        if not reserva_liberada():
            raise RuntimeError(f'Yahoo: {e1} | brapi: fora desta rodada ou sem o Secret BRAPI_TOKEN')
        try:
            return cotar(tk), 'brapi'
        except Exception as e2:
            raise RuntimeError(f'Yahoo: {e1} | brapi: {e2}')


def mcap_fundamentos():
    """Valor de mercado do coletor de fundamentos (CVM × cotação do Yahoo), por ticker (ON, PN e units da empresa)."""
    try:
        r = json.load(open(RESUMO, encoding='utf-8'))
    except Exception:
        return {}
    out = {}
    for e in r.get('empresas') or []:
        if e.get('mcap'):
            for tk in e.get('tks') or [e.get('tk')]:
                out.setdefault(tk, float(e['mcap']))
    return out


def valores_de_mercado(antigo, tickers):
    """Valor de mercado (só para o tamanho no mapa): fundamentos (CVM) primeiro; brapi uma vez por dia só para o que faltar."""
    hoje = datetime.now(BRT).date().isoformat()
    mc = dict(antigo.get('mcap') or {})
    fund = mcap_fundamentos()
    for tk in tickers:
        if fund.get(tk):
            mc[tk] = fund[tk]
    for m in antigo.get('mapa') or []:          # migração: arquivos antigos só tinham o mcap dentro do mapa
        if m.get('mcap'):
            mc.setdefault(m['ticker'], m['mcap'])
    if 'ELET3' in mc:                            # Eletrobras virou Axia (AXIA3) em 10/11/2025
        mc.setdefault('AXIA3', mc['ELET3'])
    faltam = [t for t in tickers if not mc.get(t)]
    if antigo.get('mcap_em') == hoje and not faltam:
        return mc, antigo.get('mcap_em'), 0
    alvo = [t for t in (tickers if antigo.get('mcap_em') != hoje else faltam) if not fund.get(t)]
    if antigo.get('mcap_em') == hoje and not reserva_liberada():
        alvo = []   # só faltou para algumas: tenta de novo uma vez por hora, não a cada rodada
    novos = sum(1 for t in tickers if fund.get(t))
    if alvo and not TOKEN:
        print(f'sem o Secret BRAPI_TOKEN: valor de mercado de {len(alvo)} ação(ões) mantido do último arquivo')
        alvo = []
    for tk in alvo:
        try:
            v = cotar(tk).get('mcap')
            if v:
                mc[tk] = v; novos += 1
        except Exception as e:
            print(f'valor de mercado de {tk} pela brapi falhou ({e}); mantido o anterior')
        time.sleep(0.5)
    return mc, (hoje if novos else antigo.get('mcap_em')), novos


def cotado_em(lista):
    """Horário da cotação mais nova do arquivo (hora do negócio na fonte, não a da leitura), em Brasília: é o que a tela mostra."""
    t = max((x['hora'] for x in lista if x.get('hora')), key=lambda h: datetime.fromisoformat(h.replace('Z', '+00:00')), default=None)
    return datetime.fromisoformat(t.replace('Z', '+00:00')).astimezone(BRT).isoformat(timespec='minutes') if t else None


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
            itens.append({'ticker': nome_tk, 'nome': nome, **{k: v for k, v in d.items() if k not in ('mcap', '_serie')}})
        except Exception as e:
            falhas.append(f'{tk}: {e}')
            if nome_tk in antigo:  # mantém o último valor bom
                itens.append(antigo[nome_tk])
        time.sleep(0.3)
    for f in falhas:
        print(f'::warning title=Cotação falhou::{f}')
    if not itens:
        print('::error::nenhuma cotação obtida'); sys.exit(1)
    for tk in cinco_maiores():
        if tk not in cache:
            try:
                cache[tk], f = preco(tk)
                fontes[f] += 1
            except Exception as e:
                print(f'::warning title=Maior peso: cotação falhou::{tk}: {e}')
            time.sleep(0.3)
    todos = [t for tks in SETORES.values() for t in tks]
    mc, mcap_em, novos = valores_de_mercado(antigo_full, todos)
    # Mapa de calor
    velho, novo = {m['ticker']: m for m in antigo_full.get('mapa') or []}, []
    for setor, tks in SETORES.items():
        for tk in tks:
            try:
                if tk in cache:
                    d = cache[tk]
                else:
                    d, f = preco(tk); fontes[f] += 1
                    time.sleep(0.3)
                novo.append({'ticker': tk, 'setor': setor, 'preco': d['preco'], 'var_pct': d['var_pct'], 'hora': d['hora'], 'mcap': mc.get(tk), **extras(d)})
            except Exception as e:
                print(f'::warning title=Mapa: cotação falhou::{tk}: {e}')
                if tk in velho:
                    novo.append(dict(velho[tk], mcap=mc.get(tk) or velho[tk].get('mcap')))
    agora = datetime.now(BRT).isoformat(timespec='minutes')
    mapa, mapa_em = (novo, agora) if novo else (antigo_full.get('mapa') or [], antigo_full.get('mapa_em'))
    # Ações do catálogo do Raio-X que não estão na faixa nem no mapa
    ja = {i['ticker'] for i in itens} | {m['ticker'] for m in mapa}
    velhas = {o['ticker']: o for o in antigo_full.get('outras') or []}
    fund = mcap_fundamentos()
    hoje = datetime.now(BRT).date().isoformat()
    outras = []
    for tk in dict.fromkeys(catalogo_raio_x() + cinco_maiores()):
        if tk in ja:
            continue
        try:
            if tk in cache:
                d = cache[tk]
            else:
                d, f = preco(tk); fontes[f] += 1
            item = {'ticker': tk, 'preco': d['preco'], 'var_pct': d['var_pct'], 'hora': d['hora'], **extras(d)}
            # fora dos fundamentos (CVM): P/L e valor de mercado pela brapi uma vez por dia, só com o Secret
            v = velhas.get(tk) or {}
            if not fund.get(tk):
                if v.get('fund_em') == hoje or not TOKEN:
                    item.update({k: v[k] for k in ('pl', 'mcap', 'fund_em') if v.get(k) is not None})
                else:
                    try:
                        b = cotar(tk)
                        item.update({'pl': b.get('pl'), 'mcap': b.get('mcap')})
                    except Exception as e:
                        print(f'P/L de {tk} pela brapi falhou ({e}); mantido o anterior')
                        item.update({k: v[k] for k in ('pl', 'mcap') if v.get(k) is not None})
                    item['fund_em'] = hoje   # uma tentativa por dia, tenha dado certo ou não: com 4 rodadas por hora, insistir gastaria a cota
            outras.append(item)
        except Exception as e:
            print(f'::warning title=Raio-X: cotação falhou::{tk}: {e}')
            if tk in velhas:
                outras.append(velhas[tk])
        time.sleep(0.3)
    outras_em = datetime.now(BRT).isoformat(timespec='minutes') if outras else antigo_full.get('outras_em')
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'Yahoo Finance e brapi.dev, com 15 min de atraso na fonte', 'cotado_em': cotado_em(itens + mapa + outras),
           'itens': [{k: v for k, v in i.items() if k not in ('nome_longo', 'mcap')} for i in itens],
           'mapa_em': mapa_em, 'mapa': mapa, 'outras_em': outras_em, 'outras': outras,
           'mcap_em': mcap_em, 'mcap': {t: mc[t] for t in todos if mc.get(t)}}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    gravar_series(cache)
    print(f'{len(itens)} cotações gravadas, {len(falhas)} falhas · preço: {fontes["yahoo"]} Yahoo, {fontes["brapi"]} brapi · valor de mercado: {novos} atualizado(s) · Raio-X: {len(outras)} a mais')


def gravar_series(cache):
    """data/acoes-dia.json: a série de 5 min do último pregão de cada ação da faixa e das cinco de maior peso no Ibovespa. Ação que falhou agora mantém a última série boa."""
    arq = os.path.join(RAIZ, 'data', 'acoes-dia.json')
    try:
        velho = json.load(open(arq, encoding='utf-8')).get('acoes') or {}
    except Exception:
        velho = {}
    acoes = {}
    for tk in dict.fromkeys([t for t, _ in ATIVOS if not t.startswith('^')] + cinco_maiores()):
        s = (cache.get(tk) or {}).get('_serie')
        if s:
            acoes[tk] = s
        elif tk in velho:
            acoes[tk] = velho[tk]
    if acoes:
        json.dump({'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'Yahoo Finance · barras de 5 min', 'acoes': acoes},
                  open(arq, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
