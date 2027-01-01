"""Relógio do Lectnex: o único agendador do site.

Se uma tarefa falha, tenta de novo uma vez (3 min depois, dentro da janela). Se falhar duas vezes seguidas, avisa no
chat privado do Telegram pelo workflow "Alerta de falha" (um aviso por falha) e não insiste até o próximo horário.
Tarefa que lê uma fonte que às vezes recusa ou demora espera mais e tenta mais vezes antes de avisar (ver RETENTAR).
Execução que passou do tempo limite conta como falha. Se o GitHub não responder por um instante, o Relógio tenta de novo e
segue para a tarefa seguinte; só fica vermelho quando não consegue ler várias (ver LIMITE_SEM_RESPOSTA).
As tarefas de POR_EMAIL avisam também por e-mail: a frase vira um item vermelho do próprio Relógio (relogio.yml), porque
o GitHub só manda e-mail das execuções do dono, e as tarefas disparadas daqui são do robô.

Roda a cada ~10-30 min (agendamento do próprio GitHub e/ou um "pinger" externo que dispara este workflow)
e decide, pelo horário de Brasília, quais tarefas estão devidas. Dispara cada uma por workflow_dispatch.
É idempotente: se a tarefa já rodou no horário (ou está na fila), não dispara de novo — então pode ser
chamado várias vezes sem duplicar Telegram, fechamento etc.

Precisa de GITHUB_TOKEN com actions:write (o próprio do workflow). DRY=1 só mostra o que faria.
"""
import datetime as dt
import http.client
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
REPO = os.environ.get('GITHUB_REPOSITORY', 'Antenornonato7/lectnex')
TOKEN = os.environ.get('GITHUB_TOKEN', '')
DRY = os.environ.get('DRY') == '1'
API = f'https://api.github.com/repos/{REPO}/actions/workflows'
SEM_RESPOSTA = (OSError, http.client.HTTPException, json.JSONDecodeError)   # conexão caiu, demorou demais ou veio pela metade (HTTPError é OSError)
PAUSA_REDE = 2             # segundos antes de repetir uma leitura
LIMITE_SEM_RESPOSTA = 3    # tarefas seguidas sem resposta: o GitHub está fora, e o Relógio para e fica vermelho


def api(url, dados=None):
    req = urllib.request.Request(url, data=json.dumps(dados).encode() if dados is not None else None,
                                 headers={'Authorization': f'Bearer {TOKEN}', 'Accept': 'application/vnd.github+json',
                                          'X-GitHub-Api-Version': '2022-11-28'}, method='POST' if dados is not None else 'GET')
    # Leitura: até 3 tentativas quando a conexão cai ou o GitHub dá erro 5xx. Disparo (POST): uma só, porque ele pode ter
    # sido aceito antes de a resposta se perder; se não foi, a próxima rodada do Relógio dispara.
    for tentativa in range(1 if dados is not None else 3):
        if tentativa:
            time.sleep(PAUSA_REDE * tentativa)
        try:
            with urllib.request.urlopen(req, timeout=12) as r:
                corpo = r.read()
                return json.loads(corpo) if corpo else {}
        except SEM_RESPOSTA as ex:
            if isinstance(ex, urllib.error.HTTPError) and ex.code < 500:
                raise
            erro = ex
    raise erro


def pregao_hoje():
    if AGORA.weekday() >= 5:
        return False
    try:  # feriados da B3 pela mesma regra do site (independe de o calendário já trazer o feriado)
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
        from ultimo_pregao import feriados
        if AGORA.date().isoformat() in feriados():
            return False
    except Exception as ex:   # 01/01/2027: o arquivo da regra não vinha no checkout, e o feriado passou por dia de pregão
        print(f'::warning::Relógio sem a regra de feriados da B3 ({ex.__class__.__name__}); vale só o que o calendário diz')
    try:
        cal = json.load(open('data/calendario.json', encoding='utf-8'))
        return not any(e.get('data') == AGORA.date().isoformat() and ('B3 fechada' in (e.get('evento') or '') or e.get('tipo') == 'feriado-b3') for e in cal.get('eventos', []))
    except Exception:
        return True


def hm(s):
    h, m = map(int, s.split(':'))
    return AGORA.replace(hour=h, minute=m, second=0, microsecond=0)


