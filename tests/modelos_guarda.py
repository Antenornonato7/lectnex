"""Guarda dos modelos: página gerada à mão tem de bater com o modelo dela.

O glossário e as páginas de ferramenta (valor do ponto, IR do day trade, vencimentos) saem de scripts/glossario.py e
scripts/ferramentas.py, que nenhum robô roda sozinho: só rodam quando alguém mexe nelas. Se uma melhoria for feita direto
no HTML e não no modelo, ela some sem aviso na próxima vez em que o script rodar. Este teste roda os dois scripts numa
cópia do site e avisa quando o resultado difere do que está publicado.
Conserto: leve a mudança para o modelo (ou rode o script e publique o resultado).
Uso: python3 tests/modelos_guarda.py
"""
import difflib
import glob
import os
import shutil
import subprocess
import sys
import tempfile

R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
os.chdir(R)

MODELOS = {
    'scripts/ferramentas.py': ['valor-do-ponto-mini-indice-mini-dolar.html', 'calculadora-ir-day-trade.html', 'vencimento-mini-indice-mini-dolar.html'],
    'scripts/glossario.py': ['glossario.html'] + sorted(glob.glob('glossario/*.html')),
}
ENTRADAS = ['index.html', 'sitemap.xml', 'scripts', 'data/glossario.json', 'glossario']

problemas = []
with tempfile.TemporaryDirectory() as tmp:
    for item in ENTRADAS + [p for ps in MODELOS.values() for p in ps if '/' not in p]:
        dst = os.path.join(tmp, item)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.isdir(item):
            shutil.copytree(item, dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__'))
        else:
            shutil.copy(item, dst)
    for script, paginas in MODELOS.items():
        r = subprocess.run([sys.executable, script], cwd=tmp, capture_output=True, text=True)
        if r.returncode:
            problemas.append((script, f'o script falhou: {(r.stderr or r.stdout).strip().splitlines()[-1][:200]}'))
            continue
        geradas = sorted(os.path.relpath(p, tmp) for p in glob.glob(os.path.join(tmp, 'glossario', '*.html'))) if script.endswith('glossario.py') else []
        for pg in sorted(set(paginas) | set(geradas)):
            novo = open(os.path.join(tmp, pg), encoding='utf-8').read().splitlines() if os.path.exists(os.path.join(tmp, pg)) else None
            atual = open(pg, encoding='utf-8').read().splitlines() if os.path.exists(pg) else None
            if novo == atual:
                continue
            if atual is None:
                problemas.append((pg, f'{script} gera esta página, mas ela não está publicada'))
            elif novo is None:
                problemas.append((pg, f'{script} não gera mais esta página'))
            else:
                dif = [l for l in difflib.unified_diff(atual, novo, lineterm='', n=0) if l[:1] in '+-' and l[:3] not in ('+++', '---')]
                problemas.append((pg, f'{len(dif)} linha(s) diferem de {script}. Primeira: {dif[0][:160]}'))

for pg, msg in problemas:
    print(f'::error file={pg},title=Página fora do modelo::{pg}: {msg}')
total = sum(len(v) for v in MODELOS.values())
print(f"{'❌' if problemas else '✅'} Guarda dos modelos: {len(problemas)} página(s) fora do modelo em {total} conferidas")
sys.exit(1 if problemas else 0)
