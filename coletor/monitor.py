"""Monitor do lectnex.com.br: confere o site no ar como um visitante veria e avisa no Telegram (privado).

Checagens:
- Site: HTTPS válido (cadeado), página inicial respondendo e com a marca.
- Redirecionamentos: endereço antigo (github.io) e www levam a lectnex.com.br; http leva a https.
- Arquivos do site: CSS e JS principais carregam.
- Dados: cotações frescas no pregão, calendário do dia, Leitura do Dia publicada, curva de juros recente.

Avisa só quando algo MUDA (quebrou / voltou) e relembra a cada 6 h enquanto continuar quebrado.
Estado anterior em .monitor/estado.json (guardado pelo cache do Actions).

Segredos: TELEGRAM_BOT_TOKEN e TELEGRAM_ADMIN_CHAT_ID (seu chat PRIVADO com o bot, nunca o canal público).
Sem o chat privado, o job fica vermelho quando algo quebra (o GitHub avisa por e-mail).
TESTE=1 manda uma mensagem de teste.
"""
import datetime as dt
import json
import os
import re
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

SITE = 'https://lectnex.com.br/'
BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip()
CHAT = os.environ.get('TELEGRAM_ADMIN_CHAT_ID', '').strip()
TESTE = os.environ.get('TESTE') == '1'
ESTADO = '.monitor/estado.json'
DADOS = {}
UA = {'User-Agent': 'LectnexMonitor/1.0 (+https://lectnex.com.br/)', 'Cache-Control': 'no-cache'}


