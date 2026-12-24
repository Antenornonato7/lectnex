"""Vigia dos domínios e do e-mail: lectnex.com.br e lectnex.com, uma vez por dia.

Confere o que o Monitor do site não olha: quando o domínio vence, quando o cadeado (certificado HTTPS) vence e se a
proteção do e-mail continua de pé (SPF e DMARC dificultam golpe com e-mail em nome da Lectnex; MX é quem recebe).
As regras são do domaincheck (coletor/terceiros/domaincheck, cópia travada); aqui ficam a consulta ao DNS, o português e
a decisão de avisar ou não.

Como avisa: e-mail do GitHub. Cada aviso vira um item vermelho com o problema escrito no nome, que é o que aparece no
e-mail. Não usa o Telegram (o do dono é só para os posts) nem a página Status (é pública).
O workflow tem horário próprio de propósito: execução disparada pelo Relógio é do robô, e o GitHub não manda e-mail dela.

Para não repetir o mesmo alarme todo dia:
- ponto já conhecido (lista "conhecidos" em coletor/vigia_dominios.json) só aparece no relatório, sem e-mail;
- problema novo avisa no dia; se continuar, lembra a cada 7 dias (todo dia na última semana antes de vencer);
- consulta que falha só vira aviso no 3º dia seguido, para o vigia nunca ficar cego em silêncio.

Estado em .vigia-dominios/estado.json (cache do Actions). Sem segredos. SIMULAR=1 troca as respostas por um exemplo.
Uso: python3 coletor/vigia_dominios.py
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from terceiros.domaincheck import checks as dc  # noqa: E402

CONFIG = os.path.join(AQUI, 'vigia_dominios.json')
ESTADO = '.vigia-dominios/estado.json'
BRT = dt.timezone(dt.timedelta(hours=-3))
UA = {'User-Agent': 'LectnexVigiaDominios/1.0 (+https://lectnex.com.br/sobre.html)'}
SEM_LEITURA = 'SEM LEITURA'
LEMBRAR_DIAS, CEGO_DIAS = 7, 3
SELETORES = dc.DEFAULT_DKIM_SELECTORS + ['dkimprovmx1', 'dkimprovmx2']   # ImprovMX
NOMES = {'MX': 'Recebimento de e-mail (MX)', 'SPF': 'Quem pode enviar (SPF)', 'DMARC': 'Proteção contra golpe (DMARC)',
         'DKIM': 'Assinatura do e-mail (DKIM)', 'SSL': 'Cadeado do site', 'Registration': 'Vencimento do domínio'}


# ---------- consultas ----------

class FalhaDNS(Exception):
    """O DNS não respondeu direito. É diferente de "o registro não existe"."""


def dns(nome, tipo):
    """Consulta por HTTPS (Google e, de reserva, Cloudflare). Lista vazia = o registro não existe."""
    num, erro = {'TXT': 16, 'MX': 15}[tipo], None
    for base in ('https://dns.google/resolve', 'https://cloudflare-dns.com/dns-query'):
        try:
            req = urllib.request.Request(f'{base}?{urllib.parse.urlencode({"name": nome, "type": tipo})}',
                                         headers={**UA, 'Accept': 'application/dns-json'})
            with urllib.request.urlopen(req, timeout=15) as r:
                d = json.load(r)
            if d.get('Status') in (0, 3):
                return [a['data'] for a in d.get('Answer', []) if a.get('type') == num]
            erro = f'código {d.get("Status")}'
        except (OSError, ValueError) as ex:
            erro = ex.__class__.__name__
    raise FalhaDNS(f'{tipo} de {nome}: {erro}')


def txt(nome):
    # um TXT longo vem em pedaços entre aspas: "v=spf1 ..." "...": junta sem espaço, como manda a norma
    return [''.join(re.findall(r'"((?:[^"\\]|\\.)*)"', v)) if v.startswith('"') else v for v in dns(nome, 'TXT')]


def mx(nome):
    pares = (v.split(None, 1) for v in dns(nome, 'MX'))
    return sorted((int(p), h.rstrip('.')) for p, h in pares)


def certificado(host):
    for i in range(3):   # três tentativas, para uma queda de segundos não virar alarme
        try:
            return dc.tls_cert_expiry(host).astimezone(BRT)
        except dc.ssl.SSLCertVerificationError:
            raise
        except OSError:
            if i == 2:
                raise
            time.sleep(10)


def vencimento(rdap):
    """Data de vencimento no registro oficial; se ele não responder, tenta o rdap.org."""
    def buscar(dominio):
        try:
            req = urllib.request.Request(rdap, headers={**UA, 'Accept': 'application/rdap+json'})
            with urllib.request.urlopen(req, timeout=20) as r:
                for ev in json.load(r).get('events', []):
                    if ev.get('eventAction') == 'expiration':
                        d = dt.datetime.fromisoformat(ev['eventDate'].replace('Z', '+00:00'))
                        return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).astimezone(BRT)
        except (OSError, ValueError, KeyError) as ex:
            print(f'registro oficial não respondeu ({ex.__class__.__name__}), tentando rdap.org')
        d = dc.rdap_expiry(dominio)
        return d and d.astimezone(BRT)   # os dois vencem à noite: em UTC a data apareceria um dia depois
    return buscar


def conferir(d, agora):
    """[(checagem, nível, detalhe original)] de um domínio."""
    nome = d['nome']

    def guardado(ck, f, *a, **k):
        try:
            r = f(*a, **k)
            return (ck, r.status, r.detail)
        except FalhaDNS as ex:
            return (ck, SEM_LEITURA, str(ex))

    r = [guardado('MX', dc.check_mx, nome, mx)]
    recebe = r[0][1] in (dc.PASS, SEM_LEITURA)
    r.append(guardado('SPF', dc.check_spf, nome, txt, receives_mail=recebe))
    r.append(guardado('DMARC', dc.check_dmarc, nome, txt))
    if recebe:
        r.append(guardado('DKIM', dc.check_dkim, nome, SELETORES, txt))
    r.append(guardado('SSL', dc.check_ssl, d['site'], agora, certificado))
    ck, nivel, det = guardado('Registration', dc.check_registration, nome, agora, vencimento(d['rdap']))
    r.append((ck, SEM_LEITURA if nivel == dc.INFO else nivel, det))
    return r


# ---------- decisão: avisar ou não ----------

def dias(det):
    m = re.search(r'\((-?\d+) days\)', det)
    return int(m.group(1)) if m else None


def tipo(det):
    """O problema sem os números que mudam todo dia, para reconhecer que é o mesmo de ontem."""
    return re.sub(r'\d[\d-]*', '#', det)


def decidir(leituras, conhecidos, estado, hoje):
    """leituras: {domínio: [(checagem, nível, detalhe)]}. Devolve (avisos, situação por item, estado novo)."""
    avisos, situacao, novo = [], {}, {}
    for dom, itens in leituras.items():
        for ck, nivel, det in itens:
            chave, antes = f'{dom}|{ck}', estado.get(f'{dom}|{ck}', {})
            if nivel == SEM_LEITURA:
                n = antes.get('cego', 0) + 1
                # guarda o problema que já existia: a falha de leitura não o resolve nem o torna novo de novo
                e = {**antes, 'cego': n}
                situacao[chave] = 'sem leitura'
                if n >= CEGO_DIAS and (n - CEGO_DIAS) % LEMBRAR_DIAS == 0:
                    avisos.append((dom, ck, nivel, det)); situacao[chave] = 'avisou'
                novo[chave] = e
                continue
            if nivel in (dc.PASS, dc.INFO):
                situacao[chave] = 'ok'
                continue
            if ck == 'SSL' and nivel == dc.WARN:   # o cadeado renova sozinho perto do fim; só preocupa abaixo de 14 dias
                situacao[chave] = 'renova sozinho'
                continue
            if any(c['dominio'] == dom and c['checagem'] == ck and c['nivel'] == nivel and c['texto'] in det for c in conhecidos):
                situacao[chave] = 'conhecido'
                continue
            igual = antes.get('tipo') == tipo(det) and antes.get('nivel') == nivel
            passou = (hoje - dt.date.fromisoformat(antes['avisado'])).days if antes.get('avisado') else None
            n = dias(det)
            urgente = n is not None and n <= 7
            avisa = not igual or passou is None or passou >= LEMBRAR_DIAS or (urgente and passou >= 1)
            situacao[chave] = 'avisou' if avisa else 'já avisado'
            if avisa:
                avisos.append((dom, ck, nivel, det))
            novo[chave] = {'tipo': tipo(det), 'nivel': nivel, 'avisado': hoje.isoformat() if avisa else antes['avisado']}
    return avisos, situacao, novo


# ---------- português ----------

def data_br(det):
    m = re.search(r'(\d{4})-(\d\d)-(\d\d)', det)
    return f'{m.group(3)}/{m.group(2)}/{m.group(1)}' if m else '?'


def em_dias(n):
    return 'já venceu' if n < 0 else 'vence hoje' if n == 0 else 'vence amanhã' if n == 1 else f'vence em {n} dias'


def explicar(d, ck, nivel, det):
    """(frase curta, que vai no e-mail; o que fazer)."""
    nome, n = d['nome'], dias(det)
    if nivel == SEM_LEITURA:
        return (f'{nome}: não consegui conferir {NOMES[ck]}', 'Peça para o Claude olhar o vigia: a consulta está falhando.')
    if ck == 'Registration':
        return (f'{nome} {em_dias(n)} ({data_br(det)})', f'Renove no {d["renovar_em"]}. Se a renovação automática estiver ligada, confira se o cartão está válido.')
    if ck == 'SSL':
        if n is not None:
            return (f'Cadeado de {d["site"]} {em_dias(n)} ({data_br(det)})',
                    'Ele devia ter renovado sozinho. Peça para o Claude conferir.' if n < 30 else '')
        if 'not valid' in det:
            return (f'Cadeado de {d["site"]} está inválido', 'O navegador mostra "site não seguro". Peça para o Claude conferir.')
        return (f'{d["site"]} não abre com cadeado', 'Peça para o Claude conferir se o site está no ar.')
    if nivel == dc.PASS:
        return (f'{nome}: {NOMES[ck]} em ordem', '')
    if ck == 'DMARC':
        if 'No DMARC' in det:
            return (f'{nome} está sem proteção contra e-mail falso (DMARC)', f'Falta um registro TXT em _dmarc no DNS ({d["renovar_em"]}).')
        if 'p=none' in det:
            return (f'{nome}: a proteção contra e-mail falso (DMARC) só observa, não bloqueia', 'Alguém pode ter afrouxado a regra. Confira o DNS.')
        if 'no aggregate reports' in det and 'only applied' not in det:
            return (f'{nome}: a proteção contra e-mail falso (DMARC) funciona, mas sem relatórios', 'Opcional: ligar os relatórios mostra quem tenta usar o nome da Lectnex.')
        return (f'{nome}: a proteção contra e-mail falso (DMARC) está com erro', 'Confira o registro TXT em _dmarc.')
    if ck == 'SPF':
        if 'No SPF' in det:
            return (f'{nome} está sem a lista de quem pode enviar e-mail (SPF)', 'Falta um registro TXT que começa com v=spf1.')
        if 'sends no email' in det:
            return (f'{nome} não usa e-mail, mas não diz isso no DNS (SPF)', 'O ideal é um registro TXT v=spf1 -all.')
        if '~all' in det:
            return (f'{nome}: a lista de quem pode enviar e-mail (SPF) está no modo tolerante', 'Comum e aceitável junto com o DMARC.')
        return (f'{nome}: a lista de quem pode enviar e-mail (SPF) está com erro', 'Confira o registro TXT que começa com v=spf1.')
    if ck == 'MX':
        return (f'{nome} não recebe e-mail (sem MX)', 'Se este domínio devia receber e-mail, confira o DNS.')
    return (f'{nome}: não achei a assinatura do e-mail (DKIM)', 'Pode ser só um nome de chave que o vigia não conhece.')


ICONE = {'ok': '✅', 'conhecido': '🟡', 'renova sozinho': '✅', 'já avisado': '🔴', 'avisou': '🔴', 'sem leitura': '⚪'}
FRASE = {'conhecido': 'já conhecido, sem e-mail', 'já avisado': f'já avisado, lembro a cada {LEMBRAR_DIAS} dias', 'avisou': 'aviso por e-mail hoje',
         'sem leitura': f'não consegui ler hoje; aviso se passar de {CEGO_DIAS - 1} dias', 'renova sozinho': 'renova sozinho', 'ok': ''}


def relatorio(cfg, leituras, situacao, quando):
    L = [f'## Vigia dos domínios · {quando:%d/%m/%Y %H:%M} (Brasília)', '']
    for d in cfg['dominios']:
        L += [f'### {d["nome"]}', '']
        for ck, nivel, det in leituras[d['nome']]:
            sit = situacao[f'{d["nome"]}|{ck}']
            curto, fazer = explicar(d, ck, nivel, det)
            extra = f' ({FRASE[sit]})' if FRASE[sit] else ''
            L.append(f'- {ICONE[sit]} **{curto}**{extra}' + (f'. {fazer}' if fazer and sit != 'ok' else '') + f'  \n  <sub>{ck}: {det}</sub>')
        L.append('')
    return '\n'.join(L)


EXEMPLO = {   # só para mostrar como o aviso chega; nada disso é verdade
    'lectnex.com.br': [('Registration', dc.WARN, 'Expires 2027-10-24 (45 days); check auto-renew')],
    'lectnex.com': [('DMARC', dc.FAIL, "No DMARC record: spoofed email won't be blocked or reported")],
}


def main():
    cfg = json.load(open(CONFIG, encoding='utf-8'))
    agora = dt.datetime.now(dt.timezone.utc)
    simular = os.environ.get('SIMULAR') == '1'
    leituras = EXEMPLO if simular else {d['nome']: conferir(d, agora) for d in cfg['dominios']}
    try:
        estado = {} if simular else json.load(open(ESTADO, encoding='utf-8'))
    except (OSError, ValueError):
        estado = {}
    hoje = agora.astimezone(BRT).date()
    avisos, situacao, novo = decidir(leituras, [] if simular else cfg['conhecidos'], estado, hoje)
    texto = relatorio(cfg, leituras, situacao, agora.astimezone(BRT))
    print(texto)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(texto + '\n')
    por_nome = {d['nome']: d for d in cfg['dominios']}
    nomes = [('TESTE · ' if simular else '') + explicar(por_nome[a[0]], *a[1:])[0] for a in avisos]
    print('Avisos de hoje:', nomes or 'nenhum')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write('avisos=' + json.dumps(nomes, ensure_ascii=False) + '\n')
    if not simular:
        os.makedirs(os.path.dirname(ESTADO), exist_ok=True)
        json.dump(novo, open(ESTADO, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