# (arquivo, título da execução que conta como "já rodou", inputs, regra)
# regra: ('intervalo', minutos, janela) | ('horarios', [hh:mm...], janela_min) ; janela = função -> bool
PREGAO = pregao_hoje()
UTIL = AGORA.weekday() < 5
TAREFAS = [
    ('cotacoes.yml', None, {'forcar_mapa': 'false'}, ('intervalo', 25), lambda: PREGAO and hm('10:05') <= AGORA <= hm('18:50')),
    ('amplitude.yml', None, {}, ('intervalo', 55), lambda: PREGAO and hm('10:20') <= AGORA <= hm('19:15')),
    ('insiders.yml', None, {}, ('horarios', ['06:43'], 240), lambda: True),
    ('story-semana.yml', None, {}, ('horarios', ['19:47'], 120), lambda: AGORA.weekday() == 6),
    ('x-vespera.yml', None, {}, ('horarios', ['20:13'], 120), lambda: True),
    ('pro-ping.yml', None, {}, ('horarios', ['04:17', '16:17'], 180), lambda: True),
    ('fii-proventos.yml', None, {}, ('horarios', ['07:03', '19:53'], 180), lambda: UTIL),
    ('indices-mensais.yml', None, {}, ('horarios', ['19:37'], 180), lambda: UTIL),
    ('fundamentos.yml', None, {}, ('horarios', ['21:07'], 240), lambda: UTIL),
    ('pro-rf.yml', None, {}, ('horarios', ['10:47', '20:31'], 180), lambda: UTIL),
    ('monitor.yml', 'Monitor do site', {'teste': 'false'}, ('intervalo', 55), lambda: True),
    ('noticias.yml', None, {}, ('intervalo', 9), lambda: 6 <= AGORA.hour <= 23),
    ('curva.yml', None, {}, ('horarios', ['10:23', '13:23', '16:23', '18:23'], 120), lambda: UTIL),
    ('reacao.yml', None, {'teste': 'false'}, ('horarios', ['12:41', '13:11', '16:51', '19:41', '21:51'], 150), lambda: UTIL),  # 30/12/2026: logo depois de cada rodada de resultados do calendário (12h40, 16h40, 19h20 e 21h20)
    ('fechamento.yml', None, {'forcar': 'false'}, ('horarios', ['19:05'], 180), lambda: PREGAO),
    ('copom-pagina.yml', None, {}, ('horarios', ['07:33', '21:13'], 180), lambda: True),  # 17/12/2026: 21h13 pega a decisão das 18h30
    ('bcb.yml', None, {}, ('horarios', ['07:05', '10:05', '21:25'], 180), lambda: True),  # 20/12/2026: Selic, CDI e IPCA (IBGE 9h) → data/bcb.json
    ('ptax.yml', None, {}, ('horarios', ['10:17', '11:17', '12:17', '13:27', '16:07'], 50), lambda: UTIL),  # 20/12/2026: boletins da PTAX (10h a 13h) e o fechamento
    ('focus-semanal.yml', None, {}, ('horarios', ['08:47', '10:47'], 60), lambda: AGORA.weekday() in (0, 1)),  # 20/12/2026: Focus sai seg 8h25 (ter se feriado)
    ('coerencia-noturna.yml', None, {}, ('horarios', ['19:50'], 150), lambda: PREGAO),  # 17/12/2026: Ibovespa e dólar iguais em todos os blocos da home
    ('abertura.yml', None, {}, ('horarios', ['08:40'], 40), lambda: PREGAO),  # 18/12/2026: Abertura em 1 minuto (exterior de madrugada)
    ('mais-lidas.yml', None, {'teste': 'false'}, ('horarios', ['06:55'], 240), lambda: True),  # 18/12/2026: Mais lidas da semana (Analytics)
    ('focus-copom.yml', None, {}, ('horarios', ['07:55'], 240), lambda: AGORA.weekday() == 1),
    ('videos.yml', None, {}, ('horarios', ['07:20', '12:25', '18:45'], 120), lambda: True),  # episódios do Lex e Tio Beto na home (24/12/2026: lê o canal; saem às 12h10 ou 18h30)
    ('vigia.yml', 'Vigia do site', {'simular': 'false'}, ('horarios', ['06:35'], 240), lambda: True),  # 19/12/2026: vigia (site no ar = repositório)  # 18/12/2026: teste semanal do Focus na página Copom
    ('repor-dias.yml', None, {}, ('horarios', ['07:13'], 180), lambda: UTIL),
    ('resumo-dono.yml', 'Resumo do dia', {'teste': 'false'}, ('horarios', ['19:25'], 240), lambda: True),
    ('kit.yml', 'Kit do dia', {}, ('horarios', ['19:32'], 150), lambda: UTIL),
    ('plano-push.yml', 'Plano do Dia', {'teste': 'false'}, ('horarios', ['08:45'], 25), lambda: PREGAO),
    ('lembrete.yml', 'Lembrete manha', {'momento': 'manha'}, ('horarios', ['08:30'], 50), lambda: PREGAO),
    ('lembrete.yml', 'Lembrete noite', {'momento': 'noite'}, ('horarios', ['20:00'], 50), lambda: PREGAO),
    ('lembrete.yml', 'Lembrete fds', {'momento': 'fds'}, ('horarios', ['10:05'], 50), lambda: not PREGAO),
    ('lembrete.yml', 'Lembrete domingo', {'momento': 'domingo'}, ('horarios', ['18:00'], 50), lambda: not PREGAO and AGORA.weekday() != 5),
    ('checar-resultados.yml', 'Conferir resultados', {}, ('horarios', ['21:45'], 120), lambda: UTIL),
    ('telegram.yml', 'Telegram contar', {'acao': 'contar'}, ('horarios', ['08:17'], 240), lambda: True),
    ('termo.yml', None, {}, ('horarios', ['08:05'], 240), lambda: True),
    ('sinais.yml', 'Sinais da manhã', {}, ('horarios', ['07:22'], 25), lambda: PREGAO),
    ('primeira-tela.yml', 'Teste da primeira tela', {}, ('horarios', ['07:50'], 60), lambda: True),  # 20/11/2026: teste dos 15 segundos
    ('instagram.yml', 'Instagram renovar', {'acao': 'renovar'}, ('horarios', ['06:47'], 240), lambda: AGORA.weekday() == 0),
    ('antes.yml', 'Antes do dado', {'enviar': 'true'}, ('horarios', ['07:20'], 180), lambda: UTIL),
    ('coletor-cvm.yml', None, {}, ('horarios', ['07:17'], 360), lambda: AGORA.weekday() in (1, 2, 3, 4, 5)),
    ('semanal.yml', 'Resumo semanal enviar', {'enviar': 'true'}, ('horarios', ['10:17'], 360), lambda: AGORA.weekday() == 6),
    ('search-console.yml', 'Search Console semanal', {'teste': 'false'}, ('horarios', ['09:12'], 360), lambda: AGORA.weekday() == 0),
    ('teste-menu.yml', 'Teste do menu semanal', {'teste': 'false'}, ('horarios', ['09:27'], 360), lambda: AGORA.weekday() == 0 and AGORA.date() <= dt.date(2026, 12, 1)),
    # 19/11/2026: o carrossel de sábado deu lugar ao ranking de sexta e à agenda de segunda (padrão "um gráfico, uma conclusão")
    ('posts-semana.yml', 'Ranking da semana', {'tipo': 'ranking'}, ('horarios', ['19:52'], 180), lambda: AGORA.weekday() == 4),
    ('posts-semana.yml', 'Agenda da semana', {'tipo': 'agenda'}, ('horarios', ['07:47'], 180), lambda: AGORA.weekday() == 0),
    ('discord-plantao.yml', None, {'automatico': 'true'}, ('horarios', ['09:07', '13:07', '17:07', '21:07'], 120), lambda: True),
    ('instagram.yml', 'Instagram kit', {'acao': 'kit', 'pecas': ''}, ('horarios', ['19:40'], 150), lambda: UTIL),
    ('instagram.yml', 'Instagram kit', {'acao': 'kit', 'pecas': 'antes leitura termo'}, ('horarios', ['08:25'], 150), lambda: True),
    ('instagram.yml', 'Instagram vigia-kit', {'acao': 'vigia-kit', 'pecas': ''}, ('horarios', ['09:05'], 90), lambda: True),
    ('discord-desafio.yml', 'Discord desafio revelar', {'acao': 'revelar'}, ('horarios', ['21:40'], 120), lambda: UTIL),
    ('instagram.yml', 'Instagram redes', {'acao': 'redes', 'pecas': ''}, ('horarios', ['18:05'], 180), lambda: AGORA.weekday() == 6),
    ('resumo-site.yml', 'Resumo semanal do site', {'enviar': 'true'}, ('horarios', ['11:07'], 360), lambda: AGORA.weekday() == 6),
    # 20/12/2026: a taxa do momento do Tesouro Direto saiu do ar (HTTP 410) e o arquivo oficial do Tesouro Transparente
    # traz o fechamento do dia só no dia seguinte. Com a curva rodando só em dia útil, a de sexta (18/12) ficava para
    # segunda 10h23. Agora também roda cedo todo dia e no fim de semana, para o último pregão entrar assim que sair.
    ('curva.yml', None, {}, ('horarios', ['07:23'], 120), lambda: True),
    ('curva.yml', None, {}, ('horarios', ['10:23', '16:23'], 120), lambda: not UTIL),
]


