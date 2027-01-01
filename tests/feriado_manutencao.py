"""Feriado e manutenção da B3 (virada de 2026 para 2027): o Relógio reconhece o feriado só com os arquivos que ele baixa, os robôs
usam a mesma regra, a manutenção programada da B3 não vira alarme por 4 dias e recusa de verdade continua sendo falha.
Não usa a internet. Uso: python3 tests/feriado_manutencao.py"""
import contextlib
import datetime as dt
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path[:0] = [os.path.join(RAIZ, 'coletor'), os.path.join(RAIZ, 'scripts')]
os.chdir(RAIZ)
import acoes_proventos as a  # noqa: E402
import fii_proventos as f  # noqa: E402
import sinais as s  # noqa: E402
import ultimo_pregao as u  # noqa: E402

falhas = 0


def confere(nome, obtido, esperado):
    global falhas
    falhas += obtido != esperado
    print(f"{'✅' if obtido == esperado else '❌'} {nome}" + ('' if obtido == esperado else f'\n   veio     {obtido}\n   esperado {esperado}'))


# ---------- o Relógio num checkout igual ao dele ----------
yml = open('.github/workflows/relogio.yml', encoding='utf-8').read()
baixa = re.search(r'sparse-checkout: \|\n((?: {12}\S+\n)+)', yml)[1].split()
with tempfile.TemporaryDirectory() as d:
    for x in baixa:
        os.makedirs(os.path.dirname(os.path.join(d, x)) or d, exist_ok=True)
        (shutil.copytree if os.path.isdir(x) else shutil.copy)(x, os.path.join(d, x))

    def pregao(dia, eventos=()):
        json.dump({'eventos': list(eventos)}, open(f'{d}/data/calendario.json', 'w'))
        r = subprocess.run([sys.executable, '-c', f'''
import sys, datetime as dt; sys.path.insert(0, "coletor")
import relogio as r
r.AGORA = dt.datetime.fromisoformat("{dia}T08:00-03:00"); print(r.pregao_hoje())'''], cwd=d, capture_output=True, text=True)
        return r.stdout.split('\n')[:-1] or r.stderr
    confere('1º de janeiro, mesmo sem nada no calendário', pregao('2027-01-01'), ['False'])
    confere('Carnaval', pregao('2027-02-09'), ['False'])
    confere('Corpus Christi', pregao('2027-05-27'), ['False'])
    confere('dia comum', pregao('2027-01-04'), ['True'])
    confere('feriado que só o calendário sabe', pregao('2027-01-05', [{'data': '2027-01-05', 'evento': 'B3 e bolsas dos EUA fechadas', 'tipo': 'feriado-b3'}]), ['False'])
    confere('B3 aberta com Nova York fechada', pregao('2027-01-18', [{'data': '2027-01-18', 'evento': 'Martin Luther King: bolsas dos EUA fechadas, B3 aberta', 'tipo': 'feriado'}]), ['True'])
    os.remove(f'{d}/scripts/ultimo_pregao.py')
    confere('se a regra sumir do checkout, o Relógio avisa', '::warning::Relógio sem a regra' in str(pregao('2027-01-04')), True)
confere('os outros robôs não olham só o texto do calendário', [x for x in ('fechamento', 'repor_dias', 'resumo_dono') if 'B3 fechada' in open(f'coletor/{x}.py', encoding='utf-8').read()], [])
confere('regra comum traz a virada do ano', {'2026-12-31', '2027-01-01'} <= u.feriados(), True)

# ---------- B3 em manutenção ----------
PAGINA = '<html><title>Sistema indisponível</title>Sistema indisponível devido à manutenção programada.</html>'.encode()
AGORA = dt.datetime.now(f.BRT)


def coleta(mod, corpo, dias, codigo=403, depois=0):
    """Roda a coleta com a B3 respondendo erro (a partir da consulta nº `depois`). Devolve (saiu, arquivo intacto?, primeiro aviso)."""
    n = []
    carteira = {'results': [{'cod': f'AB{chr(65 + i // 26)}{chr(65 + i % 26)}3'} for i in range(120)]}

    def abrir(req, timeout):
        n.append(1)
        if len(n) <= depois:
            return io.BytesIO(json.dumps(carteira if len(n) == 1 else {}).encode())
        raise urllib.error.HTTPError(req.full_url, codigo, 'x', {}, io.BytesIO(corpo))
    with tempfile.TemporaryDirectory() as d:
        mod.SAIDA = f'{d}/x.json'
        velho = json.dumps({'atualizado_em': (AGORA - dt.timedelta(days=dias)).isoformat(timespec='minutes'), 'fundos': {}, 'acoes': {}})
        open(mod.SAIDA, 'w').write(velho)
        antes, f.urllib.request.urlopen, f.time.sleep = f.urllib.request.urlopen, abrir, lambda x: None
        out, saiu = io.StringIO(), 0
        try:
            with contextlib.redirect_stdout(out):
                f.rodar(mod.main, mod.SAIDA)
        except SystemExit as ex:
            saiu = ex.code
        except urllib.error.HTTPError as ex:
            saiu = ex.code
        finally:
            f.urllib.request.urlopen = antes
        return saiu, open(mod.SAIDA).read() == velho, out.getvalue()[:11]


for nome, mod in (('FIIs', f), ('ações', a)):
    confere(f'{nome}: manutenção com dados de ontem só avisa no registro', coleta(mod, PAGINA, 1), (0, True, '::warning::'))
    confere(f'{nome}: manutenção no meio da coleta não grava pela metade', coleta(mod, PAGINA, 1, depois=5), (0, True, '::warning::'))
    confere(f'{nome}: manutenção com dados parados há 5 dias é falha', coleta(mod, PAGINA, 5)[:2], (1, True))
    confere(f'{nome}: recusa sem manutenção continua sendo falha', coleta(mod, b'Access denied', 1)[:2], (403, True))

# ---------- Sinais com bolsa fechada ----------
s._chart = lambda sym, i, p, pre=False: {'timestamp': [1798718400], 'indicators': {'quote': [{'close': [10.0]}]}} if i == '1d' else {'indicators': {'quote': [{}]}}
confere('Sinais: bolsa fechada vem sem preço e não derruba o robô', s.variacao('EWZ'), None)
sys.exit(1 if falhas else 0)
