"""Publicação parada: código que já está na main mas não foi para o ar.

Por que existe: o "Publicar site" roda um por vez (fila do Pages). Quando um push de código entra na fila junto com a
chamada do Relógio (a cada 10 min), o GitHub cancela o push que estava esperando e fica só com a chamada do Relógio,
que por regra não publica código sem teste. Resultado: o código fica na main e o site fica velho até alguém mandar
outro push (aconteceu em 21/12/2026: a revisão ficou 18 min parada).

O que faz: chamado pela publicação do Relógio quando há código ainda não publicado. Decide entre
  esperar  → uma publicação ainda está na fila/rodando, o código é recente (menos de 20 min), ou o teste já barrou
             esta versão (nesse caso o aviso de "publicação barrada" já foi mandado; não fica tentando de novo);
  publicar → o código está parado há 20 min ou mais e nada vai publicá-lo: roda os testes e publica.
Proteção contra repetição: depois de um teste barrado, só tenta de novo quando entrar código novo na main.

Uso no workflow: python3 scripts/publicacao_parada.py <sha_no_ar> <sha_main>  (precisa de GH_TOKEN e GITHUB_REPOSITORY)
Saída: a última linha é "publicar" ou "esperar"; as anteriores explicam o motivo.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys

ESPERA_MIN = 20
CODIGO = re.compile(r'^(\.github/|pro/|tests/|scripts/|coletor/|supabase/|ok/|marcar/|combinado/|orcamento/|[^/]+\.html$|sw\.js$|manifest\.webmanifest$|'
                    r'tailwind\.config\.js$|_config\.yml$|assets/[^/]+\.(js|css)$)')
ATIVOS = {'queued', 'pending', 'in_progress', 'waiting', 'requested'}


def eh_codigo(arquivo):
    return arquivo != 'assets/tailwind.css' and bool(CODIGO.match(arquivo))


def decidir(commits, runs, agora, run_atual=None):
    """commits: do mais antigo ao mais novo, só os que ainda não estão no ar: [{'sha', 'em' (datetime), 'arquivos'}].
    runs: execuções do "Publicar site": [{'id', 'sha', 'status', 'conclusion'}].
    Devolve (acao, motivo)."""
    if not commits:
        return 'esperar', 'nada novo na main'
    de_codigo = [c for c in commits if any(eh_codigo(a) for a in c['arquivos'])]
    if not de_codigo:
        return 'esperar', 'só dados novos (a publicação normal cuida)'
    na_fila = [r for r in runs if r['status'] in ATIVOS and r['id'] != run_atual]
    if na_fila:
        return 'esperar', f'já há {len(na_fila)} publicação(ões) na fila ou rodando'
    # teste já barrou alguma versão que contém o código mais novo? não insiste (o aviso já foi mandado)
    ultimo = de_codigo[-1]
    depois = {c['sha'] for c in commits[commits.index(ultimo):]}
    barradas = [r for r in runs if r['sha'] in depois and r['conclusion'] == 'failure']
    if barradas:
        return 'esperar', f'o teste barrou a versão {barradas[0]["sha"][:7]}; só tenta de novo com código novo na main'
    parado = (agora - de_codigo[0]['em']).total_seconds() / 60
    if parado < ESPERA_MIN:
        return 'esperar', f'código novo há {parado:.0f} min (a publicação do próprio push ainda pode chegar; espera {ESPERA_MIN} min)'
    return 'publicar', f'código de {de_codigo[0]["sha"][:7]} parado há {parado:.0f} min sem publicação na fila: testar e publicar'


def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout


def ler_commits(no_ar, main):
    out = []
    for linha in git('log', '--reverse', '--format=%H %ct', f'{no_ar}..{main}').split('\n'):
        if not linha.strip():
            continue
        sha, ct = linha.split()
        arquivos = [a for a in git('show', '--format=', '--name-only', sha).split('\n') if a]
        out.append({'sha': sha, 'em': dt.datetime.fromtimestamp(int(ct), dt.timezone.utc), 'arquivos': arquivos})
    return out


def ler_runs():
    repo = os.environ['GITHUB_REPOSITORY']
    txt = subprocess.run(['gh', 'api', f'repos/{repo}/actions/workflows/publicar.yml/runs?per_page=50'],
                         capture_output=True, text=True, check=True).stdout
    return [{'id': r['id'], 'sha': r['head_sha'], 'status': r['status'], 'conclusion': r['conclusion']}
            for r in json.loads(txt)['workflow_runs']]


def main():
    no_ar, main_sha = sys.argv[1], sys.argv[2]
    try:
        commits = ler_commits(no_ar, main_sha)
        runs = ler_runs()
    except Exception as e:  # sem dados confiáveis: não arrisca publicar
        print(f'não consegui ler a fila ({e.__class__.__name__}); espera a próxima rodada')
        print('esperar')
        return
    run_atual = int(os.environ['GITHUB_RUN_ID']) if os.environ.get('GITHUB_RUN_ID') else None
    acao, motivo = decidir(commits, runs, dt.datetime.now(dt.timezone.utc), run_atual)
    print(motivo)
    print(acao)


if __name__ == '__main__':
    main()
