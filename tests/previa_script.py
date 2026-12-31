"""Teste do scripts/previa.sh: lê certo o resultado da prévia e nunca toma "não rodou" por "passou".
Não usa a internet: o gh e o GitHub são inventados (as respostas têm o formato do GitHub e passam pelo jq de verdade).
Uso: python3 tests/previa_script.py"""
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, '..')
falhas = 0

# gh de mentira: responde pelo caminho pedido, com o que o cenário (cenario.json) mandar. Lista = uma resposta por chamada.
GH = r'''#!/usr/bin/env python3
import json, os, re, subprocess, sys
d = os.environ['GH_FALSO']; a = sys.argv[1:]
c = json.load(open(d + '/cenario.json'))
caminho = next(x for x in a[1:] if x.startswith('repos/'))
jq = a[a.index('--jq') + 1] if '--jq' in a else None
open(d + '/chamadas', 'a').write(caminho + '\n')
def vez(chave, lista):
    f = d + '/n-' + re.sub(r'\W', '_', chave); n = int(open(f).read()) if os.path.exists(f) else 0
    open(f, 'w').write(str(n + 1)); return lista[min(n, len(lista) - 1)]
def sai(r):
    if isinstance(r, dict) and 'erro' in r: sys.stderr.write(r['erro'] + '\n'); sys.exit(1)
    if isinstance(r, str): sys.stdout.write(r); sys.exit(0)
    t = json.dumps(r)
    sys.stdout.write(subprocess.run(['jq', '-r', jq], input=t, capture_output=True, text=True, check=True).stdout if jq else t)
    sys.exit(0)
if '/git/ref/heads/' in caminho: sai({'object': {'sha': c['sha']}} if c.get('sha') else {'erro': 'gh: Not Found (HTTP 404)'})
if caminho.endswith('/dispatches'): sai(vez('disparo', c['disparo']))
if '/runs?' in caminho: sai({'workflow_runs': c.get('lista', [])})
m = re.search(r'/actions/runs/(\d+)(/jobs)?', caminho)
if m and m.group(2): sai({'jobs': c['jobs'][m.group(1)]})
if m: sai(vez('run' + m.group(1), c['runs'][m.group(1)]))
m = re.search(r'/check-runs/(\d+)/annotations', caminho)
if m: sai(c.get('avisos', {}).get(m.group(1), []))
m = re.search(r'/actions/jobs/(\d+)/logs', caminho)
if m: sai(c.get('logs', {}).get(m.group(1), ''))
sai({'erro': 'gh: caminho sem resposta no teste: ' + caminho})
'''


def git(pasta, *a):
    return subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', *a], cwd=pasta, capture_output=True, text=True, check=True).stdout.strip()


def roda(cenario, *args, branch='previa/x', espera='1'):
    """Monta um repositório de mentira com o script e os três workflows e devolve (saída, texto, caminhos pedidos ao gh)."""
    with tempfile.TemporaryDirectory() as d:
        repo = os.path.join(d, 'repo')
        os.makedirs(os.path.join(repo, 'scripts')); os.makedirs(os.path.join(repo, '.github', 'workflows'))
        shutil.copy(os.path.join(RAIZ, 'scripts', 'previa.sh'), os.path.join(repo, 'scripts'))
        for w in ('testes', 'previa', 'zizmor', 'relogio'):
            shutil.copy(os.path.join(RAIZ, '.github', 'workflows', w + '.yml'), os.path.join(repo, '.github', 'workflows'))
        git(repo, 'init', '-q', '-b', branch); git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'x')
        git(repo, 'remote', 'add', 'origin', 'https://github.com/dona/site.git')
        sha = git(repo, 'rev-parse', 'HEAD')
        c = json.loads(json.dumps(cenario).replace('SHA', sha))
        json.dump(c, open(os.path.join(d, 'cenario.json'), 'w'))
        gh = os.path.join(d, 'bin', 'gh'); os.makedirs(os.path.dirname(gh)); open(gh, 'w').write(GH)
        os.chmod(gh, os.stat(gh).st_mode | stat.S_IEXEC)
        amb = dict(os.environ, PATH=os.path.dirname(gh) + os.pathsep + os.environ['PATH'], GH_FALSO=d, PREVIA_PAUSA='0', PREVIA_ESPERA=espera)
        amb.pop('PREVIA_REPO', None)
        r = subprocess.run(['bash', 'scripts/previa.sh', *args], cwd=repo, capture_output=True, text=True, env=amb)
        ch = open(os.path.join(d, 'chamadas')).read() if os.path.exists(os.path.join(d, 'chamadas')) else ''
        return r.returncode, r.stdout + r.stderr, ch


