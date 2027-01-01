"""Resumo do dono: todo dia às 19h25 (Brasília), no chat PRIVADO do Telegram (TELEGRAM_ADMIN_CHAT_ID).

Junta o que o site já registra: Leitura do Dia (hora em que saiu), fechamento/placar do termômetro,
atualizações de cotação, falhas do monitor no dia, seguidores do canal e os eventos fortes de amanhã.
Nunca vai para o canal público. TESTE=1 manda mesmo assim (e marca como teste).
No domingo (e no teste) entra o radar de testes instáveis da semana, só quando há algum: ver instaveis().
"""
import datetime as dt
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
HOJE = AGORA.date()
TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip()
CHAT = os.environ.get('TELEGRAM_ADMIN_CHAT_ID', '').strip()
TESTE = os.environ.get('TESTE') == '1'
DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
e = lambda s: html.escape(str(s or ''), quote=False)


def ler(p):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return None


def git(*a):
    return subprocess.run(['git', *a], capture_output=True, text=True).stdout.strip()


def brt(iso):
    t = dt.datetime.fromisoformat(iso)
    return (t if t.tzinfo else t.replace(tzinfo=BRT)).astimezone(BRT)


def leitura():
    """Hora do 1º commit do dia em que data/leitura.json passou a ter a data de hoje."""
    for linha in reversed(git('log', '--since=2 days ago', '--format=%H %cI', '--', 'data/leitura.json').splitlines()):
        h, t = linha.split(' ', 1)
        try:
            d = json.loads(git('show', f'{h}:data/leitura.json'))
        except Exception:
            continue
        if d.get('data') == HOJE.isoformat():
            return brt(t).strftime('%Hh%M'), d.get('titulo'), d.get('tipo')
    return None, None, None


def seguidores():
    atual = (ler('data/telegram.json') or {}).get('seguidores')
    antes = None
    h = git('log', '-1', '--before', (AGORA - dt.timedelta(days=1)).isoformat(), '--format=%H', '--', 'data/telegram.json')
    if h:
        try:
            antes = json.loads(git('show', f'{h}:data/telegram.json')).get('seguidores')
        except Exception:
            pass
    return atual, antes


FALHA = ('failure', 'timed_out', 'startup_failure')
NOMES = {'pages build and deployment': 'publicação do site', 'Publicar site': 'publicação do site'}


def robos():
    """Execuções de hoje (BRT) de todos os workflows: quantas, quantas falharam e quais AINDA estão falhando
    (a última execução do dia falhou). Falha que a execução seguinte já resolveu aparece só como "resolvida"."""
    tk, repo = os.environ.get('GITHUB_TOKEN', ''), os.environ.get('GITHUB_REPOSITORY', 'Antenornonato7/lectnex')
    if not tk:
        return None
    ini = dt.datetime.combine(HOJE, dt.time(0), tzinfo=BRT).astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    runs = []
    for pg in range(1, 6):
        req = urllib.request.Request(f'https://api.github.com/repos/{repo}/actions/runs?per_page=100&page={pg}&created=%3E%3D{ini}',
                                     headers={'Authorization': f'Bearer {tk}', 'Accept': 'application/vnd.github+json'})
        lote = json.loads(urllib.request.urlopen(req, timeout=30).read()).get('workflow_runs', [])
        runs += lote
        if len(lote) < 100:
            break
    por = {}
    for r in sorted(runs, key=lambda r: r['created_at']):
        if r.get('status') != 'completed' or r.get('conclusion') in ('cancelled', 'skipped'):
            continue
        g = por.setdefault(r['name'], {'n': 0, 'f': 0, 'ultima': None})
        g['n'] += 1; g['f'] += r['conclusion'] in FALHA; g['ultima'] = r['conclusion']
    return por


def linha_robos():
    try:
        por = robos()
    except Exception as ex:
        return f'🤖 Robôs: não consegui ler o GitHub ({e(str(ex)[:80])})'
    if por is None:
        return None
    total, falhas = sum(g['n'] for g in por.values()), sum(g['f'] for g in por.values())
    ainda = [NOMES.get(k, k) for k, g in por.items() if g['ultima'] in FALHA]
    resolvidas = [NOMES.get(k, k) for k, g in por.items() if g['f'] and g['ultima'] not in FALHA]
    if not falhas:
        return f'🤖 Robôs: ✅ {total} execuções em {len(por)} robôs, nenhuma falha'
    t = f'🤖 Robôs: {total} execuções em {len(por)} robôs · {falhas} falha(s)'
    if resolvidas:
        t += ' · já resolvida(s): ' + ', '.join(e(x) for x in resolvidas)
    if ainda:
        t += '\n⚠️ <b>Ainda falhando:</b> ' + ', '.join(e(x) for x in ainda)
    return t