FALHA = ('failure', 'timed_out', 'startup_failure')
ESPERA_RETENTAR = 3   # minutos depois de uma falha antes de tentar de novo
# tarefa → (minutos de espera depois de uma falha, tentativas antes de avisar), para fonte que recusa ou demora em certos horários
RETENTAR = {'fii-proventos.yml': (45, 3)}   # 31/12/2026: a B3 recusou às 20h (403) e insistir 10 min depois só repetiu a recusa


def quando(iso):
    return dt.datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(BRT)


def ultimas(arq, titulo):
    """Execuções recentes da tarefa, da mais nova para a mais antiga: {t, fim, estado}.
    estado: 'ok' (sucesso), 'falha', 'andando' (na fila ou rodando). Cancelada porque uma execução mais nova tomou o
    lugar dela é ignorada. Cancelada sem substituta é a que passou do tempo limite (o GitHub não diz "timed_out"): falha."""
    runs = api(f'{API}/{arq}/runs?per_page=15').get('workflow_runs', [])
    out = []
    for r in runs:
        if r.get('event') not in ('schedule', 'workflow_dispatch'):
            continue
        if titulo and not (r.get('display_title') or '').startswith(titulo):
            continue
        if r.get('status') != 'completed':
            estado = 'andando'
        elif r.get('conclusion') in FALHA:
            estado = 'falha'
        elif r.get('conclusion') == 'cancelled':
            if any(r['created_at'] < o['created_at'] <= (r.get('updated_at') or r['created_at']) for o in runs):
                continue
            estado = 'falha'
        else:
            estado = 'ok'
        out.append({'t': quando(r['created_at']), 'fim': quando(r.get('updated_at') or r['created_at']), 'estado': estado, 'url': r.get('html_url', '')})
    return sorted(out, key=lambda x: x['t'], reverse=True)