def get(url, timeout=20):
    sep = '&' if '?' in url else '?'
    req = urllib.request.Request(f'{url}{sep}m={int(AGORA.timestamp())}', headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.geturl(), r.read()


def erro_legivel(ex):
    if isinstance(ex, urllib.error.URLError) and isinstance(ex.reason, ssl.SSLError):
        return f'certificado HTTPS inválido ({ex.reason.__class__.__name__})'
    if isinstance(ex, ssl.SSLError) or 'CERTIFICATE' in str(ex).upper():
        return 'certificado HTTPS inválido'
    if isinstance(ex, urllib.error.HTTPError):
        return f'HTTP {ex.code}'
    if isinstance(ex, urllib.error.URLError):
        return f'sem resposta ({ex.reason})'
    return f'{ex.__class__.__name__}: {ex}'


def idade_h(iso):
    t = dt.datetime.fromisoformat(iso)
    if t.tzinfo is None:
        t = t.replace(tzinfo=BRT)
    return (AGORA - t).total_seconds() / 3600


def dia_brt(iso):
    """Data (em Brasília) de um horário ISO; aceita 'Z' e horário sem fuso (tratado como Brasília)."""
    t = dt.datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    if t.tzinfo is None:
        t = t.replace(tzinfo=BRT)
    return t.astimezone(BRT).date()


def sem_pregao():
    """Dias sem pregão pela regra da B3 (a mesma do site e do PRO). O calendário econômico só guarda os dias à frente:
    no Natal ele já não tinha a véspera, e os dados do último pregão apareciam como parados."""
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
    from ultimo_pregao import b3
    return b3(AGORA.year - 1) | b3(AGORA.year)


def abre_mais_tarde():
    """Quarta-feira de Cinzas: a B3 só abre às 13h."""
    ontem = AGORA.date() - dt.timedelta(days=1)
    return AGORA.weekday() == 2 and AGORA.month < 4 and ontem.isoformat() in sem_pregao()


def ultimo_pregao(fechados, incluir_hoje):
    """Último dia útil da B3: pula fim de semana e os dias marcados como 'B3 fechada' no calendário."""
    d = AGORA.date() if incluir_hoje else AGORA.date() - dt.timedelta(days=1)
    while d.weekday() >= 5 or d.isoformat() in fechados:
        d -= dt.timedelta(days=1)
    return d


def checar_dados(ler):
    """Alarme de dado parado: cada dado tem que ser do último pregão já encerrado.
    Fica em status.json ('dados') para o Lectnex PRO mostrar; não manda Telegram (o Telegram do dono é só para os posts)."""
    r = {}
    try:
        cal = ler('calendario.json')
        fechados = {e.get('data') for e in cal.get('eventos', []) if 'B3 fechada' in (e.get('evento') or '')}
    except Exception:
        fechados = set()
    fechados |= sem_pregao()
    minutos = AGORA.hour * 60 + AGORA.minute
    pregao_hoje = AGORA.weekday() < 5 and AGORA.date().isoformat() not in fechados
    ref = ultimo_pregao(fechados, pregao_hoje and minutos >= 18 * 60 + 30)       # cotações de fechamento já saíram
    ref_f = ultimo_pregao(fechados, pregao_hoje and minutos >= 19 * 60 + 45)     # fechamento roda às 19h05
    br = lambda d: d.strftime('%d/%m')
    try:
        cot = ler('cotacoes.json')
        itens = {i['ticker']: i for i in cot.get('itens', [])}
        ib = itens.get('IBOV')
        d = dia_brt(ib['hora']) if ib and ib.get('hora') else None
        r['Ibovespa'] = (bool(d and d >= ref), f'cotação de {br(d)}' if d else 'sem cotação')
        paradas = sorted((t, dia_brt(i['hora'])) for t, i in itens.items() if t != 'IBOV' and i.get('hora') and dia_brt(i['hora']) < ref)
        r['Ações do painel'] = (not paradas, 'todas do último pregão' if not paradas else
                                 f'{len(paradas)} parada(s): ' + ', '.join(f'{t} ({br(d)})' for t, d in paradas[:8]))
        me = cot.get('mapa_em')
        r['Mapa de calor'] = (bool(me and dia_brt(me) >= ref), f'atualizado em {br(dia_brt(me))}' if me else 'nunca atualizado')
    except Exception as ex:
        r['Ibovespa'] = (False, erro_legivel(ex))
    try:
        dias = ler('dias/indice.json').get('dias') or []
        ult = dt.date.fromisoformat(str(dias[-1])[:10]) if dias else None
        r['Fechamento do dia'] = (bool(ult and ult >= ref_f), f'último em {br(ult)}' if ult else 'nenhum')
    except Exception as ex:
        r['Fechamento do dia'] = (False, erro_legivel(ex))
    return r


def versao_no_ar():
    """O site no ar já tem o código mais novo da main? Lê a marca versao.json gravada a cada publicação.
    Só dados novos esperando é normal (a publicação dos robôs sai a cada 10 min). Código parado há mais de 45 min é falha:
    a publicação refaz sozinha depois de 20 min (scripts/publicacao_parada.py), então chegar aqui quer dizer que travou."""
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
    from publicacao_parada import eh_codigo
    try:
        _, _, b = get(SITE + 'versao.json')
        no_ar = json.loads(b)['sha']
    except urllib.error.HTTPError as ex:
        return (None, 'aguardando a primeira publicação marcada') if ex.code == 404 else (False, erro_legivel(ex))
    except Exception as ex:
        return (False, erro_legivel(ex))
    g = lambda *a: subprocess.run(['git', *a], capture_output=True, text=True).stdout.strip()
    if subprocess.run(['git', 'cat-file', '-e', no_ar + '^{commit}'], capture_output=True).returncode != 0:
        return (None, 'versão no ar mais nova que a cópia do monitor')
    parados = []
    for linha in g('log', '--reverse', '--format=%H %ct', f'{no_ar}..HEAD').splitlines():
        sha, ct = linha.split()
        if any(eh_codigo(a) for a in g('show', '--format=', '--name-only', sha).splitlines() if a):
            parados.append(int(ct))
    if not parados:
        return (True, 'no ar com a última mudança de código')
    desde = dt.datetime.fromtimestamp(parados[0], BRT)
    minutos = (AGORA - desde).total_seconds() / 60
    if minutos <= 45:
        return (True, f'mudança de {desde:%H:%M} sendo publicada')
    return (False, f'mudança de código de {desde:%d/%m %H:%M} ainda não está no ar')


def checar():
    """Devolve {nome: (ok: bool|None, detalhe)}; None = não se aplica agora."""
    r = {}
    html = ''
    try:
        st, final, corpo = get(SITE)
        html = corpo.decode('utf-8', 'replace')
        r['Site no ar (HTTPS)'] = (st == 200 and 'Lectnex' in html, f'HTTP {st}' + ('' if 'Lectnex' in html else ', página sem a marca'))
    except Exception as ex:
        r['Site no ar (HTTPS)'] = (False, erro_legivel(ex))

    for nome, url in (('Endereço antigo redireciona', 'https://antenornonato7.github.io/lectnex/'), ('www redireciona', 'https://www.lectnex.com.br/')):
        try:
            _, final, _ = get(url)
            host = urllib.parse.urlsplit(final).hostname
            r[nome] = (host == 'lectnex.com.br', f'termina em {host}')
        except Exception as ex:
            r[nome] = (False, erro_legivel(ex))

    try:
        _, final, _ = get('http://lectnex.com.br/')
        segura = final.startswith('https://')
        r['http leva para https'] = (segura, 'ok' if segura else 'falta marcar "Enforce HTTPS" em Settings → Pages')
    except Exception as ex:
        r['http leva para https'] = (False, erro_legivel(ex))

    if html:
        faltando = []
        for pat in (r'assets/lectnex-core\.js[^"\']*', r'assets/tailwind\.css[^"\']*', r'assets/lectnex\.css[^"\']*'):
            m = re.search(pat, html)
            if not m:
                continue
            try:
                st, _, b = get(SITE + m.group(0))
                if st != 200 or len(b) < 500:
                    faltando.append(m.group(0).split('?')[0])
            except Exception:
                faltando.append(m.group(0).split('?')[0])
        r['Arquivos do site (CSS/JS)'] = (not faltando, 'ok' if not faltando else 'falhou: ' + ', '.join(faltando))

    r['Site com a versão mais nova'] = versao_no_ar()

    def dados(arq):
        # Se o certificado falhar, lê pelo http para separar "problema de cadeado" de "dado atrasado".
        try:
            _, _, b = get(SITE + 'data/' + arq)
        except urllib.error.URLError as ex:
            if not isinstance(getattr(ex, 'reason', None), ssl.SSLError):
                raise
            _, _, b = get(SITE.replace('https://', 'http://') + 'data/' + arq)
        return json.loads(b)

    hoje = AGORA.date().isoformat()
    try:
        cal = dados('calendario.json')
        h = idade_h(cal['atualizado_em'])
        r['Calendário econômico'] = (h < 28, f'atualizado há {h:.0f} h')
        feriado = any(e.get('data') == hoje and 'B3 fechada' in (e.get('evento') or '') for e in cal.get('eventos', []))
    except Exception as ex:
        r['Calendário econômico'] = (False, erro_legivel(ex))
        feriado = False

    pregao = AGORA.weekday() < 5 and not feriado and hoje not in sem_pregao()
    minutos = AGORA.hour * 60 + AGORA.minute
    try:
        cot = dados('cotacoes.json')
        h = idade_h(cot['atualizado_em'])
        if pregao and (13 if abre_mais_tarde() else 10) * 60 + 45 <= minutos <= 18 * 60 + 45:
            r['Cotações das ações'] = (h < 1.5, f'atualizadas há {h * 60:.0f} min')
        else:
            r['Cotações das ações'] = (None, 'fora do pregão')
    except Exception as ex:
        r['Cotações das ações'] = (False, erro_legivel(ex))

    try:
        lei = dados('leitura.json')
        if minutos >= 9 * 60:
            r['Leitura do Dia'] = (lei.get('data') == hoje, f"edição de {lei.get('data')}")
        else:
            r['Leitura do Dia'] = (None, 'ainda não é 9h')
    except Exception as ex:
        r['Leitura do Dia'] = (False, erro_legivel(ex))

    try:
        cur = dados('curva.json')
        h = idade_h(cur['atualizado_em'])
        r['Curva de juros'] = (h < 96, f'atualizada há {h / 24:.1f} dias')
    except Exception as ex:
        r['Curva de juros'] = (False, erro_legivel(ex))
    global DADOS
    try:
        DADOS = checar_dados(dados)
    except Exception as ex:
        DADOS = {'Alarme de dado parado': (False, erro_legivel(ex))}
    return r


def telegram(texto):
    if not (TOKEN and CHAT):
        return False
    if CHAT.startswith('@'):
        print('::error::TELEGRAM_ADMIN_CHAT_ID deve ser o seu chat privado (número), não um canal público.')
        return False
    req = urllib.request.Request(
        f'https://api.telegram.org/bot{TOKEN}/sendMessage',
        data=json.dumps({'chat_id': CHAT, 'text': texto, 'parse_mode': 'HTML', 'disable_web_page_preview': True}).encode(),
        headers={'Content-Type': 'application/json'})
    for pausa in (0, 5, 20):   # 28/12/2026: a rede caiu por um instante e o aviso se perdeu
        time.sleep(pausa)
        try:
            urllib.request.urlopen(req, timeout=20).read()
            return True
        except urllib.error.HTTPError as ex:
            print(f'::warning::Telegram respondeu HTTP {ex.code} (abra o bot no Telegram e toque em Iniciar).')
            if ex.code < 500 and ex.code != 429:
                break
        except Exception as ex:
            print(f'::warning::Telegram indisponível: {ex.__class__.__name__}')
    return False


STATUS = 'data/status.json'


def historico():
    """Por dia (Brasília): hora em que a Leitura foi publicada e quantas atualizações de cotação houve (via git)."""
    def git(*a):
        return subprocess.run(['git', *a], capture_output=True, text=True).stdout.strip().splitlines()

    def brt(iso):
        return dt.datetime.fromisoformat(iso).astimezone(BRT)

    dias = {}
    for linha in reversed(git('log', '--since=9 days ago', '--format=%H %cI', '--', 'data/leitura.json')):
        h, t = linha.split(' ', 1)
        try:
            d = json.loads(subprocess.run(['git', 'show', f'{h}:data/leitura.json'], capture_output=True, text=True).stdout).get('data')
        except Exception:
            continue
        if d and d not in dias.setdefault('_lei', {}):
            dias['_lei'][d] = brt(t).strftime('%H:%M')
    cot = {}
    for t in git('log', '--since=9 days ago', '--format=%cI', '--', 'data/cotacoes.json'):
        d = brt(t).date().isoformat()
        cot[d] = cot.get(d, 0) + 1
    lei = dias.get('_lei', {})
    out = []
    for i in range(7, -1, -1):
        d = (AGORA.date() - dt.timedelta(days=i)).isoformat()
        out.append({'data': d, 'leitura': lei.get(d), 'cotacoes': cot.get(d, 0)})
    return out


def salvar_status(res, falhas):
    try:
        st = json.load(open(STATUS, encoding='utf-8'))
    except Exception:
        st = {}
    checks = [c for c in st.get('checks', []) if idade_h(c[0]) <= 24 * 7 + 1]
    checks.append([AGORA.isoformat(timespec='minutes'), sorted(falhas)])
    novo = {
        'atualizado_em': AGORA.isoformat(timespec='minutes'),
        'inicio': st.get('inicio') or AGORA.isoformat(timespec='minutes'),
        'agora': {k: [ok, det] for k, (ok, det) in res.items()},
        'dados': {k: [ok, det] for k, (ok, det) in DADOS.items()},
        'dados_em': AGORA.isoformat(timespec='minutes'),
        'checks': checks,
        'dias': historico(),
    }
    json.dump(novo, open(STATUS, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def main():
    if TESTE:
        ok = telegram('🩺 <b>Monitor Lectnex</b>\nTeste: os alertas do site vão chegar aqui, só para você.')
        print('Teste enviado.' if ok else '::error::Não consegui enviar o teste (confira TELEGRAM_ADMIN_CHAT_ID e se você tocou em Iniciar no bot).')
        sys.exit(0 if ok else 1)

    res = checar()
    try:
        antes = json.load(open(ESTADO, encoding='utf-8'))
    except Exception:
        antes = {}
    falhas_antes = set(antes.get('falhas', []))
    falhas = {k for k, (ok, _) in res.items() if ok is False}
    novas, voltaram = falhas - falhas_antes, falhas_antes - falhas
    ultimo = antes.get('ultimo_alerta')
    lembrar = bool(falhas) and not novas and (not ultimo or idade_h(ultimo) >= 6)

    linhas = []
    for k, (ok, det) in res.items():
        icone = '✅' if ok else ('⚪' if ok is None else '❌')
        linhas.append(f'{icone} {k}: {det}')
    linhas += [f"{'✅' if ok else '❌'} [dado] {k}: {det}" for k, (ok, det) in DADOS.items()]
    print('\n'.join(linhas))
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(f"### Monitor lectnex.com.br · {AGORA:%d/%m %H:%M} (Brasília)\n\n" + '\n'.join(f'- {l}' for l in linhas) + '\n')

    enviado, entregue = None, False
    if novas or voltaram or lembrar:
        partes = []
        if novas or lembrar:
            partes.append('🚨 <b>Algo quebrou no lectnex.com.br</b>' if novas else '⏰ <b>Ainda com problema no lectnex.com.br</b>')
            partes += [f'❌ {k}: {res[k][1]}' for k in sorted(falhas)]
        if voltaram:
            partes.append('✅ <b>Voltou ao normal</b>')
            partes += [f'✅ {k}' for k in sorted(voltaram)]
        partes.append(f'\n<i>{AGORA:%d/%m %H:%M} (Brasília)</i> · {SITE}')
        entregue = telegram('\n'.join(partes))
        if (novas or lembrar) and entregue:   # sem entrega, a próxima rodada tenta de novo (e não só daqui a 6 h)
            enviado = AGORA.isoformat(timespec='minutes')

    if os.environ.get('SALVAR_STATUS') == '1':
        salvar_status(res, falhas)
    os.makedirs(os.path.dirname(ESTADO), exist_ok=True)
    json.dump({'falhas': sorted(falhas), 'ultimo_alerta': enviado or (ultimo if falhas else None), 'em': AGORA.isoformat(timespec='minutes')},
              open(ESTADO, 'w', encoding='utf-8'), ensure_ascii=False)

    if not CHAT:
        print('::warning::Sem TELEGRAM_ADMIN_CHAT_ID: os alertas não chegam no Telegram (veja o passo a passo no topo de coletor/monitor.py).')
    for k in sorted(falhas):
        print(f'::error::{k}: {res[k][1]}')
    # Job vermelho (o GitHub avisa por e-mail) só quando há alerta novo/lembrete que não chegou no Telegram.
    if (novas or lembrar) and not entregue:
        sys.exit(1)


if __name__ == '__main__':
    main()
