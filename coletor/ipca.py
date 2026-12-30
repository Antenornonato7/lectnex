"""IPCA direto da fonte: a variação do mês e a de 12 meses entram no site minutos depois das 9h, quando o IBGE publica.

Quando olhar, onde gravar e por que o calendário continua mandando: coletor/resultados.py (parte comum com o robô do Caged).

Fonte: tabela 1737 do SIDRA pela API pública do IBGE (JSON, sem chave, feita para programas). A tabela é atualizada sozinha na hora
marcada. Duas falhas que o próprio IBGE registrou e o que o robô faz:
  - 26/01/2024: o IPCA-15 entrou no SIDRA às 8h, uma hora antes. Por isso só olha a partir do horário marcado (ANTES_DA_HORA = False).
  - fevereiro de 2021: a API só recebeu o IPCA-15 às 10h45. O robô continua olhando e o site segue em "aguardando o número".
apisidra.ibge.gov.br responde sem cache; a outra API (servicodados.ibge.gov.br) guarda a resposta por até 30 min, e por isso não serve aqui.

O número só sai se tudo bater; qualquer dúvida devolve None e a página segue em "aguardando o número":
  1. o último mês da tabela é o que a agenda espera (o IPCA de um mês sai sempre no mês seguinte);
  2. a tabela traz os 13 meses seguidos;
  3. o número-índice confirma as duas taxas: índice do mês ÷ mês anterior e ÷ mesmo mês do ano anterior, com 2 casas.

Uso: python3 coletor/ipca.py             mostra o último mês da tabela, sem gravar nada
     python3 coletor/ipca.py --historico confere os últimos 60 meses e compara com data/reacoes.json
"""
import datetime as dt
import json
import re
import sys
import urllib.request

from caged import MESES, sem_acento

TIPO, NOME, FONTE = 'ipca', 'IPCA', 'IBGE'
ANTES_DA_HORA = False
API = 'https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63,2265,2266/p/last%20{}'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; LectnexBot/1.0; +https://lectnex.com.br/)', 'Accept': 'application/json'}
MES, DOZE, INDICE = '63', '2265', '2266'      # variáveis da tabela: % no mês, % em 12 meses e número-índice
FAIXA = {MES: (-3, 5), DOZE: (-5, 30)}        # a mesma de coletor/bcb.py


def anterior(ref, n=1):
    ano, mes = ref
    t = ano * 12 + mes - 1 - n
    return t // 12, t % 12 + 1


def referencia(ev):
    """O IPCA de um mês sai no mês seguinte: '2027-01-12' → (2026, 12). Se o nome do evento diz outro mês, ou é outro índice, None."""
    d, nome = dt.date.fromisoformat(ev['data']), sem_acento(ev.get('evento') or '')
    if not re.search(r'\bipca\b(?!-)', nome):
        return None
    ref = anterior((d.year, d.month))
    ditos = {m[:3] for m in re.findall(r'\b(' + '|'.join(MESES) + '|' + '|'.join(n[:3] for n in MESES) + r')\b', nome)}
    return ref if ditos <= {MESES[ref[1] - 1][:3]} else None


def numero(v):
    return float(v) if re.fullmatch(r'-?\d+(\.\d+)?', str(v or '')) else None


def tabela(linhas):
    """Resposta da API → {(ano, mês): {variável: valor}}. Linha de outro lugar ou de outra variável não entra."""
    t = {}
    for x in linhas[1:]:
        p, v = str(x.get('D3C') or ''), numero(x.get('V'))
        if re.fullmatch(r'\d{6}', p) and x.get('D1C') == '1' and x.get('D2C') in (MES, DOZE, INDICE) and v is not None:
            t.setdefault((int(p[:4]), int(p[4:])), {})[x['D2C']] = v
    return t


