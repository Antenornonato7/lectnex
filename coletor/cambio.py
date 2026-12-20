"""Fechamento do dólar comercial (à vista) a partir da série de 5 min do Yahoo (BRL=X).

O BRL=X é cotação do mercado internacional e segue andando depois que o câmbio à vista fecha no Brasil (17h de
Brasília), e o "previousClose" dele é o fechamento do Yahoo, não o do mercado brasileiro. Em 18/12/2026 isso fez o
site mostrar R$ 5,6782 (+0,21%), o valor das 18h26, quando o dólar à vista fechou a R$ 5,6592 (−0,31%).

Regra única (coletor ao vivo, arquivo do dia e páginas): o fechamento do dia é a última barra que termina até 17h
(barra de 16h55) e o "fechamento anterior" é esse mesmo ponto do pregão arquivado anterior (data/dias). A série do
Yahoo é uma aproximação gratuita: costuma ficar a menos de 0,05% do fechamento divulgado pela imprensa.
"""
import glob
import json
import os

FECHA_CAMBIO = '17:00'  # câmbio à vista no Brasil; barras de 5 min começam antes disso


def cortar(pontos):
    """Só as barras do horário do câmbio à vista (início antes das 17h)."""
    return [p for p in (pontos or []) if p and p[0] < FECHA_CAMBIO]


def fechamento(sessao):
    """Último valor do dólar à vista numa sessão gravada (dict com 'dolar': {'pontos': [...]})."""
    pts = cortar(((sessao or {}).get('dolar') or {}).get('pontos'))
    return pts[-1][1] if pts else None


def fechamento_anterior(dia, raiz='.'):
    """Fechamento do dólar no último pregão arquivado antes de `dia` (AAAA-MM-DD), ou None."""
    for arq in sorted(glob.glob(os.path.join(raiz, 'data/dias/????-??-??.json')), reverse=True):
        if os.path.basename(arq)[:10] >= dia:
            continue
        try:
            v = fechamento(json.load(open(arq, encoding='utf-8')))
        except Exception:
            v = None
        if v:
            return v
    return None


def normalizar(sessao, raiz='.', corta=True):
    """Aplica a regra à sessão (in place): corta o dólar às 17h (corta=False mantém a série inteira, para o gráfico
    ao vivo) e troca o 'anterior' do Yahoo pelo fechamento arquivado do pregão anterior, quando existe."""
    x = (sessao or {}).get('dolar')
    if not x or not sessao.get('data'):
        return sessao
    pts = cortar(x.get('pontos')) if corta else None
    if pts:
        x['pontos'] = pts
    ant = fechamento_anterior(sessao['data'], raiz)
    if ant:
        x['anterior'] = ant
    return sessao