def confere(nome, ok, texto=''):
    global falhas
    falhas += not ok
    print(f"{'✅' if ok else '❌'} {nome}" + ('' if ok else '\n   ' + texto.strip().replace('\n', '\n   ')))


RODANDO, CANCELADA = {'status': 'in_progress', 'conclusion': None}, {'status': 'completed', 'conclusion': 'cancelled'}
VERDE, VERMELHA = {'status': 'completed', 'conclusion': 'success'}, {'status': 'completed', 'conclusion': 'failure'}
REPASSAR = [{'id': 7, 'name': 'repassar', 'conclusion': 'cancelled', 'steps': []}]
AVISO_OK = [{'annotation_level': 'failure', 'title': '', 'message': 'The operation was canceled.'},
            {'annotation_level': 'notice', 'title': 'Prévia repassada ao robô',
             'message': 'Esta execução termina cancelada. O resultado de verdade está em https://github.com/dona/site/actions/runs/101'}]
AVISO_NAO = [{'annotation_level': 'warning', 'title': 'O teste NÃO rodou',
              'message': 'O GitHub recusou 4 vezes o repasse ao robô (gh: Failed to run workflow dispatch (HTTP 500)). Dispare de novo.'}]
PARTES = [{'id': 21, 'name': 'Site público', 'conclusion': 'success', 'steps': [{'name': 'Abrir todas as páginas', 'conclusion': 'success'}]},
          {'id': 22, 'name': 'Lectnex PRO · telas', 'conclusion': 'success', 'steps': []},
          {'id': 23, 'name': 'repassar', 'conclusion': 'skipped', 'steps': []}]
PRO_CAIU = [PARTES[0], {'id': 22, 'name': 'Lectnex PRO · telas', 'conclusion': 'failure',
                        'steps': [{'name': 'Instalar', 'conclusion': 'success'}, {'name': 'PRO · telas', 'conclusion': 'failure'}]}]
LOG = ('2026-12-31T15:54:30.1Z ok   android: a tela não rola para o lado\n2026-12-31T15:54:31.1Z ERRO computador: a tela não rola para o lado: 89\n'
       + '2026-12-31T15:54:32.1Z ok   iphone: outra coisa\n' * 30 + '2026-12-31T15:55:00.1Z 1 falha(s)\n2026-12-31T15:55:00.2Z ##[error]Process completed with exit code 1.\n')
BASE = {'sha': 'SHA', 'disparo': [{'workflow_run_id': 100}], 'runs': {'100': [RODANDO, CANCELADA], '101': [RODANDO, RODANDO, VERDE]},
        'jobs': {'100': REPASSAR, '101': PARTES}, 'avisos': {'7': AVISO_OK}}
ANTIGA_VERDE = [{'id': 90, 'status': 'completed', 'conclusion': 'success', 'head_sha': 'SHA'}]

s, t, ch = roda(BASE, 'testes')
confere('passou: saída 0, diz PASSOU e mostra as duas partes', s == 0 and 'PASSOU: https://github.com/dona/site/actions/runs/101' in t
        and '✅ Site público: success' in t and '✅ Lectnex PRO · telas: success' in t and 'repassar' not in t, t)
confere('dispara no repositório e na branch certos', 'repos/dona/site/actions/workflows/testes.yml/dispatches' in ch and 'heads/previa/x' in ch, ch)

s, t, _ = roda(dict(BASE, runs={'100': [CANCELADA], '101': [VERMELHA]}, jobs={'100': REPASSAR, '101': PRO_CAIU}, logs={'22': LOG}), 'testes')
confere('falhou: saída 1, diz qual parte, em que passo e a linha do erro', s == 1 and 'FALHOU:' in t and '✅ Site público' in t
        and '❌ Lectnex PRO · telas: failure (no passo: PRO · telas)' in t and 'ERRO computador: a tela não rola para o lado: 89' in t
        and '1 falha(s)' in t and 'PASSOU' not in t, t)

