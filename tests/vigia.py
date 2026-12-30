"""Vigia de alterações: o site no ar (lectnex.com.br) é exatamente o que está no repositório?

Todo dia (Relógio, 6h35 de Brasília) baixa do site no ar as páginas e os scripts principais e compara byte a byte com a
versão do repositório. Como os robôs publicam o tempo todo, uma página do ar pode estar alguns minutos atrás da `main`:
ela vale se bater com o arquivo em qualquer um dos últimos 40 commits. Se não bater com nenhum, o vigia mostra o que
mudou de perigoso: script novo, endereço externo novo, iframe, formulário mandando dado para fora ou regra de scripts
(Content-Security-Policy) removida. Também confere se o domínio ainda é servido pelo GitHub Pages (domínio sequestrado
mostraria outro servidor). Qualquer problema = o workflow falha; o Relógio tenta de novo e, se falhar outra vez, manda o
aviso por e-mail com as frases curtas de `frases()` (ver coletor/relogio.py). Os detalhes, que podem citar endereço de
terceiros, ficam só no resumo da execução.
Uso: python3 tests/vigia.py   (precisa do histórico do git: checkout com fetch-depth 40)
SIMULAR=1 finge que a home foi alterada (só na memória; o site não é tocado) e marca tudo como TESTE.
"""
import hashlib
import os
import random
import re
import subprocess
import sys
import urllib.request

SITE = 'https://lectnex.com.br/'
AVISO = 'Vigia do site'   # título das frases curtas que o Relógio lê e põe no e-mail
MAX_FRASES = 5
R = os.path.join(os.path.dirname(__file__), '..')
FIXAS = ['index.html', 'macro.html', 'acoes.html', 'futuros.html', 'risco-diario.html', 'ferramentas.html', 'copom.html', 'hoje.html', 'sobre.html',
         'calculadora-ir-day-trade.html', 'glossario.html', 'manchetes.html', 'revisao-payroll.html', 'revisao-cpi.html', 'revisao-ipca.html', 'revisao-fed.html', 'pro/index.html',
         'assets/lectnex-core.js', 'assets/lectnex-home.js', 'assets/lectnex-pregao.js',
         'assets/lectnex.css', 'assets/tailwind.css', 'sw.js', 'pro/pro.js', 'pro/config.js', 'pro/sw.js']
UA = {'User-Agent': 'LectnexVigia/1.0 (+https://lectnex.com.br/sobre.html)', 'Cache-Control': 'no-cache'}


def git(*a):
    return subprocess.run(['git', *a], cwd=R, capture_output=True).stdout


def baixar(caminho):
    u = SITE + caminho + ('&' if '?' in caminho else '?') + 'vigia=' + str(random.randint(1, 10**9))
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30) as r:
        return r.read(), dict(r.headers)


def versoes(caminho, n=40):
    """Conteúdos do arquivo nos últimos n commits (mais novo primeiro), sem repetir."""
    vistos, out = set(), []
    for c in git('log', f'-{n}', '--format=%H', '--', caminho).decode().split():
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


def versao_antiga(caminho, vivo):
    """O arquivo no ar é uma versão mais velha do próprio site? Então é publicação parada, e não alteração."""
    global _historico
    if not _historico:
        git('fetch', '--quiet', '--deepen=400', 'origin')
        _historico = True
    return any(vivo == v for v in versoes(caminho, 440))


_historico = False


def limpo(t):
    """Texto vindo do site no ar numa linha só: quebra de linha viraria comando para o Actions."""
    return re.sub(r'\s+', ' ', t)


def frases(achados):
    """[(tipo, arquivo)] → frases curtas para o e-mail, a mais grave primeiro, sem nenhum texto copiado do site no ar."""
    por = {}
    for t, c in achados:
        por.setdefault(t, []).append(c)
    out = []
    if 'servidor' in por:
        out.append('o endereço lectnex.com.br está abrindo em outro servidor')
    if 'fora' in por:
        out.append('o site não respondeu')
    arq = [f'{c} no ar está diferente do original, com mudança suspeita' for c in por.get('codigo', [])]
    arq += [f'{c} no ar está diferente do original' for c in por.get('diferente', [])]
    arq += [f'{c} está no ar, mas não existe no original' for c in por.get('intruso', [])]
    if len(arq) > MAX_FRASES:
        arq = arq[:MAX_FRASES - 1] + [f'mais {len(arq) - MAX_FRASES + 1} arquivos diferentes do original']
    out += arq
    if 'atrasado' in por:
        out.append('o site no ar está parado numa versão antiga (não parece alteração)')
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
    simular = os.environ.get('SIMULAR') == '1'
    problemas, achados, ok, linhas = [], [], 0, []

    def problema(tipo, caminho, texto):
        achados.append((tipo, caminho)); problemas.append(limpo(texto))

    try:
        _, cab = baixar('index.html')
        servidor = cab.get('Server', '') + ' ' + cab.get('server', '')
        if 'GitHub' not in servidor:
            problema('servidor', '', f'o domínio não está sendo servido pelo GitHub Pages (servidor: {servidor.strip() or "?"}). Possível sequestro de domínio ou DNS alterado.')
    except Exception as e:
        problema('fora', '', f'o site não respondeu ({e.__class__.__name__}: {str(e)[:120]})')
    for c in amostra():
        try:
            vivo, _ = baixar(c)
        except Exception as e:
            if getattr(e, 'code', None) == 404 and not os.path.exists(os.path.join(R, c)):
                continue
            linhas.append(f'⚠️ {c}: não baixou ({e.__class__.__name__})'); continue
        if simular and c == 'index.html':
            vivo = vivo.replace(b'</body>', b'<script src="https://exemplo.invalid/teste.js"></script></body>')
        vs = versoes(c)
        if not vs:
            problema('intruso', c, f'{c}: está no ar mas não existe no repositório'); continue
        if any(vivo == v for v in vs):
            ok += 1; continue
        if versao_antiga(c, vivo):
            problema('atrasado', c, f'{c}: o arquivo no ar é uma versão antiga do repositório (publicação parada?)'); continue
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
            problema('codigo' if dif else 'diferente', c, f'{c}: o arquivo no ar é diferente do repositório' + (' — ' + '; '.join(dif) if dif else ''))
        else:
            problema('diferente', c, f'{c}: o arquivo no ar é diferente do repositório (sha256 {hashlib.sha256(vivo).hexdigest()[:12]})')
    marca = 'TESTE · ' if simular else ''
    titulo = marca + '❌ Vigia: o site no ar tem algo que não veio do repositório' if problemas else '✅ Vigia: o site no ar é igual ao repositório'
    if set(t for t, _ in achados) == {'atrasado'}:
        titulo = marca + '❌ Vigia: o site no ar está parado numa versão antiga'
    texto = f'### {titulo}\n\n- arquivos conferidos e iguais: {ok}\n' + ''.join(f'- {x}\n' for x in linhas + problemas)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8').write(texto)
    print(texto)
    for f in frases(achados):   # primeiro as frases do e-mail: o Actions guarda só 10 avisos por passo
        print(f'::error title={AVISO}::{marca}{f}')
    for p in problemas:
        print(f'::error::{p}')
    sys.exit(1 if problemas else 0)


if __name__ == '__main__':
    main()