def conferir(t, ref):
    """{'mes', 'doze'} do mês pedido, ou None se falta algo ou se o número-índice não confirma as duas taxas."""
    a = t.get(ref) or {}
    i, i1, i12 = a.get(INDICE), (t.get(anterior(ref)) or {}).get(INDICE), (t.get(anterior(ref, 12)) or {}).get(INDICE)
    if None in (a.get(MES), a.get(DOZE), i, i1, i12) or min(i, i1, i12) <= 0:
        return None
    for var, base in ((MES, i1), (DOZE, i12)):
        lo, hi = FAIXA[var]
        if not lo <= a[var] <= hi or abs((i / base - 1) * 100 - a[var]) > 0.0051:
            return None
    return {'mes': a[MES], 'doze': a[DOZE]}


def baixar(n=13):
    with urllib.request.urlopen(urllib.request.Request(API.format(n), headers=UA), timeout=25) as r:
        return tabela(json.loads(r.read(3_000_000)))


def buscar(ref, baixa=baixar):
    """Números do mês pedido; None se ele ainda não saiu ou se algo não bate."""
    t = baixa()
    if not t or max(t) != ref:
        return None
    r = conferir(t, ref)
    if not r:
        print('::warning::IPCA: a tabela do IBGE saiu, mas a conta do número-índice não fecha. O site segue aguardando.')
    return r


def taxa(v, mais=False):
    return ('−' if v < 0 else '+' if mais and v > 0 else '') + f'{abs(v):.2f}%'.replace('.', ',')


def direcao(mes, consenso):
    """'acima' ou 'abaixo' do esperado; None se em linha (diferença de até 0,01 ponto, a regra de coletor/surpresas_historico.py),
    sem projeção, com faixa de projeções ou com projeção só de 12 meses."""
    m = re.match(r'^([+\-−]?) ?(\d{1,2}(?:,\d+)?)%(?! ?(?:a|e|ou) \d| ?em 12 meses| ?a/a)', (consenso or '').strip())
    if not m:
        return None
    dif = round(mes * 100) - round(float(m[2].replace(',', '.')) * (-1 if m[1] in ('-', '−') and m[1] else 1) * 100)
    return 'acima' if dif > 1 else 'abaixo' if dif < -1 else None


def item(r, ev):
    """No formato que a agenda já usa: "+0,36% no mês (4,82% em 12 meses)"."""
    return {'resultado': f"{taxa(r['mes'], True)} no mês ({taxa(r['doze'])} em 12 meses)", 'direcao': direcao(r['mes'], ev.get('consenso'))}


def historico():
    t = baixar(72)
    meses = sorted(t)[12:]
    lidos = {m: conferir(t, m) for m in meses}
    faltou = [m for m in meses if not lidos[m]]
    print(f'{len(meses)} meses, de {meses[0]} a {meses[-1]}: {len(meses) - len(faltou)} com a conta fechada. Não fecharam: {faltou}')
    dif = n = 0
    for x in json.load(open('data/reacoes.json', encoding='utf-8'))['registros']:
        m = re.search(r'([+\-−]?)(\d+,\d+)%', str(x.get('resultado') or ''))
        if x.get('tipo') != 'ipca' or not m:
            continue
        ref = anterior(tuple(int(p) for p in x['data'].split('-')[:2]))
        site, r = float(m[2].replace(',', '.')) * (-1 if m[1] in ('-', '−') and m[1] else 1), lidos.get(ref)
        n += 1; igual = bool(r) and abs(r['mes'] - site) < 0.001; dif += not igual
        print('igual    ' if igual else 'DIFERENTE', x['data'], ref, 'site', x['resultado'], '| robô', item(r, {})['resultado'] if r else None)
    print(f'{n} divulgações no site, {dif} diferentes')
    return 1 if faltou or dif else 0


def main(args):
    if '--historico' in args:
        return historico()
    t = baixar()
    ref = max(t)
    r = conferir(t, ref)
    print(ref, r, item(r, {})['resultado'] if r else 'sem número')
    return 0 if r else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
