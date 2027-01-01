"""Teste do scripts/faxina_branches.sh: apaga só a saída de prévia que não serve mais e nunca outra branch.
Não usa a internet: o "GitHub" é um repositório git numa pasta temporária, com branches nos estados que existem de verdade
(juntada por merge, levada commit a commit, em andamento, em conflito com a main, apagada).
Uso: python3 tests/faxina_branches.py"""
import os
import stat
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(AQUI, '..', 'scripts', 'faxina_branches.sh')
AGORA = 1798761600   # 01/01/2027 00:00 UTC
DIA = 86400
falhas = 0
AMB = dict(os.environ, GIT_CONFIG_GLOBAL='/dev/null', GIT_CONFIG_NOSYSTEM='1', GIT_TERMINAL_PROMPT='0')
for k in ('FAXINA_URL', 'FAXINA_URL_PUSH', 'FAXINA_MAIN', 'FAXINA_DIAS', 'FAXINA_AGORA'):
    AMB.pop(k, None)


def confere(nome, certo, detalhe=''):
    global falhas
    print(('ok   ' if certo else 'ERRO ') + nome + ('' if certo else '\n     ' + str(detalhe)[:1500].replace('\n', '\n     ')))
    falhas += 0 if certo else 1


def git(pasta, *a, quando=None):
    e = dict(AMB)
    if quando is not None:
        e['GIT_AUTHOR_DATE'] = e['GIT_COMMITTER_DATE'] = f'{quando} +0000'
    return subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'protocol.file.allow=always', *a], cwd=pasta, capture_output=True, text=True, check=True, env=e).stdout.strip()


def grava(pasta, nome, texto):
    with open(os.path.join(pasta, nome), 'w') as f:
        f.write(texto)


def commit(w, nome, texto, msg):
    grava(w, nome, texto); git(w, 'add', '-A'); git(w, 'commit', '-qm', msg, quando=AGORA - 40 * DIA)


def saida(d, r, nome, dias, texto='foto'):
    """Uma saída de prévia como o previa.yml grava: commit sem pai, empurrado por cima de previa-saida/<nome>."""
    s = tempfile.mkdtemp(dir=d)
    git(s, 'init', '-q', '-b', 'x'); grava(s, 'saida.txt', texto + nome); git(s, 'add', '-A')
    git(s, 'commit', '-qm', 'Saída da prévia (temporário)', quando=int(AGORA - dias * DIA))
    git(s, 'push', '-qf', r, 'HEAD:refs/heads/previa-saida/' + nome)
    return git(s, 'rev-parse', 'HEAD')


