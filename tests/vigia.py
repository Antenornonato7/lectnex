"""Vigia de alterações: o site no ar (lectnex.com.br) é exatamente o que está no repositório?

Todo dia (Relógio, 6h35 de Brasília) baixa do site no ar as páginas e os scripts principais e compara byte a byte com a
versão do repositório. Como os robôs publicam o tempo todo, uma página do ar pode estar alguns minutos atrás da `main`:
ela vale se bater com o arquivo em qualquer um dos últimos 40 commits. Se não bater com nenhum, o vigia mostra o que
mudou de perigoso: script novo, endereço externo novo, iframe, formulário mandando dado para fora ou regra de scripts
(Content-Security-Policy) removida. Também confere se o domínio ainda é servido pelo GitHub Pages (domínio sequestrado
mostraria outro servidor). Qualquer problema = o workflow falha e o GitHub avisa por e-mail.
Uso: python3 tests/vigia.py   (precisa do histórico do git: checkout com fetch-depth 40)
"""
import hashlib
import os
import random
import re
import subprocess
import sys
import urllib.request

SITE = 'https://lectnex.com.br/'
R = os.path.join(os.path.dirname(__file__), '..')
FIXAS = ['index.html', 'macro.html', 'acoes.html', 'futuros.html', 'laboratorio.html', 'copom.html', 'hoje.html', 'sobre.html',
         'calculadora-ir-day-trade.html', 'glossario.html', 'manchetes.html', 'simulador.html', 'pro/index.html',
         'assets/lectnex-core.js', 'assets/lectnex-editorial.js', 'assets/lectnex-pregao.js', 'assets/lectnex-academia.js',
         'assets/lectnex.css', 'assets/tailwind.css', 'sw.js', 'pro/pro.js', 'pro/config.js', 'pro/sw.js']
UA = {'User-Agent': 'LectnexVigia/1.0 (+https://lectnex.com.br/sobre.html)', 'Cache-Control': 'no-cache'}


def git(*a):
    return subprocess.run(['git', *a], cwd=R, capture_output=True).stdout


def baixar(caminho):
    u = SITE + caminho + ('&' if '?' in caminho else '?') + 'vigia=' + str(random.randint(1, 10**9))
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30) as r:
        return r.read(), dict(r.headers)


def versoes(caminho):
    """Conteúdos do arquivo nos últimos 40 commits (mais novo primeiro), sem repetir."""
    vistos, out = set(), []
    for c in git('log', '-40', '--format=%H', '--', caminho).decode().split():
        b = git('show', f'{c}:{caminho}')
        h = hashlib.sha256(b).hexdigest()
        if b and h not in vistos:
            vistos.add(h); out.append(b)
    atual = os.path.join(R, caminho)
    if os.path.exists(atual):
        b = open(atual, 'rb').read()
        if hashlib.sha256(b).hexdigest() not in vistos:
            out.insert(0, b)
    return out


def sinais(html):
    """O que importa para segurança numa página: scripts, iframes, formulários, hosts externos e a regra de scripts."""
    t = html.decode('utf-8', 'ignore')
    return {
        'scripts externos': set(re.findall(r'<script[^>]+src="(https?://[^"]+)"', t, re.I)),
        'iframes': set(re.findall(r'<iframe[^>]+src="([^"]+)"', t, re.I)),
        'formulários': set(re.findall(r'<form[^>]+action="([^"]+)"', t, re.I)),
        'hosts externos': set(re.findall(r'(?:src|href|action)="https?://([^/"]+)', t, re.I)),
        'scripts no HTML': len(re.findall(r'<script\b', t, re.I)),
        'regra de scripts': (re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', t) or [None, None])[1],
    }


def amostra():
    """Fixas + 12 páginas sorteadas do site (Leituras, ações, glossário…), para cobrir tudo com o tempo."""
    todas = [f for f in git('ls-files', '*.html').decode().split() if not f.startswith(('tests/', 'social/', 'push/'))]
    random.seed()
    return FIXAS + random.sample([f for f in todas if f not in FIXAS], min(12, len(todas)))


def main():
    problemas, ok, linhas = [], 0, []
    try:
        _, cab = baixar('index.html')
        servidor = cab.get('Server', '') + ' ' + cab.get('server', '')
        if 'GitHub' not in servidor:
            problemas.append(f'o domínio não está sendo servido pelo GitHub Pages (servidor: {servidor.strip() or "?"}). Possível sequestro de domínio ou DNS alterado.')
    except Exception as e:
        problemas.append(f'o site não respondeu ({e.__class__.__name__}: {str(e)[:120]})')
    for c in amostra():
        try:
            vivo, _ = baixar(c)
        except Exception as e:
            if getattr(e, 'code', None) == 404 and not os.path.exists(os.path.join(R, c)):
                continue
            linhas.append(f'⚠️ {c}: não baixou ({e.__class__.__name__})'); continue
        vs = versoes(c)
        if not vs:
            problemas.append(f'{c}: está no ar mas não existe no repositório'); continue
        if any(vivo == v for v in vs):
            ok += 1; continue
        # não bate com nenhuma versão: mostra o que mudou de perigoso em relação à versão do repositório
        if c.endswith('.html'):
            a, b = sinais(vs[0]), sinais(vivo)
            dif = []
            for k in ('scripts externos', 'iframes', 'formulários', 'hosts externos'):
                novo = b[k] - a[k]
                if novo:
                    dif.append(f'{k} novos: ' + ', '.join(sorted(novo))[:300])
            if b['scripts no HTML'] > a['scripts no HTML']:
                dif.append(f"{b['scripts no HTML'] - a['scripts no HTML']} script(s) a mais no HTML")
            if a['regra de scripts'] and b['regra de scripts'] != a['regra de scripts']:
                dif.append('regra de scripts (CSP) removida ou alterada')
            problemas.append(f'{c}: o arquivo no ar é diferente do repositório' + (' — ' + '; '.join(dif) if dif else ''))
        else:
            problemas.append(f'{c}: o arquivo no ar é diferente do repositório (sha256 {hashlib.sha256(vivo).hexdigest()[:12]})')
    titulo = '❌ Vigia: o site no ar tem algo que não veio do repositório' if problemas else '✅ Vigia: o site no ar é igual ao repositório'
    texto = f'### {titulo}\n\n- arquivos conferidos e iguais: {ok}\n' + ''.join(f'- {x}\n' for x in linhas + problemas)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8').write(texto)
    print(texto)
    for p in problemas:
        print(f'::error::{p}')
    sys.exit(1 if problemas else 0)


if __name__ == '__main__':
    main()
