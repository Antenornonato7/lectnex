"""Juros dos EUA (Treasuries) → data/juros-eua.json.

Fonte: Tesouro dos EUA, "Daily Treasury Par Yield Curve Rates" (dado público, um valor por dia útil, publicado no fim da tarde
de Nova York). Guarda os últimos 60 dias úteis, só com os prazos que a aba Agenda & Juros usa.
Roda junto com a curva brasileira (.github/workflows/curva.yml): a rodada das 7h23 pega o fechamento do dia anterior.
Se o Tesouro não responder, o arquivo antigo fica como está e a página mostra a data dele.
"""
import csv, datetime as dt, io, json, os, sys, urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', 'Accept': '*/*'}
RAIZ = 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/'
# o primeiro endereço é o do botão "Download CSV"; o segundo, o arquivo do ano (costuma atrasar um dia)
URLS = (RAIZ + 'daily-treasury-rates.csv/{a}/all?type=daily_treasury_yield_curve&field_tdr_date_value={a}&page&_format=csv',
        RAIZ + 'daily-treasury-rate-archives/par-yield-curve-rates-{a}.csv')
PRAZOS = {'1 yr': '1', '2 yr': '2', '3 yr': '3', '5 yr': '5', '7 yr': '7', '10 yr': '10', '30 yr': '30'}
SAIDA, GUARDA = 'data/juros-eua.json', 60


def note(k, m):
    print(f'::{k}::{m}')


def ler(texto):
    """CSV do Tesouro → {data ISO: {prazo em anos: taxa}}. Linha sem os prazos principais ou com taxa impossível fica de fora."""
    out = {}
    for l in csv.DictReader(io.StringIO(texto.lstrip('\ufeff'))):
        l = {(k or '').strip().lower(): (v or '').strip() for k, v in l.items() if not isinstance(v, list)}
        try:
            d = dt.datetime.strptime(l['date'], '%m/%d/%Y').date().isoformat()
            t = {p: round(float(l[c]), 2) for c, p in PRAZOS.items() if l.get(c)}
        except (KeyError, ValueError):
            continue
        if {'2', '5', '10', '30'} <= t.keys() and all(-1 < v < 25 for v in t.values()):
            out[d] = t
    return out


def baixar(ano):
    achado = {}
    for u in URLS:
        try:
            with urllib.request.urlopen(urllib.request.Request(u.format(a=ano), headers=UA), timeout=60) as r:
                novo = ler(r.read().decode('utf-8', 'replace'))
            print(f'{ano}: {len(novo)} dias em {u.split("/")[-1].split("?")[0]}, último {max(novo) if novo else "—"}')
            achado = {**novo, **achado}
            if novo:
                break
        except Exception as e:
            note('warning', f'Juros dos EUA {ano}: {type(e).__name__} {e}')
    return achado


def main():
    try:
        velho = json.load(open(SAIDA, encoding='utf-8')).get('historico', {})
    except Exception:
        velho = {}
    hoje = dt.datetime.now(BRT).date()
    novo = baixar(hoje.year)
    if len(novo) < 30:   # começo do ano: completa com o ano anterior
        novo = {**baixar(hoje.year - 1), **novo}
    if not novo:
        note('warning', 'Juros dos EUA: o Tesouro americano não respondeu; o arquivo anterior foi mantido.')
        return
    tudo = {**velho, **novo}
    hist = {d: tudo[d] for d in sorted(tudo)[-GUARDA:]}
    if hist == velho:
        print('Juros dos EUA: nada novo.')
        return
    json.dump({'atualizado_em': dt.datetime.now(BRT).isoformat(timespec='seconds'), 'fonte': 'Tesouro dos EUA (Daily Treasury Par Yield Curve Rates)',
               'historico': hist}, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    note('notice', f'Juros dos EUA: {len(hist)} dias, último {max(hist)}, 10 anos {hist[max(hist)]["10"]}%')


if __name__ == '__main__':
    sys.exit(main())
