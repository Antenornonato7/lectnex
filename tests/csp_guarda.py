"""Guarda da regra de scripts (Content-Security-Policy): toda página do site precisa trazer a mesma regra.

Página sem a regra = falha (uma página nova feita sem o cabeçalho padrão). As páginas do PRO têm regra própria e
ficam de fora. Uso: python3 tests/csp_guarda.py
"""
import glob
import os
import re
import sys

R = os.path.join(os.path.dirname(__file__), '..')
os.chdir(R)
sem, total = [], 0
for f in glob.glob('**/*.html', recursive=True):
    if f.startswith(('pro/', 'tests/', 'node_modules/')):
        continue
    s = open(f, encoding='utf-8', errors='ignore').read(4000)
    if not re.search(r'<meta charset=', s, re.I):
        continue  # fragmento, não é página
    total += 1
    m = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', s)
    if not m or "object-src 'none'" not in m.group(1) or "base-uri 'self'" not in m.group(1):
        sem.append(f)
print(f"Regra de scripts: {total - len(sem)} de {total} páginas")
for f in sem[:30]:
    print(f'::error file={f}::Página sem a regra de scripts (Content-Security-Policy). Copie a linha de index.html.')
sys.exit(1 if sem else 0)
