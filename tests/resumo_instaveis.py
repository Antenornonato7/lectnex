"""Teste do radar de testes instáveis do Resumo do dono (coletor/resumo_dono.py): o que conta como instável, o que fica de fora
e quando a linha entra no resumo. Não usa a internet: o GitHub é inventado. Uso: python3 tests/resumo_instaveis.py"""
import datetime as dt
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'coletor'))
for k in ('TESTE', 'GITHUB_TOKEN'):
    os.environ.pop(k, None)
import resumo_dono as r  # noqa: E402

falhas = 0


def confere(nome, obtido, esperado):
    global falhas
    falhas += obtido != esperado
    print(f"{'✅' if obtido == esperado else '❌'} {nome}" + ('' if obtido == esperado else f'\n   veio     {obtido}\n   esperado {esperado}'))


# ---- as linhas de erro que os testes escrevem
REGISTRO = '''2026-12-31T15:54:30.1Z ok   android: a tela não rola para o lado
2026-12-31T15:54:31.1Z ERRO computador: a tela não rola para o lado: 89
2026-12-31T15:54:32.1Z ERRO computador: a tela não rola para o lado: 87
2026-12-31T15:54:33.1Z ERRO android: sábado: preço de sexta com a data: {}
2026-12-31T15:54:34.1Z ❌ IPCA, celular pequeno: nada passa da largura da tela
2026-12-31T15:54:34.2Z ##[error]IPCA, celular pequeno: nada passa da largura da tela
2026-12-31T15:54:35.1Z ##[error]futuros.html (celular, pregão): CLS 0.089, acima de 0.08
2026-12-31T15:54:36.1Z ##[error]futuros.html (celular, pregão): CLS 0.212, acima de 0.08
2026-12-31T15:54:37.1Z ### ❌ Pulo ao carregar: 1 tela(s) acima de 0.08
2026-12-31T15:55:00.1Z 1 falha(s)
2026-12-31T15:55:00.2Z ##[error]Process completed with exit code 1.
2026-12-31T15:55:00.3Z ##[error]The operation was canceled.'''
confere('lê ERRO, ❌ e ##[error], sem o detalhe que muda e sem repetir', list(r.conferencias(REGISTRO).values()),
        ['computador: a tela não rola para o lado', 'android: sábado: preço de sexta com a data', 'IPCA, celular pequeno: nada passa da largura da tela',
         'futuros.html (celular, pregão): CLS 0.089, acima de 0.08'])
confere('registro sem erro de teste: nada', r.conferencias('ok   tudo\n##[error]Process completed with exit code 1.\n'), {})


# ---- o que entra no radar
def run(i, branch, sha, c='failure', quando='2026-12-30T12:00:00Z'):
    return {'id': i, 'head_branch': branch, 'head_sha': sha, 'status': 'completed', 'conclusion': c, 'created_at': quando}


def job(i, nome, passo='PRO · telas'):
    return {'id': i, 'name': nome, 'conclusion': 'failure', 'steps': [{'name': 'Instalar', 'conclusion': 'success'}, {'name': passo, 'conclusion': 'failure'}]}


RUNS = [run(1, 'melhoria/a', 's1'), run(2, 'melhoria/b', 's2'), run(3, 'melhoria/b', 's2', 'success'), run(4, 'melhoria/c', 's3'),
        run(5, 'melhoria/c', 's4'), run(6, 'melhoria/d', 's5'), run(7, 'melhoria/e', 's6', 'cancelled'), run(8, 'melhoria/f', 's7'), run(9, 'melhoria/g', 's8')]
JOBS = {1: [job(11, 'Lectnex PRO')], 2: [job(12, 'Lectnex PRO'), {'id': 13, 'name': 'Site público', 'conclusion': 'success', 'steps': []}],
        4: [job(14, 'Lectnex PRO')], 5: [job(15, 'Lectnex PRO')], 6: [job(16, 'repassar', 'Passar o teste para o robô')],
        8: [job(18, 'Site público', 'Instalar Chromium')], 9: [job(19, 'Site público', 'Instalar Chromium')]}
