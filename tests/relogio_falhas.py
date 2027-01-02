"""Teste das falhas passageiras: o Relógio segue quando o GitHub não responde por um instante, a tarefa dos FIIs espera mais antes de
insistir, execução cortada pelo tempo limite conta como falha, dois robôs gravando juntos não se derrubam e o aviso no Telegram não
se perde num tropeço da rede. Não usa a internet: GitHub, Telegram e repositório são inventados. Uso: python3 tests/relogio_falhas.py"""
import contextlib
import datetime as dt
import glob
import http.client
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..')
sys.path.insert(0, os.path.join(RAIZ, 'coletor'))
for k in ('SIMULAR', 'DRY', 'GITHUB_STEP_SUMMARY', 'GITHUB_OUTPUT'):
    os.environ.pop(k, None)
os.environ.update(TELEGRAM_BOT_TOKEN='x', TELEGRAM_ADMIN_CHAT_ID='1')
import monitor as m  # noqa: E402
import relogio as r  # noqa: E402

falhas = 0
r.time.sleep = m.time.sleep = lambda s: None
TODAS, API_REAL = r.TAREFAS, r.api


def confere(nome, obtido, esperado):
    global falhas
    falhas += obtido != esperado
    print(f"{'✅' if obtido == esperado else '❌'} {nome}" + ('' if obtido == esperado else f'\n   veio     {obtido}\n   esperado {esperado}'))


# ---------- a tarefa dos FIIs ao longo da noite ----------
UTC = lambda t: t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def noite(resultados, arq='fii-proventos.yml', dura=1):
    """Relógio de 10 em 10 min das 20h às 22h50. Devolve (horários em que a tarefa rodou, textos dos avisos)."""
    runs, avisos, rodou = [], [], []
    inicio = dt.datetime(2026, 12, 30, 20, 0, tzinfo=r.BRT)
    r.TAREFAS = [t for t in TODAS if t[0] == arq]
    r.UTIL = True   # o dia do teste é quarta, 30/12; sem isto o teste falhava quando rodava no fim de semana

    def api(url, dados=None):
        if url.endswith('/alerta.yml/dispatches'):
            avisos.append(dados['inputs']); return {}
        if '/alerta.yml/runs' in url:
            return {'workflow_runs': [{'display_title': f"Alerta {a['chave']}"} for a in avisos]}
        if url.endswith('/dispatches'):
            fim = r.AGORA + dt.timedelta(minutes=dura)
            runs.insert(0, {'event': 'workflow_dispatch', 'conclusion': resultados[min(len(runs), len(resultados) - 1)], 'criada': r.AGORA, 'fim': fim,
                            'created_at': UTC(r.AGORA), 'updated_at': UTC(fim), 'html_url': 'https://github.com/x'})
            rodou.append(f'{r.AGORA:%H:%M}'); return {}
        return {'workflow_runs': [{**x, 'status': 'completed' if x['fim'] <= r.AGORA else 'in_progress'} for x in runs]}
    r.api = api
    for i in range(18):
        r.AGORA = inicio + dt.timedelta(minutes=10 * i)
        with contextlib.redirect_stdout(io.StringIO()):
            r.main()
    r.api = API_REAL
    return rodou, [a['texto'] for a in avisos]


confere('FIIs em dia: roda uma vez', noite(['success']), (['20:00'], []))
confere('FIIs demoram 12 min: não roda de novo por cima', noite(['success'], dura=12), (['20:00'], []))
confere('B3 recusa uma vez: espera 45 min, dá certo e não avisa', noite(['failure', 'success']), (['20:00', '20:50'], []))
rodou, textos = noite(['failure'])
confere('B3 recusa a noite toda: 3 tentativas e um aviso só', (rodou, len(textos)), (['20:00', '20:50', '21:40'], 1))
confere('o aviso diz o que continua valendo no PRO', 'falhou 3 vezes seguidas' in textos[0] and 'O PRO segue com os rendimentos' in textos[0], True)
confere('cortada pelo tempo limite conta como falha', (noite(['cancelled'])[0], len(noite(['cancelled'])[1])), (['20:00', '20:50', '21:40'], 1))
confere('as outras tarefas: 2 tentativas e aviso, como antes', (lambda x: (x[0], len(x[1])))(noite(['failure'], arq='indices-mensais.yml')), (['20:00', '20:10'], 1))

r.api = lambda url, dados=None: {'workflow_runs': [
    {'event': 'workflow_dispatch', 'status': 'completed', 'conclusion': 'success', 'created_at': '2026-12-30T23:05:00Z', 'updated_at': '2026-12-30T23:09:00Z'},
    {'event': 'workflow_dispatch', 'status': 'completed', 'conclusion': 'cancelled', 'created_at': '2026-12-30T23:00:00Z', 'updated_at': '2026-12-30T23:05:02Z'}]}
