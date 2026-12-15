"""Guarda do visual (parte 1, sem navegador): toda página pública precisa carregar o visual novo.
Falha se uma página .html do site não carregar assets/lectnex-tokens.css ou voltar a puxar a fonte antiga do Google,
e se um gerador (scripts/*.py, coletor/*.py) que monta <head> não tiver o visual novo.
Uso: python3 tests/visual_guard.py   (exit 1 com a lista do que está errado)"""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
FORA = ('pro/', 'social/', 'tests/', 'node_modules/', '.git/', 'coletor/', 'data/')
erros = []
for f in sorted(R.rglob('*.html')):
    rel = f.relative_to(R).as_posix()
    if rel.startswith(FORA): continue
    s = f.read_text(errors='replace')
    if 'http-equiv="refresh"' in s or '</head>' not in s or 'lectnex.css' not in s: continue  # redirecionamentos e páginas avulsas
    if 'lectnex-tokens.css' not in s: erros.append(f'{rel}: sem lectnex-tokens.css (visual antigo)')
    if re.search(r'fonts\.googleapis\.com/css2\?family=Inter', s): erros.append(f'{rel}: ainda carrega a fonte antiga do Google')
for f in sorted([*R.glob('scripts/*.py'), *R.glob('coletor/*.py')]):
    s = f.read_text(errors='replace')
    if '</head>' in s and 'lectnex.css' in s and 'lectnex-tokens' not in s:
        erros.append(f'{f.relative_to(R)}: gerador monta páginas sem o visual novo')
for e in erros[:60]: print(f'::error::{e}')
print(f'{"❌" if erros else "✅"} Guarda do visual: {len(erros)} problema(s)')
sys.exit(1 if erros else 0)