REGISTROS = {11: 'ERRO computador: a tela não rola para o lado: 87\n', 12: 'ERRO computador: a tela não rola para o lado: 89\nERRO iphone: filtro pronto\n',
             14: 'ERRO android: só nesta branch\n', 15: 'ERRO android: só nesta branch\n', 16: '', 18: 'npm ERR! rede\n', 19: 'npm ERR! rede\n'}
pedidos = []


def api(caminho, texto=False):
    pedidos.append(caminho)
    if caminho.startswith('actions/workflows/testes.yml/runs'):
        return {'workflow_runs': RUNS}
    if caminho.endswith('/logs'):
        return REGISTROS[int(caminho.split('/')[2])]
    return {'jobs': JOBS[int(caminho.split('/')[2])]}


A = r.instaveis(api, agora=dt.datetime(2026, 12, 31, 19, 25, tzinfo=r.BRT))
resumo = [(parte, c, a['n'], sorted(a['branches']), a['mesmo']) for (parte, c), a in A]
confere('entra: caiu em 2 branches; caiu e passou no mesmo commit; passo que caiu em 2 branches sem erro de teste', resumo, [
    ('Lectnex PRO', 'computador: a tela não rola para o lado', 2, ['melhoria/a', 'melhoria/b'], True),
    ('Site público', 'no passo Instalar Chromium', 2, ['melhoria/f', 'melhoria/g'], False),
    ('Lectnex PRO', 'iphone: filtro pronto', 1, ['melhoria/b'], True)])
confere('fica de fora: erro repetido numa branch só (mudança que quebrou), o repasse e a execução cancelada',
        [x for x in resumo if 'só nesta branch' in x[1] or x[0] == 'repassar' or 'melhoria/e' in x[3]], [])
confere('pede a semana ao GitHub e não baixa registro de execução que passou', (any('created=%3E%3D2026-12-24T22:25:00Z' in p for p in pedidos),
        [p for p in pedidos if p.endswith('/logs')]), (True, [f'actions/jobs/{i}/logs' for i in (11, 12, 14, 15, 18, 19)]))

L = r.linhas_instaveis(A)
confere('texto do resumo', L[1:], ['• Lectnex PRO: “computador: a tela não rola para o lado” · 2 falhas em 2 branches, passou no mesmo commit',
                                   '• Site público: “no passo Instalar Chromium” · 2 falhas em 2 branches',
                                   '• Lectnex PRO: “iphone: filtro pronto” · 1 falha em 1 branch, passou no mesmo commit'])
confere('mais que o máximo: diz quantos ficaram de fora', r.linhas_instaveis(A, maximo=2)[-1], '• e mais 1')
confere('semana sem instável: nenhuma linha', r.linhas_instaveis([]), [])


# ---- quando a linha entra no resumo
def radar(dia, teste=False, achados=A, chave='x'):
    r.HOJE, r.TESTE = dia, teste
    r.instaveis = (lambda: achados) if not isinstance(achados, Exception) else (lambda: (_ for _ in ()).throw(achados))
    os.environ['GITHUB_TOKEN'] = chave
    return r.radar()


DOMINGO, QUARTA = dt.date(2027, 1, 3), dt.date(2026, 12, 30)
confere('domingo com instável: entra', len(radar(DOMINGO)), 4)
confere('quarta: não entra', radar(QUARTA), [])
confere('quarta, no teste: entra', len(radar(QUARTA, teste=True)), 4)
confere('domingo sem instável: nenhuma linha', radar(DOMINGO, achados=[]), [])
confere('no teste, sem instável: diz que não há', radar(QUARTA, teste=True, achados=[]), ['🧪 Testes instáveis na semana: nenhum'])
confere('GitHub fora do ar no domingo: o resumo sai sem a linha', radar(DOMINGO, achados=RuntimeError('fora do ar')), [])
confere('sem a chave do GitHub: não tenta', radar(DOMINGO, chave=''), [])

print(f'\n{falhas} falha(s)' if falhas else '\ntudo certo')
sys.exit(1 if falhas else 0)