confere('cancelada porque uma mais nova tomou o lugar: ignorada', [x['estado'] for x in r.ultimas('a.yml', None)], ['ok'])
r.api = API_REAL


# ---------- o GitHub some por um instante ----------
class Resp(io.BytesIO):
    status = 200


def rodada(rede):
    """Uma rodada do Relógio com três tarefas e a rede dada. Devolve (saída, tarefas disparadas, leituras feitas)."""
    r.AGORA = dt.datetime(2026, 12, 30, 20, 0, tzinfo=r.BRT)
    r.TAREFAS = [(f'{n}.yml', None, {}, ('intervalo', 5), lambda: True) for n in 'abcdef']
    disparos, leituras = [], []

    def abrir(req, timeout):
        arq = re.search(r'/workflows/([a-z]+)\.yml', req.full_url)[1]
        (disparos if req.get_method() == 'POST' else leituras).append(arq)
        ex = rede(arq, req.get_method(), (disparos if req.get_method() == 'POST' else leituras).count(arq))
        if ex:
            raise ex
        return Resp(b'' if req.get_method() == 'POST' else b'{"workflow_runs": []}')
    antes, r.urllib.request.urlopen = r.urllib.request.urlopen, abrir
    saiu = 0
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            r.main()
    except SystemExit as ex:
        saiu = ex.code
    finally:
        r.urllib.request.urlopen = antes
    return saiu, ''.join(disparos), len(leituras)


CAIU = http.client.RemoteDisconnected('Remote end closed connection without response')
http_ = lambda cod: urllib.error.HTTPError('https://x', cod, 'x', {}, io.BytesIO(b'x'))
confere('rede boa: dispara as seis', rodada(lambda *a: None), (0, 'abcdef', 6))
confere('conexão cai uma vez (31/12/2026): lê de novo e dispara tudo', rodada(lambda a, met, n: CAIU if a == 'b' and n == 1 else None), (0, 'abcdef', 7))
confere('uma tarefa sem resposta: as outras saem', rodada(lambda a, met, n: CAIU if a == 'b' and met == 'GET' else None), (0, 'acdef', 8))
confere('GitHub com erro 502 numa leitura: repete', rodada(lambda a, met, n: http_(502) if a == 'c' and n == 1 else None), (0, 'abcdef', 7))
confere('disparo sem resposta: não dispara em dobro', rodada(lambda a, met, n: CAIU if a == 'b' and met == 'POST' else None), (0, 'abcdef', 6))
confere('GitHub fora de verdade: para e fica vermelho', rodada(lambda *a: TimeoutError()), (1, '', 9))
confere('sem permissão (403) não repete nem derruba as outras', rodada(lambda a, met, n: http_(403) if a == 'b' else None), (0, 'acdef', 6))


# ---------- aviso no Telegram ----------
def telegram(erros):
    fila, n = list(erros), []

    def abrir(req, timeout):
        n.append(1)
        ex = fila.pop(0) if fila else None
        if ex:
            raise ex
        return Resp(b'{}')
    antes, m.urllib.request.urlopen = m.urllib.request.urlopen, abrir
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            a = (m.telegram('oi'), len(n))
            fila[:], n[:] = list(erros), []
            os.environ['TEXTO'], saiu = 'oi', 0
            try:
                exec(compile(open(os.path.join(RAIZ, 'coletor', 'alerta.py'), encoding='utf-8').read(), 'alerta.py', 'exec'), {'__name__': '__main__'})
            except SystemExit as ex:
                saiu = ex.code
            return a, (saiu == 0, len(n))
    finally:
        m.urllib.request.urlopen = antes


SEM_REDE = urllib.error.URLError('rede')
confere('Telegram fora por um instante: o aviso sai na segunda', telegram([SEM_REDE]), ((True, 2), (True, 2)))
confere('Telegram fora de verdade: diz que não entregou', telegram([SEM_REDE] * 3), ((False, 3), (False, 3)))
confere('chave recusada: não insiste', telegram([http_(401)]), ((False, 1), (False, 1)))


