"""Reposição automática de fechamento perdido (só arquivos do site; nada vai para Telegram ou Discord).

Se em algum pregão dos últimos 7 dias o fechamento não rodou (data/dias/indice.json sem o dia), monta o dia
com o que o próprio site gravou naquele pregão:
- gráfico de 5 em 5 min do Ibovespa e do dólar: último noticias-agora.json do dia na branch ao-vivo ('mercado');
- registro interno do termômetro: leitura da manhã (data/leitura.json) e sinal (data/sinais.json) do histórico do main.
Precisa do histórico recente das duas branches (o workflow faz git fetch --shallow-since).
"""
import datetime as dt
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
import fechamento as F  # acertou, faixa, SETA, BRT

HOJE = dt.datetime.now(F.BRT).date()


def show(ref, path):
    try:
        return json.loads(subprocess.check_output(['git', 'show', f'{ref}:{path}'], stderr=subprocess.DEVNULL))
    except Exception:
        return None


def ultimo(branch, path, dia, campo='data'):
    """Última versão do arquivo gravada no dia (horário de Brasília) cujo campo 'data' é o dia."""
    hs = subprocess.check_output(['git', 'log', branch, '--format=%H', f'--since={dia}T00:00:00-03:00',
                                  f'--until={dia}T23:59:59-03:00', '--', path]).decode().split()
    for h in hs:
        j = show(h, path)
        if j and (campo is None or j.get(campo) == dia):
            return j
    return None


def ler(p, padrao):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return padrao


def faltando(ind, fechados):
    dias = []
    for n in range(1, 8):
        d = HOJE - dt.timedelta(days=n)
        if d.weekday() < 5 and d.isoformat() not in fechados and d.isoformat() not in ind['dias']:
            dias.append(d.isoformat())
    return sorted(dias)


def repor(dia, ind, placar):
    m = (ultimo('origin/ao-vivo', 'noticias-agora.json', dia, None) or {}).get('mercado') or {}
    if m.get('data') != dia or not (m.get('ibov') or m.get('dolar')):
        print(f'{dia}: sem gráfico gravado naquele dia; não dá para repor.')
        return False
    os.makedirs('data/dias', exist_ok=True)
    F.cambio.normalizar(m)  # dólar cortado às 17h, com o fechamento anterior arquivado (coletor/cambio.py)
    json.dump(m, open(f'data/dias/{dia}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    ind['dias'] = sorted(set(ind['dias']) | {dia})[-120:]
    var = {k: (m[k]['pontos'][-1][1] / m[k]['anterior'] - 1) * 100 for k in ('ibov', 'dolar')
           if m.get(k) and m[k].get('pontos') and m[k].get('anterior')}
    if not any(d['data'] == dia for d in placar['dias']):
        term = (ultimo('origin/main', 'data/leitura.json', dia) or {}).get('termometro') or {}
        si = ultimo('origin/main', 'data/sinais.json', dia) or {}
        reg = {'data': dia}
        for k, v in (('win', var.get('ibov')), ('wdo', var.get('dolar'))):
            t = (term.get(k) or {}).get('leitura')
            a = F.acertou(t, v, k, dia)
            if a is None:
                continue
            reg[k] = {'leitura': t, 'var_pct': round(v, 2), 'acerto': a, 'faixa': F.faixa(k, dia)}
            sq = (si.get(k) or {}).get('leitura')
            if sq in F.SETA:
                reg[k]['sinal'] = {'leitura': sq, 'acerto': F.acertou(sq, v, k, dia)}
        if len(reg) > 1:
            placar['dias'] = sorted(placar['dias'] + [reg], key=lambda d: d['data'])[-250:]
            placar['atualizado_em'] = dt.datetime.now(F.BRT).isoformat(timespec='seconds')
    print(f'{dia}: reposto (Ibovespa {var.get("ibov", 0):+.2f}%, dólar {var.get("dolar", 0):+.2f}%).')
    return True


def main():
    cal = ler('data/calendario.json', {})
    fechados = {e.get('data') for e in cal.get('eventos', []) if 'B3 fechada' in (e.get('evento') or '')}
    ind = ler('data/dias/indice.json', {'dias': []})
    placar = ler('data/placar-termometro.json', {'dias': []})
    dias = faltando(ind, fechados)
    if not dias:
        print('Nenhum fechamento perdido nos últimos 7 dias.')
        return
    feitos = [d for d in dias if repor(d, ind, placar)]
    if feitos:
        json.dump(ind, open('data/dias/indice.json', 'w', encoding='utf-8'), ensure_ascii=False)
        json.dump(placar, open('data/placar-termometro.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(f'::notice title=Reposição de fechamento::{", ".join(feitos)}')


if __name__ == '__main__':
    main()
