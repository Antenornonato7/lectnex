"""Novo Caged direto da fonte: o saldo de vagas entra no site minutos depois de o Ministério do Trabalho e Emprego publicar.

coletor/noticias.py chama rodar() a cada 2,5 min e grava a resposta em "resultados" no noticias-agora.json (branch 'ao-vivo').
A página só usa esse número enquanto data/calendario.json não tem o resultado (LX.comResultado em assets/lectnex-core.js): a tarefa
"Resultados do calendário" (12h40 e 16h40) continua sendo o registro oficial. Este robô nunca grava o calendário.

Fonte: página "Novo Caged" do gov.br e o Sumário Executivo (PDF) do mês. O robots.txt do gov.br libera essa área; o conteúdo é
CC BY-ND 3.0, por isso o nome da fonte vai junto do número. Só olha em dia de Caged na agenda.

O número só sai se tudo bater; qualquer dúvida devolve None e a página segue em "aguardando o número":
  1. a página já é a do mês que a agenda espera ("(nov)" no nome do evento) e o PDF está na pasta desse mês;
  2. o PDF traz o relatório desse mês (em dezembro vem antes o do ano inteiro, que não serve);
  3. saldo = admissões − desligamentos, exato, e o mesmo total aparece em pelo menos dois lugares do PDF (frase e tabelas).

Uso: python3 coletor/caged.py --hoje   sai com 0 se hoje tem Caged na agenda (o workflow só instala o leitor de PDF nesse caso)
     python3 coletor/caged.py          busca o mês que está na página agora e mostra o que leu, sem gravar nada
"""
import datetime as dt
import html
import io
import json
import re
import sys
import unicodedata
import urllib.parse
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
RAIZ = 'https://www.gov.br/trabalho-e-emprego/'
PAGINA = RAIZ + ('pt-br/acesso-a-informacao/acoes-e-programas/programas-projetos-acoes-obras-e-atividades/'
                 'estatisticas-trabalho/novo-caged')
FONTE = 'Ministério do Trabalho e Emprego'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; LectnexBot/1.0; +https://lectnex.com.br/)'}
MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
INICIO, FIM = dt.time(8, 0), dt.time(20, 0)
RITMO_H = 3         # nas 3 h depois do horário marcado olha em toda rodada (2,5 min); fora disso, uma vez a cada 10 min
MAIOR = 1_500_000   # nenhum mês chegou perto disso (o pior, abril de 2020, ficou abaixo de 1 milhão)
_ultima = None      # última vez que olhou a fonte neste processo


def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()


def baixar(url, limite=8_000_000):
    """(conteúdo, endereço final). Só lê o site do Ministério, mesmo se um link apontar para fora."""
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
        if not r.geturl().startswith(RAIZ):
            raise ValueError('endereço fora do site do Ministério')
        corpo = r.read(limite + 1)
    if len(corpo) > limite:
        raise ValueError('arquivo grande demais')
    return corpo, r.geturl()


def referencia(ev):
    """Mês do dado, tirado do nome do evento: 'Novo Caged — emprego formal (nov)' em 30/12/2026 → (2026, 11). Sem mês no nome, None."""
    m = re.search(r'\((jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\b', sem_acento(ev.get('evento') or ''))
    if not m:
        return None
    mes, dia = next(i for i, n in enumerate(MESES, 1) if n.startswith(m[1])), dt.date.fromisoformat(ev['data'])
    return (dia.year - 1 if mes >= dia.month else dia.year), mes


def mes_da_pagina(pagina):
    """Mês do título "Novo Caged - Novembro de 2026", ou None."""
    m = re.search(r'novo caged\s*[-–—]\s*([a-z]+) de (\d{4})', re.sub(r'\s+', ' ', sem_acento(html.unescape(re.sub(r'<[^>]+>', ' ', pagina)))))
    return (int(m[2]), MESES.index(m[1]) + 1) if m and m[1] in MESES else None