def devida(regra, runs, espera=ESPERA_RETENTAR, tentativas=2):
    """(disparar?, motivo, alerta). Depois de UMA falha, tenta de novo (passados `espera` min).
    Depois de DUAS falhas seguidas (ou `tentativas`, nas de horário), não insiste e devolve um alerta para o chat privado."""
    recente = lambda x: (AGORA - x['fim']).total_seconds() / 60 >= espera
    if regra[0] == 'intervalo':
        if not runs:
            return True, f'a cada {regra[1]} min', None
        seq = []
        for x in runs:   # falhas seguidas mais recentes
            if x['estado'] != 'falha':
                break
            seq.append(x)
        if runs[0]['estado'] == 'andando':
            return False, 'rodando agora', None
        if len(seq) >= 2:
            # continua no ritmo normal (fontes de dados voltam sozinhas), mas avisa uma vez por sequência de falhas
            alerta = {'chave': seq[-1]['t'].strftime('%Y-%m-%d %H:%M'), 'falhas': len(seq), 'url': seq[0]['url'], 'segue': True}
            return (AGORA - runs[0]['t']).total_seconds() / 60 >= regra[1], f'{len(seq)} falhas seguidas', alerta
        if len(seq) == 1 and recente(seq[0]):
            return True, 'tentando de novo após falha', None
        return (AGORA - runs[0]['t']).total_seconds() / 60 >= regra[1], f'a cada {regra[1]} min', None
    horarios, janela = regra[1], regra[2]
    passados = [hm(h) for h in horarios if hm(h) <= AGORA <= hm(h) + dt.timedelta(minutes=janela)]
    if not passados:
        return False, 'fora do horário', None
    slot = max(passados)
    deste = [x for x in runs if x['t'] >= slot - dt.timedelta(minutes=3)]
    if not deste:
        return True, f'horário {slot:%H:%M}', None
    if any(x['estado'] in ('ok', 'andando') for x in deste):
        return False, f'horário {slot:%H:%M}', None
    falhas = [x for x in deste if x['estado'] == 'falha']
    if len(falhas) >= tentativas:
        return False, f'horário {slot:%H:%M}: {len(falhas)} falhas, sem nova tentativa', {'chave': slot.strftime('%Y-%m-%d %H:%M'), 'falhas': len(falhas), 'url': falhas[0]['url']}
    if recente(falhas[0]):
        return True, f'horário {slot:%H:%M}: tentando de novo após falha', None
    return False, f'horário {slot:%H:%M}: falhou, nova tentativa {espera} min depois da falha', None


