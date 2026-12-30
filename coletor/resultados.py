"""Número de um dado lido na fonte oficial minutos depois de sair: a parte comum dos robôs (coletor/caged.py e coletor/ipca.py).

coletor/noticias.py chama rodar() a cada 2,5 min, uma vez por robô, e grava a resposta em "resultados" no noticias-agora.json (branch
'ao-vivo'). A página só usa esse número enquanto data/calendario.json não tem o resultado (LX.comResultado em assets/lectnex-core.js): a
tarefa "Resultados do calendário" (12h40 e 16h40) continua sendo o registro oficial. Nenhum destes robôs grava o calendário.

Cada robô é um módulo com:
  TIPO, NOME, FONTE   tipo do evento na agenda, nome para os avisos e a fonte que aparece na página
  ANTES_DA_HORA       True: também olha antes do horário marcado (a cada 10 min); False: só a partir dele
  referencia(ev)      (ano, mês) do dado, ou None se a agenda deixa dúvida
  buscar(ref)         os números desse mês, já conferidos, ou None se ainda não saiu ou se algo não bate
  item(r, ev)         {'resultado': texto no jeito do calendário, 'direcao': 'acima' | 'abaixo' | None}
"""
import datetime as dt
import json
import re

BRT = dt.timezone(dt.timedelta(hours=-3))
INICIO, FIM = dt.time(8, 0), dt.time(20, 0)
RITMO_H = 3         # nas 3 h depois do horário marcado olha em toda rodada (2,5 min); fora disso, uma vez a cada 10 min
_ultima = {}        # tipo → última vez que olhou a fonte neste processo


def evento_de_hoje(eventos, dia, tipo):
    return next((e for e in eventos if e.get('data') == dia and e.get('tipo') == tipo and e.get('pais', 'BR') == 'BR'), None)


def hora_marcada(ev, agora):
    m = re.match(r'^(\d{1,2})h(\d{2})?$', ev.get('hora') or '')
    return agora.replace(hour=int(m[1]), minute=int(m[2] or 0), second=0, microsecond=0) if m else None


def vez_de_olhar(ev, agora, ultima, antes_da_hora=True):
    if not INICIO <= agora.time() <= FIM:
        return False
    t = hora_marcada(ev, agora)
    if not antes_da_hora and (not t or agora < t):
        return False
    perto = t and t <= agora <= t + dt.timedelta(hours=RITMO_H)
    return bool(perto) or ultima is None or agora - ultima >= dt.timedelta(minutes=10)


def rodar(antes, robo, arq='data/calendario.json', agora=None, busca=None):
    """antes: o "resultados" que já está no ar. Devolve o de agora ({'data', 'itens'}); fora do dia, vazio. Não mexe no item dos outros."""
    agora = agora or dt.datetime.now(BRT)
    dia = agora.date().isoformat()
    antes = antes if (antes or {}).get('data') == dia else {}
    itens = antes.get('itens') or []
    ev = evento_de_hoje(json.load(open(arq, encoding='utf-8')).get('eventos') or [], dia, robo.TIPO)
    if not ev or any(i.get('tipo') == robo.TIPO for i in itens) or ev.get('resultado') not in (None, ''):
        return antes
    if not vez_de_olhar(ev, agora, _ultima.get(robo.TIPO), robo.ANTES_DA_HORA):
        return antes
    ref = robo.referencia(ev)
    if not ref:
        print(f'::warning::{robo.NOME}: o nome do evento não diz o mês do dado. O site segue aguardando.')
        return antes
    _ultima[robo.TIPO] = agora
    r = (busca or robo.buscar)(ref)
    if not r:
        return antes
    x = robo.item(r, ev)
    novo = {'tipo': robo.TIPO, 'pais': 'BR', 'resultado': x['resultado'], 'fonte': robo.FONTE, 'visto': agora.strftime('%Hh%M')}
    if x.get('direcao'):
        novo['surpresa'] = {'direcao': x['direcao']}
    print(f"{robo.NOME} no ar: {novo['resultado']} {r}")
    return {'data': dia, 'itens': itens + [novo]}