def link_sumario(pagina, base, ref):
    """PDF do Sumário Executivo na pasta do mês. O nome do arquivo muda todo mês; a pasta, não. Mais de um = dúvida = None."""
    ano, mes = ref
    achados = set()
    for h in re.findall(r'href="([^"]+)"', pagina):
        u = urllib.parse.urljoin(base, html.unescape(h)).split('#')[0]
        u = re.sub(r'/view/?$', '', u)
        nome = sem_acento(urllib.parse.unquote(u))
        if u.startswith(RAIZ) and f'/{ano}/{MESES[mes - 1]}/' in nome and re.search(r'/[^/]*sumario[^/]*\.pdf$', nome):
            achados.add(u)
    return achados.pop() if len(achados) == 1 else None


def texto_pdf(corpo):
    from pypdf import PdfReader
    return '\n'.join(p.extract_text() or '' for p in PdfReader(io.BytesIO(corpo)).pages[:40])


def inteiro(s):
    s = re.sub(r'\s', '', s).replace('−', '-').replace('–', '-')
    return int(s.replace('.', '')) if re.fullmatch(r'[+-]?\d{1,3}(\.\d{3})*', s) else None


def ler_sumario(texto, ref):
    """{'saldo', 'admissoes', 'desligamentos'} do mês, ou None se algo não bate.

    O PDF dá o mesmo total em três lugares: na frase de abertura e no total das tabelas por setor e por estado. Vale o que fecha a
    conta e aparece igual em pelo menos dois. A frase sozinha não basta: a de março de 2026 saiu com 288.208 no lugar de 228.208."""
    ano, mes = ref
    t = re.sub(r'\s+', ' ', sem_acento(texto))
    t = re.sub(r'([a-z])- ([a-z])', r'\1\2', t)         # palavra quebrada no fim da linha: "decor- reu"
    t = re.sub(r'(\d) ?\. ?(\d{3})(?!\d)', r'\1.\2', t)   # número quebrado pelo leitor: "2. 134.343"
    nome, N = f'{MESES[mes - 1]} de {ano}', r'([+\-−–]? ?\d[\d.]*)'
    # em dezembro o PDF traz antes um relatório do ano inteiro, com o próprio "Referência"
    t = ' '.join(q for q in re.split(r'(?=referencia ?:)', t) if re.match(rf'referencia ?: ?{nome}\b', q))
    achados = [m.groups() for m in re.finditer(rf'saldo de {N} (?:postos|empregos|vagas).{{0,120}}?decorreu de {N} admiss[a-z]+ e (?:de )?{N} desligamentos', t)][:1]
    for tab in re.split(r'(?=periodo ?:)', t):
        if re.match(rf'periodo ?:[ :]*{nome}\b', tab):
            m = re.search(rf' total {N} {N} {N}(?= |$)', tab)
            if m and 'admitidos desligados saldo' in tab[:m.start()]:
                achados.append((m[3], m[1], m[2]))
    votos = {}
    for a in achados:
        s, adm, des = (inteiro(x) for x in a)
        if None not in (s, adm, des) and adm - des == s and 0 < abs(s) < MAIOR and min(adm, des) > 300_000:
            votos[s, adm, des] = votos.get((s, adm, des), 0) + 1
    if len(votos) != 1 or max(votos.values()) < 2:
        return None
    s, adm, des = next(iter(votos))
    return {'saldo': s, 'admissoes': adm, 'desligamentos': des}


def milhar(n):
    return ('+' if n > 0 else '−') + f'{abs(n):,}'.replace(',', '.')


def direcao(saldo, consenso):
    """'acima' ou 'abaixo' do esperado, com a precisão da projeção ('+27,5 mil vagas (mediana…)'); None se em linha ou sem projeção."""
    m = re.match(r'^([+\-−]?) ?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?( mil)?(?: vagas| postos)?(?=$|[ (])', (consenso or '').strip())
    if not m:
        return None
    passo = (1000 if m[4] else 1) / 10 ** len(m[3] or '')
    esperado = round(int(m[2].replace('.', '') + (m[3] or '')) * (-1 if m[1] in ('-', '−') and m[1] else 1))
    dif = round(saldo / passo) - esperado
    return 'acima' if dif > 0 else 'abaixo' if dif < 0 else None