def monta(d):
    """Devolve (repositório "do GitHub", pasta de trabalho)."""
    r, w = os.path.join(d, 'github.git'), os.path.join(d, 'w')
    git(d, 'init', '-q', '--bare', '-b', 'main', r); git(r, 'config', 'uploadpack.allowFilter', 'true'); git(r, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
    git(d, 'init', '-q', '-b', 'main', w); git(w, 'remote', 'add', 'origin', r)
    commit(w, 'a.txt', 'um\ndois\ntrês\n', 'começo'); git(w, 'push', '-q', 'origin', 'main')
    # juntada por merge de verdade
    git(w, 'checkout', '-qb', 'melhoria/juntada'); commit(w, 'b.txt', 'b\n', 'b'); git(w, 'push', '-q', 'origin', 'melhoria/juntada')
    git(w, 'checkout', '-q', 'main'); git(w, 'merge', '-q', '--no-ff', '-m', 'merge', 'melhoria/juntada', quando=AGORA - 39 * DIA)
    # levada um commit só para a main; os outros dois (script temporário que entra e sai) ficaram na branch
    git(w, 'checkout', '-qb', 'claude/colhida'); commit(w, 'c.txt', 'c\n', 'c'); bom = git(w, 'rev-parse', 'HEAD')
    commit(w, 'tmp.sh', 'x\n', 'temporário'); git(w, 'rm', '-q', 'tmp.sh'); git(w, 'commit', '-qm', 'tira o temporário', quando=AGORA - 38 * DIA); git(w, 'push', '-q', 'origin', 'claude/colhida')
    git(w, 'checkout', '-q', 'main'); git(w, 'cherry-pick', bom, quando=AGORA - 37 * DIA)
    # em andamento: traz arquivo que a main não tem
    git(w, 'checkout', '-qb', 'melhoria/aberta'); commit(w, 'd.txt', 'd\n', 'd'); git(w, 'push', '-q', 'origin', 'melhoria/aberta')
    # em conflito: a branch e a main mudaram a mesma linha
    git(w, 'checkout', '-q', 'main'); git(w, 'checkout', '-qb', 'melhoria/conflito'); commit(w, 'a.txt', 'um\nDOIS da branch\ntrês\n', 'e'); git(w, 'push', '-q', 'origin', 'melhoria/conflito')
    git(w, 'checkout', '-q', 'main'); commit(w, 'a.txt', 'um\ndois da main\ntrês\n', 'f')
    # branches comuns, que a faxina não pode tocar (uma delas com nome parecido)
    for b in ('previa/fotos', 'backup/main-antes-x', 'previa-saidas/x/y'):
        git(w, 'branch', b)
    git(w, 'push', '-q', 'origin', 'main', 'previa/fotos', 'backup/main-antes-x', 'previa-saidas/x/y')
    for nome, dias in (('melhoria/juntada/fotos', 5), ('claude/colhida/quebra', 5), ('melhoria/sumiu/fotos', 5), ('melhoria/sumiu/nova', 0.04), ('melhoria/aberta/fotos', 30),
                       ('melhoria/conflito/fotos', 30), ('main/medida', 5), ('solta', 5), ('melhoria/juntada/Fotos_X', 5)):
        saida(d, r, nome, dias)
    return r, w


def branches(r):
    return dict(x.split(' ') for x in git(r, 'for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads').splitlines())


def roda(r, *args, pasta=None, **amb):
    e = dict(AMB, FAXINA_AGORA=str(AGORA), **amb)
    if pasta is None:
        e['FAXINA_URL'] = r
    p = subprocess.run(['bash', SCRIPT, *args], cwd=pasta or os.path.dirname(r), capture_output=True, text=True, env=e)
    return p.returncode, p.stdout + p.stderr


VAO = {'previa-saida/melhoria/juntada/fotos', 'previa-saida/claude/colhida/quebra', 'previa-saida/melhoria/sumiu/fotos', 'previa-saida/main/medida'}
FICAM = {'previa-saida/melhoria/sumiu/nova', 'previa-saida/melhoria/aberta/fotos', 'previa-saida/melhoria/conflito/fotos', 'previa-saida/solta', 'previa-saida/melhoria/juntada/Fotos_X'}
linhas = lambda t, v: {x.split()[1] for x in t.splitlines() if x.startswith(v + ' ')}

with tempfile.TemporaryDirectory() as d:
    r, w = monta(d); antes = branches(r)
    confere('o cenário tem as 9 saídas e as 8 branches comuns', len([b for b in antes if b.startswith('previa-saida/')]) == 9 and len(antes) == 17, antes)

    s, t = roda(r)
    confere('sem --apagar: só lista e não muda nada', s == 0 and branches(r) == antes and 'Nada foi apagado' in t, t)
    confere('lista para apagar exatamente as quatro que não servem mais', linhas(t, 'APAGARIA') == VAO and linhas(t, 'FICA') == FICAM, t)
    confere('diz o motivo de cada uma', all(x in t for x in ('melhoria/juntada já entrou na main', 'claude/colhida já entrou na main', 'melhoria/sumiu não existe mais', 'a branch main já entrou na main',
                                                              'melhoria/aberta ainda traz mudança', 'melhoria/conflito ainda traz mudança', 'nome fora do padrão', 'espera 2 dia(s)')), t)
    confere('conta certo no resumo', '9 saída(s): 4 para apagar, 5 ficam (2 de branch em andamento, 1 recente(s), 2 outra(s)).' in t, t)

    s, t = roda(None, pasta=w)
    confere('sem FAXINA_URL: usa o origin da pasta', s == 0 and linhas(t, 'APAGARIA') == VAO, t)
    s, t = roda(r, '--tudo'); confere('opção desconhecida: saída 2, sem mexer', s == 2 and branches(r) == antes, t)
    s, t = roda(r, '--apagar', FAXINA_DIAS='já'); confere('FAXINA_DIAS que não é número: saída 2, sem mexer', s == 2 and branches(r) == antes, t)
    s, t = roda(r, '--apagar', FAXINA_MAIN='principal'); confere('sem a branch principal: saída 1, sem mexer', s == 1 and branches(r) == antes, t)

    # o GitHub recusa apagar (falta de permissão): avisa e sai com erro
    gancho = os.path.join(r, 'hooks', 'pre-receive'); grava(os.path.join(r, 'hooks'), 'pre-receive', '#!/bin/sh\necho recusado >&2\nexit 1\n'); os.chmod(gancho, os.stat(gancho).st_mode | stat.S_IEXEC)
    s, t = roda(r, '--apagar', FAXINA_URL_PUSH=r.replace(d, d + '/.') )
    confere('apagar recusado: saída 1 e diz quais não saíram', s == 1 and t.count('NÃO APAGOU: ') == 4 and 'Apagadas: 0 de 4' in t and branches(r) == antes, t)
    os.remove(gancho)

    # uma saída recebe foto nova no meio da faxina (git de mentira: antes do push de verdade, empurra outra saída por cima)
    falso = os.path.join(d, 'bin'); os.makedirs(falso); real = subprocess.run(['which', 'git'], capture_output=True, text=True).stdout.strip()
    grava(falso, 'git', f'#!/bin/sh\nfor a in "$@"; do if [ "$a" = push ] && [ ! -e "{d}/corrida" ]; then touch "{d}/corrida"; python3 "{d}/corrida.py"; fi; done\nexec {real} "$@"\n')
    os.chmod(os.path.join(falso, 'git'), 0o755)
    # (script à parte, com o git de verdade: empurra um commit novo, sem pai, por cima da saída)
    grava(d, 'corrida.py', f"""import os, subprocess, tempfile
s = tempfile.mkdtemp(dir={d!r}); e = dict(os.environ, GIT_AUTHOR_DATE='{AGORA} +0000', GIT_COMMITTER_DATE='{AGORA} +0000')
g = lambda *a: subprocess.run([{real!r}, '-c', 'user.name=t', '-c', 'user.email=t@t', *a], cwd=s, check=True, capture_output=True, text=True, env=e).stdout.strip()
g('init', '-q', '-b', 'x'); open(s + '/saida.txt', 'w').write('foto nova'); g('add', '-A'); g('commit', '-qm', 'Saída nova')
g('push', '-qf', {r!r}, 'HEAD:refs/heads/previa-saida/claude/colhida/quebra'); open({d + '/nova'!r}, 'w').write(g('rev-parse', 'HEAD'))
""")
    s, t = roda(r, '--apagar', PATH=falso + os.pathsep + AMB['PATH'])
    depois = branches(r); nova = open(os.path.join(d, 'nova')).read()
    confere('saída que recebeu foto nova durante a faxina fica, com a foto nova', s == 0 and depois.get('previa-saida/claude/colhida/quebra') == nova and 'recebeu saída nova' in t and 'Apagadas: 3 de 4. 1 ficaram' in t, t)
    confere('as outras três saíram', {b for b in antes if b not in depois} == VAO - {'previa-saida/claude/colhida/quebra'}, sorted(depois))
    confere('nenhuma branch que não é saída de prévia foi tocada', all(depois.get(b) == h for b, h in antes.items() if not b.startswith('previa-saida/')), sorted(depois))
    confere('as cinco que tinham de ficar ficaram iguais', all(depois.get(b) == antes[b] for b in FICAM), sorted(depois))

    s, t = roda(r, '--apagar'); confere('de novo: a saída nova é recente e fica; nada para apagar', s == 0 and branches(r) == depois and 'Nada para apagar' in t, t)
    s, t = roda(r, '--apagar', FAXINA_DIAS='0'); fim = branches(r)
    confere('com 0 dia de espera saem também as recentes de branch apagada ou já na main',
            s == 0 and {b for b in depois if b not in fim} == {'previa-saida/claude/colhida/quebra', 'previa-saida/melhoria/sumiu/nova'} and 'Apagadas: 2 de 2.' in t, t)
    confere('e as de branch em andamento continuam, por mais velhas que sejam', all(b in fim for b in ('previa-saida/melhoria/aberta/fotos', 'previa-saida/melhoria/conflito/fotos', 'melhoria/aberta', 'melhoria/conflito')), sorted(fim))

    for b in [b for b in fim if b.startswith('previa-saida/')]:
        git(r, 'update-ref', '-d', 'refs/heads/' + b)
    s, t = roda(r, '--apagar'); confere('sem nenhuma saída de prévia: não faz nada', s == 0 and 'Nenhuma saída' in t and branches(r) == {b: h for b, h in fim.items() if not b.startswith('previa-saida/')}, t)

print(f'\n{falhas} falha(s)' if falhas else '\ntudo certo')
sys.exit(1 if falhas else 0)
