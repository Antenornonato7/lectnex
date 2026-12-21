"""Teste do robô de publicação parada (scripts/publicacao_parada.py): decide certo entre esperar e publicar,
inclusive no caso real de 21/12/2026 e sem entrar em repetição depois de um teste barrado."""
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
from publicacao_parada import decidir  # noqa: E402

T0 = dt.datetime(2026, 12, 21, 5, 6, tzinfo=dt.timezone.utc)
m = lambda n: T0 + dt.timedelta(minutes=n)
cod = lambda sha, n: {'sha': sha, 'em': m(n), 'arquivos': ['acoes.html', 'scripts/x.py']}
dado = lambda sha, n: {'sha': sha, 'em': m(n), 'arquivos': ['data/cotacoes.json']}
run = lambda i, sha, st='completed', c='success': {'id': i, 'sha': sha, 'status': st, 'conclusion': c}

casos = [
    # (nome, commits, runs, agora em min, esperado)
    ('nada novo', [], [], 30, 'esperar'),
    ('só dados novos', [dado('d1', 0)], [], 60, 'esperar'),
    ('código recente, push ainda pode publicar', [cod('c1', 0)], [run(1, 'c1', 'completed', 'cancelled')], 14, 'esperar'),
    ('caso real 21/12: push cancelado pela fila, 24 min parado', [cod('c1', 0), dado('c2', 1)],
     [run(1, 'c1', 'completed', 'cancelled'), run(2, 'c2', 'completed', 'success')], 24, 'publicar'),
    ('publicação na fila: espera', [cod('c1', 0)], [run(1, 'c1', 'queued', None)], 40, 'esperar'),
    ('a própria execução não conta como fila', [cod('c1', 0)], [run(99, 'c1', 'in_progress', None)], 40, 'publicar'),
    ('teste barrou: não insiste', [cod('c1', 0)], [run(1, 'c1', 'completed', 'failure')], 60, 'esperar'),
    ('teste barrou e depois só vieram dados: continua sem insistir', [cod('c1', 0), dado('d1', 30), dado('d2', 50)],
     [run(1, 'c1', 'completed', 'failure'), run(2, 'd1', 'completed', 'failure')], 90, 'esperar'),
    ('teste barrou, mas entrou código novo (correção) parado há 25 min', [cod('c1', 0), cod('c3', 30)],
     [run(1, 'c1', 'completed', 'failure'), run(3, 'c3', 'completed', 'cancelled')], 55, 'publicar'),
]
falhas = 0
for nome, commits, runs, agora, esperado in casos:
    acao, motivo = decidir(commits, runs, m(agora), run_atual=99)
    ok = acao == esperado
    falhas += not ok
    print(f"{'✅' if ok else '❌'} {nome}: {acao} ({motivo})")
sys.exit(1 if falhas else 0)
