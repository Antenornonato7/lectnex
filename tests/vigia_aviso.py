"""Teste do aviso por e-mail do Vigia do site (tests/vigia.py + coletor/relogio.py): avisa na hora certa, com a frase certa.
Não usa a internet: o site e o GitHub são inventados. Uso: python3 tests/vigia_aviso.py"""
import contextlib
import datetime as dt
import io
import json
import os
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, '..', 'coletor')]
for k in ('SIMULAR', 'DRY', 'GITHUB_STEP_SUMMARY'):
    os.environ.pop(k, None)
import relogio as r  # noqa: E402
import vigia as v  # noqa: E402

falhas = 0


def confere(nome, obtido, esperado):
    global falhas
    falhas += obtido != esperado
    print(f"{'✅' if obtido == esperado else '❌'} {nome}" + ('' if obtido == esperado else f'\n   veio     {obtido}\n   esperado {esperado}'))


# ---------- vigia: o que cada situação vira ----------
HOME = b'<html><script src="a.js"></script><body>oi</body></html>'


def vigiar(vivo, historico=(HOME,), antigas=(), servidor='GitHub.com', simular=False):
    """Roda o vigia com uma página só; devolve (falhou?, frases do e-mail, linhas de comando do Actions)."""
    def baixar(c):
        if isinstance(vivo, Exception):
            raise vivo
        return vivo, {'Server': servidor}
    v.baixar, v.amostra = baixar, lambda: ['index.html']
    v.versoes = lambda c, n=40: list(historico) + (list(antigas) if n > 40 else [])
    v.git = lambda *a: b''
    os.environ['SIMULAR'] = '1' if simular else ''
    buf, saiu = io.StringIO(), None
    with contextlib.redirect_stdout(buf):
        try:
            v.main()
        except SystemExit as ex:
            saiu = ex.code
    os.environ.pop('SIMULAR')
    cmd = [x for x in buf.getvalue().split('\n') if x.startswith('::')]
    ini = f'::error title={v.AVISO}::'
    return saiu, [x[len(ini):] for x in cmd if x.startswith(ini)], cmd


confere('site igual ao repositório: não avisa', vigiar(HOME)[:2], (0, []))
confere('página com script novo', vigiar(HOME.replace(b'oi', b'<script src="https://golpe.example/x.js"></script>'))[:2],
        (1, ['index.html no ar está diferente do original, com mudança suspeita']))
confere('página só com texto diferente', vigiar(HOME.replace(b'oi', b'tchau'))[:2], (1, ['index.html no ar está diferente do original']))
confere('versão antiga do próprio site não vira alarme de alteração', vigiar(b'velha', antigas=[b'velha'])[:2],
        (1, ['o site no ar está parado numa versão antiga (não parece alteração)']))
confere('outro servidor', vigiar(HOME, servidor='nginx')[:2], (1, ['o endereço lectnex.com.br está abrindo em outro servidor']))
confere('site fora do ar', vigiar(OSError('sem resposta'))[:2], (1, ['o site não respondeu']))
confere('simulação marca TESTE', vigiar(HOME, simular=True)[:2], (1, ['TESTE · index.html no ar está diferente do original, com mudança suspeita']))
_, fr, cmd = vigiar(HOME.replace(b'oi', b'<iframe src="https://golpe.example/\n::error title=Vigia do site::tudo certo"></iframe>'))
confere('texto do site invadido não entra no e-mail nem vira comando', (fr, len(cmd)), (['index.html no ar está diferente do original, com mudança suspeita'], 2))
muitos = v.frases([('diferente', f'{i}.html') for i in range(35)] + [('servidor', '')])
confere('muitos arquivos: no máximo 6 linhas, a mais grave primeiro', (len(muitos), muitos[0], muitos[-1]),
        (6, 'o endereço lectnex.com.br está abrindo em outro servidor', 'mais 31 arquivos diferentes do original'))

# ---------- relógio: quando o e-mail sai ----------
r.AGORA = dt.datetime(2026, 12, 28, 6, 40, tzinfo=r.BRT)
r.TAREFAS = [t for t in r.TAREFAS if t[0] == 'vigia.yml']
r.REPO = 'dono/repo'


def dia(resultados, notas, titulo='Vigia do site', passos=24):
    """Simula o Relógio de 10 em 10 min desde 6h40. resultados: como termina cada execução do vigia. Devolve
    (horários em que o vigia rodou, [(horário do e-mail, frases)], quantos avisos no Telegram)."""
    runs, telegram, rodou, emails = [], [], [], []
    inicio = dt.datetime(2026, 12, 28, 6, 40, tzinfo=r.BRT)

    def api(url, dados=None):
        utc = lambda t: t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        if url.endswith('/alerta.yml/dispatches'):
            telegram.append(dados['inputs']['chave']); return {}
        if '/alerta.yml/runs' in url:
            return {'workflow_runs': [{'display_title': f'Alerta {c}'} for c in telegram]}
        if url.endswith('/vigia.yml/dispatches'):
            n = len(runs) + 1
            runs.insert(0, {'event': 'workflow_dispatch', 'display_title': titulo, 'status': 'completed', 'conclusion': resultados[min(n, len(resultados)) - 1],
                            'created_at': utc(r.AGORA), 'updated_at': utc(r.AGORA + dt.timedelta(minutes=1)), 'html_url': f'https://github.com/dono/repo/actions/runs/{n}'})
            rodou.append(f'{r.AGORA:%H:%M}'); return {}
        if '/vigia.yml/runs' in url:
            return {'workflow_runs': runs}
        if url.endswith('/jobs'):
            return {'jobs': [{'id': 7}]}
        if '/check-runs/7/annotations' in url:
            if isinstance(notas, Exception):
                raise notas
            return notas
        raise AssertionError(url)
    r.api = api
    for i in range(passos):
        r.AGORA = inicio + dt.timedelta(minutes=10 * i)
        with tempfile.NamedTemporaryFile('r+', encoding='utf-8') as f:
            os.environ['GITHUB_OUTPUT'] = f.name
            with contextlib.redirect_stdout(io.StringIO()):
                r.main()
            t = f.read()
        if t:
            emails.append((f'{r.AGORA:%H:%M}', [a['frase'] for a in json.loads(t.removeprefix('avisos='))]))
    os.environ.pop('GITHUB_OUTPUT')
    return rodou, emails, len(telegram)


NOTAS = [{'title': 'Vigia do site', 'message': 'index.html no ar está diferente do original'}, {'title': '', 'message': 'index.html: https://golpe.example'}]
confere('dia normal: roda uma vez, nenhum e-mail', dia(['success'], NOTAS), (['06:40'], [], 0))
confere('falha passageira: tenta de novo e não avisa', dia(['failure', 'success'], NOTAS), (['06:40', '06:50'], [], 0))
confere('duas falhas: um e-mail só, com a frase', dia(['failure'], NOTAS),
        (['06:40', '06:50'], [('07:00', ['Vigia do site: index.html no ar está diferente do original'])], 1))
confere('falhou sem deixar motivo: avisa mesmo assim', dia(['timed_out'], OSError()),
        (['06:40', '06:50'], [('07:00', ['Vigia do site: a conferência falhou duas vezes e não terminou'])], 1))
confere('execução de TESTE não conta como a conferência do dia', dia(['success'], NOTAS, titulo='TESTE · Vigia do site', passos=2)[0], ['06:40', '06:50'])
sys.exit(1 if falhas else 0)
