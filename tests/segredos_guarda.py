"""Guarda de segredos: nenhum token de API pode estar no código deste repositório (ele é público).
import sys; print("FALHA DE PROPÓSITO (teste da prévia sem e-mail)"); sys.exit(1)

Tokens ficam SÓ nos Secrets do GitHub (Settings → Secrets and variables → Actions) e chegam aos robôs por variável de
ambiente. Chaves feitas para o navegador (Supabase "publishable", App ID do OneSignal, ID do Google Analytics) são
públicas por natureza e não entram aqui; o que as protege é a regra de acesso do próprio serviço (RLS no Supabase).
Uso: python3 tests/segredos_guarda.py
"""
import os
import re
import subprocess
import sys

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.chdir(R)

REGRAS = [
    ('token da brapi no código', re.compile(r"""brapiToken\s*[:=]\s*['"][A-Za-z0-9]{8,}""")),
    ('token da brapi numa URL', re.compile(r"""brapi\.dev/[^\s'"]*[?&]token=[A-Za-z0-9]{8,}""")),
    ('Secret com valor reserva escrito no workflow', re.compile(r"""secrets\.[A-Z0-9_]*(TOKEN|KEY|SECRET|SENHA)[A-Z0-9_]*\s*\|\|\s*'[^']{8,}'""")),
    ('chave secreta do Supabase', re.compile(r'sb_secret_[A-Za-z0-9_\-]{10,}')),
    ('token do GitHub', re.compile(r'\b(ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})')),
    ('chave da OpenAI/Anthropic', re.compile(r'\bsk-(ant-)?[A-Za-z0-9_\-]{30,}')),
    ('chave do Google', re.compile(r'\bAIza[0-9A-Za-z_\-]{35}\b')),
    ('token do Slack', re.compile(r'\bxox[abpr]-[A-Za-z0-9\-]{10,}')),
    ('token da Meta (Instagram/Facebook)', re.compile(r'\bEAA[A-Za-z0-9]{60,}')),
    ('token de bot do Telegram', re.compile(r'\b\d{8,10}:AA[A-Za-z0-9_\-]{33}\b')),
    ('chave privada', re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----')),
]
PULAR = ('data/', 'social/', 'pro/vendor/', 'node_modules/', 'tests/segredos_guarda.py')
TEXTO = re.compile(r'\.(html?|js|mjs|cjs|css|py|ya?ml|json|md|txt|sql|sh|toml|webmanifest)$|^[^.]+$')

arquivos = subprocess.run(['git', 'ls-files'], capture_output=True, text=True, check=True).stdout.split('\n')
achados, lidos = [], 0
for f in arquivos:
    if not f or f.startswith(PULAR) or not TEXTO.search(f) or not os.path.isfile(f):
        continue
    lidos += 1
    with open(f, encoding='utf-8', errors='ignore') as fh:
        for n, linha in enumerate(fh, 1):
            for nome, rx in REGRAS:
                if rx.search(linha):
                    achados.append((f, n, nome))
print(f'Guarda de segredos: {lidos} arquivos lidos, {len(achados)} problema(s)')
for f, n, nome in achados[:40]:
    print(f'::error file={f},line={n}::{nome}. Tire do código e use um Secret do GitHub.')
sys.exit(1 if achados else 0)
