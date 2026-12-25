"""Teste do scripts/compilar_css.sh com envios que se cruzam de verdade: repositório git local, sem internet.
O Tailwind e o recorte de ícones são de mentira (copiam o texto das páginas), para conferir se o CSS gravado bate com as páginas.
Uso: python3 tests/compilar_css.py"""
import os
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPT = os.path.join(RAIZ, 'scripts', 'compilar_css.sh')
AMB = {**{k: v for k, v in os.environ.items() if not k.startswith('GIT_')}, 'ESPERA': '0', 'GIT_CONFIG_GLOBAL': os.devnull,
       'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
falhas = 0


def confere(nome, obtido, esperado):
    global falhas
    falhas += obtido != esperado
    print(f"{'✅' if obtido == esperado else '❌'} {nome}" + ('' if obtido == esperado else f'\n   veio     {obtido}\n   esperado {esperado}'))


def git(pasta, *a):
    return subprocess.run(['git', '-C', pasta, *a], check=True, capture_output=True, text=True, env=AMB).stdout.strip()


def grava(caminho, texto, modo=0o644):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, 'w', encoding='utf-8') as f:
        f.write(texto)
    os.chmod(caminho, modo)


def cenario(rivais=0, tailwind='cat *.html > assets/tailwind.css', css_inicial='', recusa=False):
    """Roda o script com uma página nova (a.html) na main. `rivais`: quantos envios de outra pessoa entram, um por tentativa, entre
    compilar e enviar. Devolve o resultado e o que ficou na main."""
    with tempfile.TemporaryDirectory() as t:
        origem, dono, robo, outro = (os.path.join(t, n) for n in ('origem.git', 'dono', 'robo', 'outro'))
        git(t, 'init', '-q', '--bare', '-b', 'main', origem)
        git(t, 'clone', '-q', origem, dono)
        git(dono, 'checkout', '-q', '-B', 'main')
        grava(f'{dono}/a.html', 'pagina-a\n')
        grava(f'{dono}/assets/tailwind.css', css_inicial)
        grava(f'{dono}/assets/icons/phosphor.css', '')
        grava(f'{dono}/scripts/icones.py', "import glob\nopen('assets/icons/phosphor.css', 'w').write(''.join(sorted(glob.glob('*.html'))))\n"
              if css_inicial == '' else '')
        git(dono, 'add', '-A')
        git(dono, 'commit', '-qm', 'inicio')
        git(dono, 'push', '-q', 'origin', 'main')
        # file:// para o clone raso valer, como no Actions
        for c in (robo, outro):
            git(t, 'clone', '-q', '--depth=1', 'file://' + origem, c)
        # o gancho pre-push roda depois de o robô ver a main e antes de o envio dele chegar: é exatamente o cruzamento
        grava(f'{robo}/.git/hooks/pre-push', f'''#!/bin/bash
unset GIT_DIR GIT_INDEX_FILE GIT_PREFIX
n=$(($(cat {t}/n 2>/dev/null || echo 0) + 1)); echo $n > {t}/n
[ $n -le {rivais} ] || exit 0
cd {outro} && git pull -q --rebase && echo "rival-$n" > "r$n.html" && git add -A && git commit -qm "rival $n" && git push -q
''', 0o755)
        if recusa:
            grava(f'{origem}/hooks/pre-receive', '#!/bin/bash\nexit 1\n', 0o755)
        grava(f'{t}/tailwind', '#!/bin/bash\n' + tailwind + '\n', 0o755)
        r = subprocess.run(['bash', SCRIPT, f'{t}/tailwind', 'main'], cwd=robo, env=AMB, capture_output=True, text=True, timeout=60)
        fim = os.path.join(t, 'fim')
        git(t, 'clone', '-q', origem, fim)
        with open(f'{fim}/assets/tailwind.css', encoding='utf-8') as f:
            css = f.read().split()
        with open(f'{fim}/assets/icons/phosphor.css', encoding='utf-8') as f:
            icones = f.read()
        msgs = git(fim, 'log', '--format=%s', '--reverse').split('\n')
        return {'codigo': r.returncode, 'css': css, 'icones': icones, 'commits': msgs, 'saida': r.stdout + r.stderr,
                'tentativas': r.stdout.count('Tentativa ')}


CSS = 'css: recompilação automática (estilos e ícones)'

r = cenario()
confere('sem cruzamento: grava de primeira', (r['codigo'], r['tentativas'], r['css'], r['commits']), (0, 1, ['pagina-a'], ['inicio', CSS]))

r = cenario(css_inicial='pagina-a\n')
confere('CSS já certo: não cria commit', (r['codigo'], r['commits'], 'CSS já atualizado.' in r['saida']), (0, ['inicio'], True))

r = cenario(rivais=1)
confere('um envio cruza: tenta de novo e grava', (r['codigo'], r['tentativas']), (0, 2))
confere('   o envio do outro continua lá, e o CSS vem depois', r['commits'], ['inicio', 'rival 1', CSS])
confere('   o CSS e os ícones já incluem a página do outro', (r['css'], r['icones']), (['pagina-a', 'rival-1'], 'a.htmlr1.html'))

r = cenario(rivais=3)
confere('três cruzam em sequência: grava na 4ª com tudo', (r['codigo'], r['tentativas'], r['css'], r['commits']),
        (0, 4, ['pagina-a', 'rival-1', 'rival-2', 'rival-3'], ['inicio', 'rival 1', 'rival 2', 'rival 3', CSS]))

r = cenario(rivais=99)
confere('sempre cruza: desiste na 6ª e falha', (r['codigo'], r['tentativas'], '::error::O CSS não foi gravado' in r['saida']), (1, 6, True))
confere('   sem apagar nenhum envio', r['commits'], ['inicio'] + [f'rival {n}' for n in range(1, 7)])

r = cenario(tailwind='echo quebrou >&2; exit 3')
confere('erro ao compilar: falha na hora, sem repetir nem gravar', (r['codigo'], r['tentativas'], r['commits']), (3, 1, ['inicio']))

r = cenario(recusa=True)
confere('GitHub recusa sempre (sem permissão): falha no fim', (r['codigo'], r['tentativas'], r['commits']), (1, 6, ['inicio']))

print('\nTudo certo.' if not falhas else f'\n{falhas} falha(s).')
sys.exit(1 if falhas else 0)
