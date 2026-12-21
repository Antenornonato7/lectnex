"""Fechamento do dólar comercial (à vista) a partir da série de 5 min do Yahoo (BRL=X).

O BRL=X é cotação do mercado internacional e segue andando depois que o câmbio à vista fecha no Brasil (17h de
Brasília), e o "previousClose" dele é o fechamento do Yahoo, não o do mercado brasileiro. Em 18/12/2026 isso fez o
site mostrar R$ 5,6782 (+0,21%), o valor das 18h26, quando o dólar à vista fechou a R$ 5,6592 (−0,31%).

Regra única (coletor ao vivo, arquivo do dia e páginas): o fechamento do dia é a última barra que termina até 17h
(barra de 16h55) e o "fechamento anterior" é esse mesmo ponto do pregão arquivado anterior (data/dias). A série do
Yahoo é uma aproximação gratuita: costuma ficar a menos de 0,05% do fechamento divulgado pela imprensa.

Fechamento oficial (dez/2026): quando a Leitura do Dia já trouxe o fechamento do dólar à vista daquele pregão (InfoMoney
ou Valor, mesmo número da imprensa), ele vence. A sessão arquivada ganha `dolar.oficial` e um último ponto às 17h com
esse valor, e o "anterior" passa a ser o que a variação oficial implica. Assim a home, "O que mexeu", o PRO e o
fechamento anterior do pregão seguinte batem com a imprensa (18/12: R$ 5,6592, −0,31%). Sem o dado, nada muda.
Fontes, nesta ordem: o campo `fechamento.dolar` da edição (docs/leitura-do-dia.md) e, nas edições antigas, a frase do
resumo no formato "o dólar à vista caiu 0,31%, a R$ 5,6592". Um valor a mais de 1% da série do Yahoo é descartado.
"""
import datetime as dt
import glob
import json
import os
import re

FECHA_CAMBIO = '17:00'  # câmbio à vista no Brasil; barras de 5 min começam antes disso
LIMITE_DESVIO = 0.01   # fechamento oficial a mais de 1% da série do Yahoo é tratado como erro de leitura
SOBE = ('subiu', 'avançou', 'avancou', 'valorizou', 'teve alta de', 'fechou em alta de', 'ganhou')
CAI = ('caiu', 'recuou', 'cedeu', 'desvalorizou', 'teve queda de', 'fechou em queda de', 'perdeu', 'baixou')
_FRASE = re.compile(r'd[óo]lar à vista (' + '|'.join(SOBE + CAI) + r')\s+(\d+(?:,\d+)?)%,?\s+(?:a|para)\s+R\$\s*(\d,\d{3,4})\b')
_ESTAVEL = re.compile(r'd[óo]lar à vista fechou est[áa]vel,?\s+a\s+R\$\s*(\d,\d{3,4})\s*\(([−+-]?\d+,\d+)%\)')
_EDICOES = {}


def cortar(pontos):
    """Só as barras do horário do câmbio à vista (início antes das 17h)."""
    return [p for p in (pontos or []) if p and p[0] < FECHA_CAMBIO]


def _num(t):
    return float(t.replace('−', '-').replace('.', '').replace(',', '.'))


def _edicoes(raiz):
    """Edições da Leitura do Dia (arquivo de cada dia + a edição atual), em ordem de data."""
    eds = {}
    for arq in sorted(glob.glob(os.path.join(raiz, 'data/leitura/????-??-??.json'))) + [os.path.join(raiz, 'data/leitura.json')]:
        try:
            d = json.load(open(arq, encoding='utf-8'))
        except Exception:
            continue
        if isinstance(d, dict) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(d.get('data') or '')):
            eds[d['data']] = d
    return [eds[k] for k in sorted(eds)]


def _pregoes(raiz):
    return sorted(os.path.basename(a)[:10] for a in glob.glob(os.path.join(raiz, 'data/dias/????-??-??.json')))


def dia_util_anterior(dia):
    """Dia de semana anterior a `dia` (sem conferir feriado: na dúvida, a frase do resumo é ignorada)."""
    d = dt.date.fromisoformat(dia) - dt.timedelta(days=1)
    while d.weekday() >= 5:
        d -= dt.timedelta(days=1)
    return d.isoformat()