class _SemChave(urllib.request.HTTPRedirectHandler):
    """O registro de um job mora em outro endereço: o redirecionamento segue sem a chave do GitHub."""
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return urllib.request.Request(newurl)


def github(caminho, texto=False):
    tk, repo = os.environ.get('GITHUB_TOKEN', ''), os.environ.get('GITHUB_REPOSITORY', 'Antenornonato7/lectnex')
    req = urllib.request.Request(f'https://api.github.com/repos/{repo}/{caminho}', headers={'Authorization': f'Bearer {tk}', 'Accept': 'application/vnd.github+json'})
    r = urllib.request.build_opener(_SemChave).open(req, timeout=30).read()
    return r.decode('utf-8', 'replace') if texto else json.loads(r)


def conferencias(registro):
    """As conferências que um job do teste do site deu como erradas, {chave: texto}: linhas "ERRO ..." e "❌ ..." dos testes e os
    avisos de erro que eles mandam ao GitHub ("##[error]..."), sem a hora na frente e sem o detalhe que muda a cada rodada
    (": 89", ": [...]"). A chave ignora os números, para "CLS 0.177" e "CLS 0.212" contarem como a mesma conferência."""
    achadas = {}
    for linha in registro.splitlines():
        m = re.match(r'(?:\d{4}-\d\d-\d\dT[\d:.]+Z )?(?:ERRO +|❌ +|##\[error\])(.+)', linha)
        if not m or re.match(r'Process completed with exit code|The operation was canceled|The job (running|was)|The runner has', m.group(1)):
            continue
        c = re.sub(r': [\[{"\d−-].*$', '', m.group(1)).strip()[:120]
        if c:
            achadas.setdefault(re.sub(r'\d+([.,]\d+)?', '#', c), c)
    return achadas


def instaveis(api=github, agora=None, limite=40, prazo=90):
    """Radar da semana: conferências do teste do site (testes.yml) que falharam em 2 ou mais branches, ou que falharam num commit
    em que o mesmo teste também passou. É o retrato de teste que falha de vez em quando (ou de defeito que já estava na main),
    não de mudança que quebrou algo numa branch só.
    Lê no máximo `limite` execuções com falha e para de baixar registros depois de `prazo` segundos, para não atrasar o resumo.
    Devolve [((parte, conferência), {'n': falhas, 'branches': {...}, 'mesmo': passou no mesmo commit})], da mais repetida para a menos."""
    ini = ((agora or AGORA) - dt.timedelta(days=7)).astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    runs = []
    for pg in range(1, 11):
        lote = api(f'actions/workflows/testes.yml/runs?per_page=100&page={pg}&created=%3E%3D{ini}').get('workflow_runs', [])
        runs += lote
        if len(lote) < 100:
            break
    verdes = {r['head_sha'] for r in runs if r.get('conclusion') == 'success'}
    caidas = sorted((r for r in runs if r.get('status') == 'completed' and r.get('conclusion') == 'failure'), key=lambda r: r['created_at'], reverse=True)
    achados, fim = {}, time.monotonic() + prazo
    for r in caidas[:limite]:
        if time.monotonic() > fim:
            break
        for j in api(f"actions/runs/{r['id']}/jobs?per_page=100").get('jobs', []):
            if j.get('conclusion') != 'failure' or j.get('name') == 'repassar':   # repassar não testa nada: só passa a prévia ao robô
                continue
            try:
                lista = conferencias(api(f"actions/jobs/{j['id']}/logs", texto=True))
            except Exception:
                lista = {}
            if not lista:   # sem linha de erro de teste (instalação que caiu, tempo esgotado), vale o nome do passo que falhou
                passo = 'no passo ' + next((p['name'] for p in j.get('steps') or [] if p.get('conclusion') == 'failure'), 'desconhecido')[:60]
                lista = {passo: passo}
            for chave, texto in lista.items():
                a = achados.setdefault((j['name'], chave), {'texto': texto, 'n': 0, 'branches': set(), 'mesmo': False})
                a['n'] += 1; a['branches'].add(r.get('head_branch')); a['mesmo'] |= r['head_sha'] in verdes
    return sorted((((parte, a['texto']), a) for (parte, _), a in achados.items() if len(a['branches']) >= 2 or a['mesmo']), key=lambda x: (-x[1]['n'], x[0]))


def linhas_instaveis(achados, maximo=5):
    if not achados:
        return []
    L = ['🧪 <b>Testes instáveis na semana</b> (caíram em mais de uma branch, ou caíram e passaram no mesmo commit)']
    for (parte, c), a in achados[:maximo]:
        b = len(a['branches'])
        L.append(f"• {e(parte)}: “{e(c)}” · {a['n']} falha{'s' if a['n'] > 1 else ''} em {b} branch{'es' if b > 1 else ''}" + (', passou no mesmo commit' if a['mesmo'] else ''))
    if len(achados) > maximo:
        L.append(f'• e mais {len(achados) - maximo}')
    return L