NOMES = {'videos.yml': 'Episódios da home', 'vigia.yml': 'Vigia do site', 'abertura.yml': 'Abertura do dia', 'mais-lidas.yml': 'Mais lidas', 'focus-copom.yml': 'Teste do Focus (Copom)', 'cotacoes.yml': 'Cotações das ações', 'amplitude.yml': 'Termômetro da bolsa', 'insiders.yml': 'Insiders da CVM', 'story-semana.yml': 'Story da semana que vem', 'x-vespera.yml': 'Post do X na véspera', 'pro-ping.yml': 'PRO: manter o banco acordado', 'fii-proventos.yml': 'Rendimentos dos FIIs', 'indices-mensais.yml': 'Índices mensais (Ibovespa e IFIX)', 'fundamentos.yml': 'Fundamentos (CVM) e FIIs', 'pro-rf.yml': 'PRO: Tesouro e previdência', 'monitor.yml': 'Monitor do site', 'noticias.yml': 'Notícias', 'curva.yml': 'Curva de juros',
         'reacao.yml': 'Reação do mercado', 'fechamento.yml': 'Fechamento do dia', 'copom-pagina.yml': 'Página do Copom', 'bcb.yml': 'Dados do Banco Central', 'ptax.yml': 'PTAX do Banco Central', 'focus-semanal.yml': 'Focus semanal do Banco Central', 'coerencia-noturna.yml': 'Coerência noturna da home', 'repor-dias.yml': 'Repor dias', 'resumo-dono.yml': 'Resumo do dono', 'kit.yml': 'Kit do dia',
         'lembrete.yml': 'Lembrete', 'checar-resultados.yml': 'Conferir resultados', 'telegram.yml': 'Contagem do Telegram', 'termo.yml': 'Termômetro',
         'sinais.yml': 'Sinais da manhã', 'primeira-tela.yml': 'Teste da primeira tela', 'instagram.yml': 'Instagram', 'antes.yml': 'Antes do dado', 'coletor-cvm.yml': 'Coletor CVM',
         'semanal.yml': 'Resumo semanal', 'carrossel.yml': 'Carrossel da semana', 'posts-semana.yml': 'Posts da semana', 'search-console.yml': 'Relatório do Google', 'teste-menu.yml': 'Teste do menu', 'resumo-site.yml': 'Resumo semanal do site', 'plano-push.yml': 'Lembrete do Plano do Dia (8h45)'}


# o que muda para quem usa enquanto a tarefa não volta (entra no aviso, para ele dizer se há pressa)
EFEITO = {'fii-proventos.yml': 'O PRO segue com os rendimentos e dividendos da última coleta que deu certo.'}


def alertar(arq, titulo, al):
    """Dispara o workflow "Alerta de falha" uma única vez por falha (o título da execução é a chave)."""
    chave = f"{arq.replace('.yml', '')}{' · ' + titulo if titulo else ''} · {al['chave']}"
    ja = api(f'{API}/alerta.yml/runs?per_page=30').get('workflow_runs', [])
    if any((r.get('display_title') or '') == f'Alerta {chave}' for r in ja):
        return False
    nome = NOMES.get(arq, arq) + (f' ({titulo})' if titulo and NOMES.get(arq) == 'Lembrete' else '')
    texto = (f"⚠️ Lectnex: {nome} falhou {al['falhas']} vezes seguidas (desde {al['chave'][-5:]}).\n"
             + ('Ela continua rodando no ritmo normal; aviso só uma vez até voltar a funcionar.' if al.get('segue') else 'O Relógio parou de insistir nesta tarefa até o próximo horário.')
             + (' ' + EFEITO[arq] if arq in EFEITO else '')
             + f" Log da última falha: {al['url']}")
    if not DRY:
        api(f'{API}/alerta.yml/dispatches', {'ref': 'main', 'inputs': {'chave': chave, 'texto': texto}})
    return True