def horas(entregues):
    """Monitor de hora em hora com o site quebrado. entregues: se cada aviso chegou. Devolve em que horas ele tentou avisar."""
    tentou, fila = [], list(entregues)
    m.checar = lambda: {'Site': (False, 'fora')}
    m.telegram = lambda t: (tentou.append(m.AGORA.hour), fila.pop(0) if fila else True)[1]
    with tempfile.TemporaryDirectory() as d:
        m.ESTADO = os.path.join(d, 'x', 'estado.json')
        for h in range(8, 17):
            m.AGORA = dt.datetime(2026, 12, 28, h, 0, tzinfo=m.BRT)
            with contextlib.redirect_stdout(io.StringIO()), contextlib.suppress(SystemExit):
                m.main()
    return tentou


confere('Monitor: avisa e lembra a cada 6 h', horas([True, True]), [8, 14])
confere('Monitor: aviso que não chegou sai na hora seguinte', horas([False, True]), [8, 9, 15])

# ---------- dois robôs gravando ao mesmo tempo ----------
LACO = 'ok=0; for i in 1 2 3 4 5; do'
passos = {os.path.basename(f): [x.strip() for x in open(f, encoding='utf-8') if x.strip().startswith(LACO)] for f in glob.glob(os.path.join(RAIZ, '.github/workflows/*.yml'))}
lacos = {x for v in passos.values() for x in v}
confere('os robôs que gravam pelo jeito novo usam a mesma linha', (len(lacos), sum(map(len, passos.values())) >= 10), (1, True))
fracos = [f for f in passos if re.search(r'git push \|\| \(git pull --rebase && git push\)', open(os.path.join(RAIZ, '.github/workflows', f), encoding='utf-8').read())]
confere('nenhum robô desiste na segunda tentativa', fracos, [])


def corrida(rivais, conflito=False):
    """Um robô grava enquanto outros `rivais` gravam na frente dele, um a cada tentativa. Devolve (saiu 0?, arquivos na main, sobra intacta?)."""
    with tempfile.TemporaryDirectory() as d:
        env = {**os.environ, 'GITHUB_REF_NAME': 'main', 'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_AUTHOR_NAME': 'r', 'GIT_AUTHOR_EMAIL': 'r@x', 'GIT_COMMITTER_NAME': 'r', 'GIT_COMMITTER_EMAIL': 'r@x'}
        sh = lambda c, p=d: subprocess.run(['bash', '-ec', c], cwd=p, env=env, capture_output=True, text=True)
        sh('git init -q --bare -b main s.git; git clone -q s.git a 2>/dev/null; cd a; git checkout -q -b main; echo 0 > base; echo 0 > meu; git add .; git commit -qm i; git push -q origin main; cd ..; git clone -q s.git b; git clone -q --depth 1 "file://$PWD/s.git" c')
        # sleep de mentira: a cada pausa do robô, um rival grava depois do pull (gancho no fetch não existe, então ele grava antes do push seguinte)
        os.makedirs(f'{d}/bin')
        alvo = 'meu' if conflito else 'rival'
        open(f'{d}/bin/git', 'w').write(f'''#!/bin/bash
if [ "$1" = push ] && [ "$PWD" = "{d}/c" ] && [ $(cat {d}/n) -lt {rivais} ]; then
  n=$(cat {d}/n); echo $((n+1)) > {d}/n
  (cd {d}/b; {GIT} pull -q --rebase origin main; echo r$n > {alvo}$([ {int(conflito)} = 1 ] || echo $n); {GIT} add .; {GIT} commit -qm r$n; {GIT} push -q origin main)
fi
exec {GIT} "$@"
''')
        open(f'{d}/bin/sleep', 'w').write('#!/bin/bash\n')
        open(f'{d}/n', 'w').write('0')
        os.chmod(f'{d}/bin/git', 0o755); os.chmod(f'{d}/bin/sleep', 0o755)
        env['PATH'] = f'{d}/bin:' + env['PATH']
        sh('echo novo > meu; git add meu; git commit -qm meu; echo mexido > base', f'{d}/c')
        res = sh(next(iter(lacos)), f'{d}/c')
        lista = sh('git -C s.git ls-tree --name-only main; echo; git -C s.git show main:meu').stdout.split()
        return res.returncode == 0, len([x for x in lista if x.startswith('rival')]), lista[-1], open(f'{d}/c/base').read().strip()


GIT = subprocess.run(['bash', '-c', 'type -P git'], capture_output=True, text=True).stdout.strip()
confere('ninguém no caminho: grava na primeira', corrida(0), (True, 0, 'novo', 'mexido'))
confere('três robôs passam na frente: grava assim mesmo, sem apagar o deles', corrida(3), (True, 3, 'novo', 'mexido'))
confere('mesma linha mexida pelos dois: não força, falha e avisa', corrida(1, conflito=True)[::2], (False, 'r0'))
sys.exit(1 if falhas else 0)