def da_leitura(ed, pregao_anterior):
    """Fechamento do dólar que uma edição da Leitura publicou: {'pregao', 'valor', 'variacao', 'fonte'} ou None.
    `pregao_anterior` é o último pregão arquivado antes da edição; a frase do resumo só vale para ele."""
    f = ((ed.get('fechamento') or {}).get('dolar') or {}) if isinstance(ed.get('fechamento'), dict) else {}
    try:
        v = float(f['valor'])
        var = None if f.get('variacao') is None else float(f['variacao'])
        pg = str(f.get('pregao') or (ed.get('fechamento') or {}).get('pregao') or pregao_anterior or '')
        if v > 0 and pg:
            return {'pregao': pg, 'valor': round(v, 4), 'variacao': var, 'fonte': str(f.get('fonte') or 'imprensa')[:40],
                    'edicao': ed['data']}
    except (KeyError, TypeError, ValueError):
        pass
    if not pregao_anterior or pregao_anterior != dia_util_anterior(ed['data']):
        return None  # frase sem data: só vale se o último pregão arquivado for o dia útil logo antes da edição
    texto = ' '.join(str(x) for x in (ed.get('resumo') or []))
    achados = []
    for m in _FRASE.finditer(texto):
        var = _num(m.group(2)) * (-1 if m.group(1) in CAI else 1)
        achados.append((_num(m.group(3)), var))
    for m in _ESTAVEL.finditer(texto):
        achados.append((_num(m.group(1)), _num(m.group(2))))
    if len({a for a in achados}) != 1:  # nenhuma ou mais de uma frase diferente: não adivinha
        return None
    v, var = achados[0]
    a, mes, d = ed['data'].split('-')
    return {'pregao': pregao_anterior, 'valor': round(v, 4), 'variacao': round(var, 2), 'fonte': f'Leitura do Dia de {d}/{mes}',
            'edicao': ed['data']}


def oficial(dia, raiz='.'):
    """Fechamento oficial do dólar à vista no pregão `dia`, publicado pela primeira edição da Leitura que o trouxe."""
    if raiz not in _EDICOES:
        _EDICOES[raiz] = (_edicoes(raiz), _pregoes(raiz))
    eds, pregoes = _EDICOES[raiz]
    for ed in eds:
        if ed['data'] <= dia:
            continue
        ant = [p for p in pregoes if p < ed['data']]
        o = da_leitura(ed, ant[-1] if ant else None)
        if o and o['pregao'] == dia:
            return o
    return None


def esquecer():
    """Esquece as edições lidas (depois de gravar uma edição ou um dia novo no mesmo processo)."""
    _EDICOES.clear()


def fechamento(sessao):
    """Fechamento do dólar à vista numa sessão gravada: o oficial, se houver; senão o último valor até 17h."""
    x = (sessao or {}).get('dolar') or {}
    if isinstance(x.get('oficial'), dict) and x['oficial'].get('valor'):
        return x['oficial']['valor']
    pts = cortar(x.get('pontos'))
    return pts[-1][1] if pts else None


def fechamento_anterior(dia, raiz='.'):
    """Fechamento do dólar no último pregão arquivado antes de `dia` (AAAA-MM-DD), ou None."""
    for arq in sorted(glob.glob(os.path.join(raiz, 'data/dias/????-??-??.json')), reverse=True):
        nome = os.path.basename(arq)[:10]
        if nome >= dia:
            continue
        try:
            s = json.load(open(arq, encoding='utf-8'))
            o = None if ((s.get('dolar') or {}).get('oficial')) else conferido(oficial(nome, raiz), s)
            v = o['valor'] if o else fechamento(s)
        except Exception:
            v = None
        if v:
            return v
    return None


def conferido(o, sessao):
    """O fechamento oficial só vale se ficar a até 1% da série do Yahoo daquele dia (protege contra erro de leitura)."""
    if not o:
        return None
    pts = cortar(((sessao or {}).get('dolar') or {}).get('pontos'))
    if pts and abs(o['valor'] / pts[-1][1] - 1) > LIMITE_DESVIO:
        return None
    if o.get('variacao') is not None and abs(o['variacao']) > 8:
        return None
    return o


def normalizar(sessao, raiz='.', corta=True):
    """Aplica a regra à sessão (in place): corta o dólar às 17h (corta=False mantém a série inteira, para o gráfico
    ao vivo) e troca o 'anterior' do Yahoo pelo fechamento arquivado do pregão anterior, quando existe."""
    x = (sessao or {}).get('dolar')
    if not x or not sessao.get('data'):
        return sessao
    pts = cortar(x.get('pontos')) if corta else None
    ofi = None
    if corta:
        ofi = x.get('oficial') if isinstance(x.get('oficial'), dict) and x['oficial'].get('valor') else None
        ofi = ofi or conferido(oficial(sessao['data'], raiz), sessao)
    if pts:
        x['pontos'] = pts
    if ofi and pts:
        # o fechamento oficial (17h) vira o último ponto do dia; o "anterior" é o que a variação oficial implica
        x['oficial'] = ofi
        x['pontos'] = pts + [[FECHA_CAMBIO, ofi['valor']]]
        if ofi.get('variacao') is not None:
            x['anterior'] = round(ofi['valor'] / (1 + ofi['variacao'] / 100), 4)
            return sessao
    ant = fechamento_anterior(sessao['data'], raiz)
    if ant:
        x['anterior'] = ant
    return sessao