POR_EMAIL = {'vigia.yml': 'Vigia do site'}   # tarefa → título das frases que ela deixa nos avisos da execução


def frases_email(arq, url):
    """[{frase, url}] da execução que falhou. Sem frase (a tarefa nem terminou), avisa assim mesmo."""
    nome, frases = POR_EMAIL[arq], []
    try:
        base = f'https://api.github.com/repos/{REPO}'
        for job in api(f"{base}/actions/runs/{re.search(r'/runs/([0-9]+)', url)[1]}/jobs")['jobs']:
            frases += [a['message'] for a in api(f"{base}/check-runs/{job['id']}/annotations?per_page=50") if a.get('title') == nome]
    except Exception as ex:   # o aviso sai de qualquer jeito, só que sem o detalhe
        print(f'::warning::{arq}: não consegui ler o motivo da falha ({ex.__class__.__name__})')
    out = []
    for f in frases or ['a conferência falhou duas vezes e não terminou']:
        teste = f.startswith('TESTE · ')
        out.append({'frase': ('TESTE · ' if teste else '') + f'{nome}: ' + f.removeprefix('TESTE · '), 'url': url})
    return out


def saida_email(avisos):
    if avisos and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write('avisos=' + json.dumps(avisos, ensure_ascii=False) + '\n')


def main():
    if os.environ.get('SIMULAR'):   # só monta o e-mail de exemplo a partir de uma execução de TESTE; não dispara nada
        n = os.environ['SIMULAR']
        avisos = [a for a in frases_email('vigia.yml', f'https://github.com/{REPO}/actions/runs/{n}') if a['frase'].startswith('TESTE')] if n.isdigit() else []
        print('Aviso de exemplo:', avisos or 'essa execução não é um TESTE do vigia')
        saida_email(avisos)
        return
    print(f'Relógio {AGORA:%a %d/%m %H:%M} (Brasília) · pregão hoje: {"sim" if PREGAO else "não"}')
    disparadas, alertas, mudas = [], [], 0
    for arq, titulo, inputs, regra, janela in TAREFAS:
        if not janela():
            continue
        try:
            runs = ultimas(arq, titulo)
            mudas = 0
            ok, motivo, alerta = devida(regra, runs, *RETENTAR.get(arq, ()))
            if alerta and alertar(arq, titulo, alerta):
                print(f'::warning::{arq}: {alerta["falhas"]} falhas seguidas, alerta enviado')
                alertas.append(arq)
                if arq in POR_EMAIL:
                    saida_email(frases_email(arq, alerta['url']))
        except urllib.error.HTTPError as ex:
            print(f'::warning::{arq}: não consegui ler as execuções (HTTP {ex.code})')
            if ex.code < 500:
                continue
            mudas += 1
        except SEM_RESPOSTA as ex:
            print(f'::warning::{arq}: o GitHub não respondeu ({ex.__class__.__name__}); fica para a próxima rodada')
            mudas += 1
        if mudas:
            if mudas >= LIMITE_SEM_RESPOSTA:
                print(f'::error::O GitHub não respondeu em {mudas} tarefas seguidas; o Relógio para aqui e tenta na próxima rodada.')
                sys.exit(1)
            continue
        if not ok:
            print(f'  · {arq}: em dia ({motivo})')
            continue
        print(f'  → {arq}: disparando ({motivo})')
        if not DRY:
            try:
                api(f'{API}/{arq}/dispatches', {'ref': 'main', 'inputs': inputs})
                disparadas.append(arq)
            except urllib.error.HTTPError as ex:
                print(f'::error::{arq}: falhou ao disparar (HTTP {ex.code}: {ex.read().decode()[:160]})')
            except SEM_RESPOSTA as ex:   # pode ter disparado: a próxima rodada confere antes de disparar outra vez
                print(f'::warning::{arq}: sem resposta ao disparar ({ex.__class__.__name__}); a próxima rodada confere')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(f"### Relógio {AGORA:%d/%m %H:%M}\n\n" + ('Disparadas: ' + ', '.join(disparadas) if disparadas else 'Nada devido agora.') + ('\n\nAlertas de falha: ' + ', '.join(alertas) if alertas else '') + '\n')


if __name__ == '__main__':
    main()