def buscar(ref, base=PAGINA):
    """Lê a fonte e devolve os números do mês pedido; None se ele ainda não saiu ou se algo não bate."""
    corpo, final = baixar(base)
    pagina = corpo.decode('utf-8', 'replace')
    if mes_da_pagina(pagina) != ref:
        return None
    url = link_sumario(pagina, final, ref)
    if not url:
        print('::warning::Caged: a página do mês saiu, mas sem um Sumário Executivo claro. O site segue aguardando.')
        return None
    r = ler_sumario(texto_pdf(baixar(url)[0]), ref)
    if not r:
        print('::warning::Caged: não consegui validar o número do Sumário Executivo. O site segue aguardando.')
        return None
    return r


def evento_de_hoje(eventos, dia):
    return next((e for e in eventos if e.get('data') == dia and e.get('tipo') == 'caged' and e.get('pais', 'BR') == 'BR'), None)


def hora_marcada(ev, agora):
    m = re.match(r'^(\d{1,2})h(\d{2})?$', ev.get('hora') or '')
    return agora.replace(hour=int(m[1]), minute=int(m[2] or 0), second=0, microsecond=0) if m else None


def vez_de_olhar(ev, agora, ultima):
    """Antes da hora marcada também olha (a cada 10 min): o Ministério muda o horário e a agenda pode estar errada."""
    if not INICIO <= agora.time() <= FIM:
        return False
    t = hora_marcada(ev, agora)
    perto = t and t <= agora <= t + dt.timedelta(hours=RITMO_H)
    return bool(perto) or ultima is None or agora - ultima >= dt.timedelta(minutes=10)


def rodar(antes, arq='data/calendario.json', agora=None, busca=None):
    """antes: o "resultados" que já está no ar. Devolve o de agora ({'data', 'itens'}); fora do dia, vazio."""
    global _ultima
    agora = agora or dt.datetime.now(BRT)
    dia = agora.date().isoformat()
    antes = antes if (antes or {}).get('data') == dia else {}
    ev = evento_de_hoje(json.load(open(arq, encoding='utf-8')).get('eventos') or [], dia)
    if not ev or antes.get('itens') or ev.get('resultado') not in (None, '') or not vez_de_olhar(ev, agora, _ultima):
        return antes
    ref = referencia(ev)
    if not ref:
        print('::warning::Caged: o nome do evento não diz o mês do dado. O site segue aguardando.')
        return antes
    _ultima = agora
    r = (busca or buscar)(ref)
    if not r:
        return antes
    item = {'tipo': 'caged', 'pais': 'BR', 'resultado': milhar(r['saldo']) + ' vagas', 'fonte': FONTE, 'visto': agora.strftime('%Hh%M')}
    d = direcao(r['saldo'], ev.get('consenso'))
    if d:
        item['surpresa'] = {'direcao': d}
    print(f"Caged no ar: {item['resultado']} ({r['admissoes']} admissões − {r['desligamentos']} desligamentos)")
    return {'data': dia, 'itens': [item]}


def main(args):
    hoje = dt.datetime.now(BRT).date().isoformat()
    if '--hoje' in args:
        ev = evento_de_hoje(json.load(open('data/calendario.json', encoding='utf-8')).get('eventos') or [], hoje)
        return 0 if ev and ev.get('resultado') in (None, '') else 1
    ref = mes_da_pagina(baixar(PAGINA)[0].decode('utf-8', 'replace'))
    r = buscar(ref) if ref else None
    print(ref, r, milhar(r['saldo']) if r else 'sem número')
    return 0 if r else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