s, t, _ = roda(dict(BASE, runs={'100': [CANCELADA]}, avisos={'7': AVISO_NAO}, lista=ANTIGA_VERDE), 'testes')
confere('repasse recusado, com execução verde antiga na branch: saída 3, NÃO RODOU, sem PASSOU',
        s == 3 and 'NÃO RODOU' in t and 'PASSOU' not in t and 'O teste NÃO rodou: O GitHub recusou 4 vezes' in t, t)

s, t, _ = roda(dict(BASE, runs={'100': [VERDE]}, avisos={'7': []}, lista=ANTIGA_VERDE), 'testes')
confere('disparo terminou verde sem repassar (último recurso do workflow): saída 3', s == 3 and 'NÃO RODOU' in t and 'PASSOU' not in t, t)

s, t, _ = roda(dict(BASE, avisos={'7': []}, lista=[{'id': 101, 'head_sha': 'SHA'}]), 'testes')
confere('sem o aviso, vale a execução do robô criada depois do disparo', s == 0 and 'PASSOU' in t, t)

s, t, _ = roda(dict(BASE, runs={'100': [CANCELADA], '101': [CANCELADA]}), 'testes')
confere('execução do robô cancelada por outro disparo: saída 3', s == 3 and 'NÃO RODOU até o fim' in t and 'PASSOU' not in t, t)

s, t, ch = roda(dict(BASE, disparo=[{'erro': 'gh: Failed to run workflow dispatch (HTTP 500)'}, {'workflow_run_id': 100}]), 'testes')
confere('disparo recusado uma vez: tenta de novo e segue', s == 0 and 'Disparo recusado: gh: Failed to run workflow dispatch (HTTP 500)' in t
        and ch.count('/dispatches') == 2, t)

s, t, ch = roda(dict(BASE, disparo=[{'erro': 'gh: Failed to run workflow dispatch (HTTP 500)'}]), 'testes')
confere('disparo recusado três vezes: saída 2', s == 2 and ch.count('/dispatches') == 3 and 'Nada rodou' in t, t)

s, t, ch = roda(dict(BASE, sha='0' * 40), 'testes')
confere('commit daqui diferente do GitHub: saída 2, sem disparar', s == 2 and 'dê push' in t and '/dispatches' not in ch, t)

s, t, ch = roda(BASE, 'testes', branch='main')
confere('na main: recusa, sem disparar', s == 2 and 'não para a main' in t and '/dispatches' not in ch, t)

s, t, ch = roda(BASE, 'relogio')
confere('workflow sem repasse (relogio.yml): recusa, sem disparar', s == 2 and '/dispatches' not in ch, t)

s, t, _ = roda(dict(BASE, runs={'100': [CANCELADA], '101': [RODANDO]}), 'testes', espera='0')
confere('robô ainda rodando quando o tempo acaba: saída 4 e ensina a continuar', s == 4 and 'scripts/previa.sh --resultado testes' in t and 'PASSOU' not in t, t)

s, t, ch = roda(dict(BASE, lista=[{'id': 101, 'head_sha': 'SHA'}], runs={'101': [dict(VERDE, created_at='2026-12-31T16:06:18Z')]}), '--resultado', 'testes')
confere('--resultado: lê a do robô sem disparar', s == 0 and 'PASSOU' in t and '2026-12-31T16:06:18Z' in t and '/dispatches' not in ch and 'head_sha=' in ch, t)

s, t, _ = roda(dict(BASE, lista=[]), '--resultado', 'testes')
confere('--resultado sem execução do robô para o commit: saída 3', s == 3 and 'NÃO RODOU' in t, t)

s, t, ch = roda(dict(BASE, jobs={'100': REPASSAR, '101': [{'id': 31, 'name': 'fotos', 'conclusion': 'success', 'steps': []}]}), 'previa', 'fotos')
confere('previa.yml: aceita partes e diz onde ficam as fotos', s == 0 and '✅ fotos: success' in t and 'previa-saida/previa/x/<parte>' in t, t)
s, t, ch = roda(BASE, 'testes', 'fotos')
confere('partes fora do previa.yml: recusa', s == 2 and '/dispatches' not in ch, t)

print(f'\n{falhas} falha(s)' if falhas else '\ntudo certo')
sys.exit(1 if falhas else 0)