def radar():
    """Só no domingo (ou no teste) e só quando há o que mostrar: semana sem teste instável não ganha linha."""
    if not (TESTE or HOJE.weekday() == 6) or not os.environ.get('GITHUB_TOKEN'):
        return []
    try:
        L = linhas_instaveis(instaveis())
    except Exception as ex:
        return [f'🧪 Testes instáveis: não consegui ler o GitHub ({e(str(ex)[:80])})'] if TESTE else []
    return L or (['🧪 Testes instáveis na semana: nenhum'] if TESTE else [])


def main():
    cal = ler('data/calendario.json') or {}
    eventos = cal.get('eventos', [])
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
    from ultimo_pregao import feriados
    feriado = HOJE.isoformat() in feriados()
    pregao = HOJE.weekday() < 5 and not feriado

    L = [f'📋 <b>Resumo do dia · {DIAS[HOJE.weekday()]} {HOJE:%d/%m}</b>' + (' <i>(teste)</i>' if TESTE else '')]
    L.append('🟢 Dia de pregão' if pregao else '⚪ Sem pregão hoje' + (' (feriado)' if feriado else ''))

    hora, titulo, tipo = leitura()
    if hora:
        atraso = ' ⚠️ depois das 9h' if int(hora[:2]) >= 9 else ''
        L.append(f'📰 Leitura saiu às {hora}{atraso}: “{e(titulo)}”')
    else:
        L.append('📰 ❌ Leitura de hoje <b>não saiu</b>')

    if pregao:
        dia = next((d for d in (ler('data/placar-termometro.json') or {}).get('dias', []) if d.get('data') == HOJE.isoformat()), None)
        if dia:
            partes = [f"{k.upper()} {'✅' if dia[k].get('acerto') else '❌'} ({dia[k].get('var_pct'):+.2f}%)".replace('.', ',') for k in ('win', 'wdo') if k in dia]
            L.append('🎯 Fechamento publicado · viés do modelo: ' + ' · '.join(partes))
        else:
            L.append('🎯 ⚠️ Sem registro do fechamento/placar de hoje (sai às 19h05)')
        n = sum(1 for t in git('log', '--since=1 day ago', '--format=%cI', '--', 'data/cotacoes.json').splitlines() if brt(t).date() == HOJE)
        L.append(f"💹 Cotações atualizadas {n}× no pregão" + (' ⚠️ (esperado ~18)' if n < 10 else ''))

    st = ler('data/status.json') or {}
    hoje_checks = [f for t, f in st.get('checks', []) if brt(t).date() == HOJE]
    falhas = {}
    for f in hoje_checks:
        for k in f:
            falhas[k] = falhas.get(k, 0) + 1
    if not hoje_checks:
        L.append('🩺 Monitor sem registros hoje')
    elif not falhas:
        L.append(f'🩺 Site: {len(hoje_checks)} verificações, nenhuma falha')
    else:
        L.append(f'🩺 Site: falhas em {len(falhas)} item(ns) — ' + '; '.join(f'{e(k)} ({n}h)' for k, n in sorted(falhas.items(), key=lambda x: -x[1])))

    lr = linha_robos()
    if lr:
        L.append(lr)
    L += radar()

    atual, antes = seguidores()
    if atual is not None:
        delta = f' ({atual - antes:+d} em 24h)' if antes is not None else ''
        L.append(f'👥 Canal @lectnex: {atual} seguidores{delta}')

    amanha = HOJE + dt.timedelta(days=1)
    fortes = [ev for ev in eventos if ev.get('data') == amanha.isoformat() and (ev.get('importancia') or 0) >= 3]
    if fortes:
        L.append(f'\n🗓️ <b>Amanhã ({DIAS[amanha.weekday()]})</b>')
        L += [f"• {e(ev.get('hora') or 'dia todo')} · {e(ev.get('evento'))}" for ev in sorted(fortes, key=lambda x: x.get('hora') or '')[:5]]

    L.append('\n<a href="https://lectnex.com.br/status.html">Status do site</a>')
    texto = '\n'.join(L)
    print(texto)

    if not (TOKEN and CHAT) or CHAT.startswith('@'):
        print('::warning::Sem TELEGRAM_ADMIN_CHAT_ID (chat privado): resumo não enviado.')
        return
    req = urllib.request.Request(f'https://api.telegram.org/bot{TOKEN}/sendMessage',
                                 data=json.dumps({'chat_id': CHAT, 'text': texto, 'parse_mode': 'HTML', 'disable_web_page_preview': True}).encode(),
                                 headers={'Content-Type': 'application/json'})
    try:
        urllib.request.urlopen(req, timeout=20).read()
        print('Resumo enviado.')
    except urllib.error.HTTPError as ex:
        print(f'::error::Telegram respondeu HTTP {ex.code}')
        sys.exit(1)


if __name__ == '__main__':
    main()
