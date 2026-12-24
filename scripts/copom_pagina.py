"""Página copom.html: próxima reunião do Copom, Selic em vigor, calendário oficial e reação histórica do mercado.

Página estática (lida por buscadores e IAs sem JavaScript), regerada pelo robô "Página do Copom" duas vezes por dia.
Fontes:
  - calendário: data/copom-calendario.json (calendário oficial do BCB) + decisões já tomadas em LX.copom2026 (assets/lectnex-core.js)
  - Selic em vigor: BCB SGS 432 (meta Selic); sem rede, a última decisão de LX.copom2026
  - Focus por reunião: BCB Olinda, ExpectativasMercadoSelic (mediana, todos os respondentes); sem rede, coluna fica "—"
  - reação: data/reacoes.json (tipo copom), a mesma base de dados/copom.html
  - "o que esperar": data/copom.json, só quando é da próxima reunião (preenchido antes de cada Copom)
Uso: python3 scripts/copom_pagina.py   (imprime PAGINAS=copom.html se mudou, para o IndexNow)
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
from semana import head, foot, e, BASE, MESES, DIAS  # noqa: E402

BRT = dt.timezone(dt.timedelta(hours=-3))
HOJE = dt.datetime.now(BRT).date()
URL = BASE + 'copom.html'
R = os.path.join(os.path.dirname(__file__), '..')


def ler(p, padrao=None):
    try:
        return json.load(open(os.path.join(R, p), encoding='utf-8'))
    except Exception:
        return padrao


def http_json(url):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'lectnex-bot (+https://lectnex.com.br)'})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read())
    except Exception as ex:
        print(f'::warning::Sem resposta de {url.split("?")[0]}: {ex}')
        return None


def p2(v):
    return f'{v:.2f}'.replace('.', ',')


def dia_extenso(d, ano=True):
    return f'{d.day} de {MESES[d.month - 1]}' + (f' de {d.year}' if ano else '')


def decisoes():
    """Decisões já tomadas: [(data, selic, movimento)] a partir de LX.copom2026 (mantido pela rotina da noite)."""
    js = open(os.path.join(R, 'assets', 'lectnex-core.js'), encoding='utf-8').read()
    bloco = re.search(r'LX\.copom2026\s*=\s*\[(.*?)\];', js, re.S).group(1)
    out = []
    for d, txt in re.findall(r"\['(\d{4}-\d{2}-\d{2})',\s*'([^']*)'\]", bloco):
        m = re.match(r'([\d,]+)%\s*\((.*)\)', txt)
        if m:
            out.append((dt.date.fromisoformat(d), float(m.group(1).replace(',', '.')), m.group(2)))
    return sorted(out)


def selic_bcb():
    j = http_json('https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json')
    try:
        return float(j[-1]['valor']), j[-1]['data']
    except Exception:
        return None, None


def focus(reunioes):
    """Mediana do Focus para a Selic de cada reunião futura: {'R1/2027': (mediana, data_coleta)}."""
    out = {}
    for r in reunioes:
        d = r['decisao_d']
        if d < HOJE:
            continue
        idx = [x for x in reunioes if x['decisao_d'].year == d.year].index(r) + 1
        chave = f'R{idx}/{d.year}'
        q = urllib.parse.urlencode({'$top': 1, '$format': 'json', '$orderby': 'Data desc', '$select': 'Data,Reuniao,Mediana,baseCalculo',
                                    '$filter': f"Reuniao eq '{chave}' and baseCalculo eq 0"}, quote_via=urllib.parse.quote)
        j = http_json('https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoSelic?' + q)
        v = (j or {}).get('value') or []
        if v and v[0].get('Mediana') is not None:
            out[chave] = (float(v[0]['Mediana']), v[0].get('Data'))
        r['chave'] = chave
    return out


def focus_anual(fx=None, reunioes=()):
    """Grava data/focus.json (medianas anuais do Focus e a Selic esperada por reunião) para Agenda & Juros.

    A API do BCB recusa muitos navegadores fora do Brasil; o robô busca aqui e a página lê o arquivo.
    Mesma consulta de LX.loadFocus (assets/lectnex-core.js). Sem resposta, mantém o arquivo anterior.
    """
    anos = [str(HOJE.year + i) for i in range(4)]
    out = {}
    for ind in ['IPCA', 'Selic', 'PIB Total', 'Câmbio', 'IGP-M']:
        q = urllib.parse.urlencode({
            '$top': 40, '$filter': f"Indicador eq '{ind}' and baseCalculo eq 0", '$orderby': 'Data desc', '$format': 'json',
            '$select': 'Indicador,IndicadorDetalhe,Data,DataReferencia,Mediana,numeroRespondentes'}, quote_via=urllib.parse.quote)
        j = http_json('https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?' + q)
        rows = [r for r in ((j or {}).get('value') or []) if not r.get('IndicadorDetalhe') or r.get('IndicadorDetalhe') == 'null']
        if not rows:
            continue
        item = {'date': rows[0]['Data'], 'byYear': {}, 'prevByYear': {}}
        for a in anos:
            mesmo = [r for r in rows if r.get('DataReferencia') == a]
            if mesmo:
                item['byYear'][a] = mesmo[0]['Mediana']
                ant = next((r for r in mesmo if r['Data'] < mesmo[0]['Data']), None)
                if ant:
                    item['prevByYear'][a] = ant['Mediana']
        out[ind] = item
    # Selic esperada para cada reunião futura (mesma consulta da tabela do copom.html), para a faixa do Copom em Macro
    reun = {}
    for r in reunioes:
        f = (fx or {}).get(r.get('chave', ''))
        if f:
            reun[r['chave']] = {'decisao': r['decisao'], 'mediana': f[0], 'coleta': f[1]}
    antigo = ler('data/focus.json', {}) or {}
    if not any(v['byYear'] for v in out.values()):
        out = antigo.get('indicadores', {})
    if not reun:
        reun = antigo.get('reunioes', {})
    if not out and not reun:
        print('focus.json sem dados novos (mantido)')
        return
    novo = {'fonte': 'Banco Central do Brasil, Boletim Focus (mediana, todos os respondentes)',
            'indicadores': out, 'reunioes': reun}
    if antigo.get('indicadores') == out and antigo.get('reunioes') == reun:
        print('focus.json sem mudança')
        return
    novo['gerado_em'] = dt.datetime.now(BRT).strftime('%Y-%m-%dT%H:%M:%S-03:00')
    with open(os.path.join(R, 'data/focus.json'), 'w', encoding='utf-8') as f:
        json.dump(novo, f, ensure_ascii=False, indent=1)
    print('focus.json atualizado')


def reacao():
    regs = [x for x in (ler('data/reacoes.json', {}) or {}).get('registros', []) if x.get('tipo') == 'copom']
    def med(k):
        v = [abs(x[k]) for x in regs if isinstance(x.get(k), (int, float))]
        return (sum(v) / len(v), len(v)) if v else (None, 0)
    return len(regs), med('wdo'), med('di_bps')


def main():
    cal = ler('data/copom-calendario.json', {'reunioes': []})
    reun = cal['reunioes']
    for r in reun:
        r['decisao_d'] = dt.date.fromisoformat(r['decisao'])
        r['inicio_d'] = dt.date.fromisoformat(r['inicio'])
        r['ata_d'] = r['decisao_d'] + dt.timedelta(days=(1 - r['decisao_d'].weekday()) % 7 or 7)  # terça-feira seguinte
    dec = decisoes()
    selic, selic_data = selic_bcb()
    fonte_selic = 'Banco Central (SGS 432)'
    if selic is None and dec:
        selic, fonte_selic = dec[-1][1], 'última decisão do Copom'
    # desde quando a Selic está neste nível (última mudança)
    desde = next((d for d, v, mov in reversed(dec) if 'manuten' not in mov.lower()), None)
    ultima = dec[-1] if dec else None
    prox = next((r for r in sorted(reun, key=lambda x: x['decisao_d']) if r['decisao_d'] >= HOJE), None)
    fx = focus(reun)
    focus_anual(fx, reun)
    n_reac, (m_wdo, n_wdo), (m_di, n_di) = reacao()
    exp = ler('data/copom.json', {}) or {}
    exp_ok = prox and exp.get('data') == prox['decisao'] and exp.get('expectativa')

    # ---------- resposta direta (primeiro parágrafo: o que buscadores e IAs citam) ----------
    if prox:
        faltam = (prox['decisao_d'] - HOJE).days
        resp = (f'A próxima reunião do Copom é a {prox["numero"]}ª, em {prox["inicio_d"].day} e {dia_extenso(prox["decisao_d"])}. '
                f'A decisão sobre a Selic sai a partir das 18h30 de {DIAS[prox["decisao_d"].weekday()]}-feira, {prox["decisao_d"].strftime("%d/%m")}'
                .replace('sábado-feira', 'sábado').replace('domingo-feira', 'domingo') + f', e a ata, às 8h de {prox["ata_d"].strftime("%d/%m")}.')
    else:
        faltam, resp = None, 'O calendário de reuniões do próximo ano ainda não foi publicado pelo Banco Central.'
    resp_selic = (f' A Selic está em {p2(selic)}% ao ano' + (f' desde {desde.strftime("%d/%m/%Y")}' if desde else '')
                  + (f'; na última reunião, em {ultima[0].strftime("%d/%m/%Y")}, o Copom decidiu: {e(ultima[2])}.' if ultima else '.')) if selic else ''

    # ---------- calendário ----------
    linhas = ''
    for r in sorted(reun, key=lambda x: x['decisao_d']):
        d = r['decisao_d']; passou = d < HOJE
        decidido = next((x for x in dec if x[0] == d), None)
        f = fx.get(r.get('chave', ''))
        st = (f'<span class="font-semibold">{p2(decidido[1])}% ({e(decidido[2])})</span>' if decidido
              else '<span class="text-slate-500">aguardando comunicado</span>' if passou
              else '<span class="px-1.5 py-0.5 bg-lect-orange text-lect-navy font-bold text-[10px]">PRÓXIMA</span>' if r is prox else '')
        linhas += (f'<tr class="{"bg-lect-teal/10" if r is prox else ""}"><td class="py-2 pr-3 font-mono">{r["numero"]}ª</td>'
                   f'<td class="py-2 pr-3 whitespace-nowrap">{r["inicio_d"].strftime("%d")} e {d.strftime("%d/%m/%Y")}</td>'
                   f'<td class="py-2 pr-3 font-mono">{r["ata_d"].strftime("%d/%m")}</td>'
                   f'<td class="py-2 pr-3 font-mono">{p2(f[0]) + "%" if f else "—"}</td><td class="py-2">{st}</td></tr>')
    focus_nota = ''
    if fx:
        coleta = max(v[1] for v in fx.values() if v[1])
        focus_nota = f' Focus: mediana da Selic esperada para cada reunião, coleta de {dt.date.fromisoformat(coleta).strftime("%d/%m/%Y")} (Banco Central, todos os respondentes).'

    hist = ''.join(f'<tr><td class="py-1.5 pr-3 font-mono">{d.strftime("%d/%m/%Y")}</td><td class="py-1.5 pr-3 font-mono font-semibold">{p2(v)}%</td><td class="py-1.5">{e(m)}</td></tr>'
                   for d, v, m in reversed(dec))

    reac = ''
    if n_reac:
        reac = f'''
            <section class="term-panel p-5" aria-labelledby="cp-reac">
                <h2 id="cp-reac" class="font-display text-xl font-bold">Como o mercado costuma reagir ao Copom</h2>
                <p class="mt-2 text-sm text-slate-700 dark:text-slate-300">A decisão sai depois do fechamento da B3, então o mini índice (WIN) só reage na abertura do dia seguinte. Nas {n_reac} decisões medidas pelo Lectnex:</p>
                <dl class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="border border-slate-200 dark:border-lect-borderDark p-3"><dt class="term-label !mb-1">Dólar à vista (ref. WDO), 30 min após</dt><dd class="font-mono text-2xl font-bold">±{p2(m_wdo) if m_wdo is not None else "—"}%</dd><dd class="text-[11px] text-slate-500">tamanho médio do movimento · {n_wdo} decisões</dd></div>
                    <div class="border border-slate-200 dark:border-lect-borderDark p-3"><dt class="term-label !mb-1">Juro de 2 anos (ref. DI), no dia</dt><dd class="font-mono text-2xl font-bold">±{f"{m_di:.0f}" if m_di is not None else "—"} bps</dd><dd class="text-[11px] text-slate-500">tamanho médio do movimento · {n_di} decisões</dd></div>
                </dl>
                <p class="mt-3 text-sm"><a href="dados/copom.html" class="font-semibold text-lect-teal hover:underline">Histórico completo, decisão a decisão →</a></p>
                <p class="mt-1 text-[11px] text-slate-500">Média do tamanho do movimento, para cima ou para baixo. Histórico não garante a próxima reação.</p>
            </section>'''

    esperar = ''
    if exp_ok:
        x = exp['expectativa']
        fat = ''.join(f'<li><strong>{e(f.get("titulo"))}:</strong> {e(f.get("texto"))}</li>' for f in exp.get('fatores', [])[:4])
        esperar = f'''
            <section class="term-panel p-5 border-l-4 !border-l-lect-orange" aria-labelledby="cp-esp">
                <h2 id="cp-esp" class="font-display text-xl font-bold">O que o mercado espera para a {e(exp.get("reuniao") or "")} reunião</h2>
                <p class="mt-2 text-sm">{e(x.get("resumo"))}</p>
                {f'<ul class="mt-3 space-y-1.5 text-sm list-disc pl-5">{fat}</ul>' if fat else ''}
                <p class="mt-2 text-[11px] text-slate-500">Atualizado em {e((exp.get("atualizado_em") or "")[:10])}. Conteúdo educacional, não é recomendação.</p>
            </section>'''

    titulo = (f'Copom: próxima reunião em {prox["inicio_d"].strftime("%d")} e {prox["decisao_d"].strftime("%d/%m/%Y")}, Selic e calendário {prox["decisao_d"].year} | Lectnex'
              if prox else 'Copom: Selic em vigor e calendário de reuniões | Lectnex')
    desc = (f'Próxima reunião do Copom: {prox["inicio_d"].strftime("%d")} e {prox["decisao_d"].strftime("%d/%m/%Y")}, decisão às 18h30. '
            if prox else '') + (f'Selic em {p2(selic)}%. ' if selic else '') + 'Calendário oficial, ata, expectativa do Focus e como WDO e DI reagem.'
    anos = sorted({r['decisao_d'].year for r in reun})
    ld = [{'@type': 'WebPage', 'name': titulo.replace(' | Lectnex', ''), 'description': desc, 'url': URL, 'inLanguage': 'pt-BR',
           'dateModified': dt.datetime.now(BRT).isoformat(timespec='minutes'), 'publisher': {'@id': BASE + '#org'},
           'about': {'@type': 'Organization', 'name': 'Comitê de Política Monetária (Copom) do Banco Central do Brasil'}},
          {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Lectnex', 'item': BASE},
                                                         {'@type': 'ListItem', 'position': 2, 'name': 'Copom', 'item': URL}]}]
    ld += [{'@type': 'Event', 'name': f'{r["numero"]}ª reunião do Copom', 'startDate': r['inicio'], 'endDate': r['decisao'],
            'eventStatus': 'https://schema.org/EventScheduled', 'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
            'location': {'@type': 'Place', 'name': 'Banco Central do Brasil', 'address': 'Brasília, DF'},
            'organizer': {'@type': 'Organization', 'name': 'Banco Central do Brasil', 'url': 'https://www.bcb.gov.br'}}
           for r in reun if r['decisao_d'] >= HOJE]

    corpo = f'''
        <section class="border-b border-slate-300 dark:border-lect-borderDark grid-bg"><div class="max-w-5xl mx-auto px-4 sm:px-6 py-10">
            <nav class="font-mono text-[11px] text-slate-500" aria-label="Trilha"><a href="index.html" class="hover:text-lect-teal">Lectnex</a> / <a href="macro.html" class="hover:text-lect-teal">Agenda &amp; Juros</a> / Copom</nav>
            <span class="term-label text-lect-orange font-bold mt-3 block">POLÍTICA MONETÁRIA · BANCO CENTRAL DO BRASIL</span>
            <h1 class="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-1">Copom: próxima reunião, Selic e calendário {"–".join(map(str, anos))}</h1>
            <p id="cp-resposta" class="mt-3 text-base sm:text-lg text-slate-700 dark:text-slate-200 max-w-3xl leading-relaxed">{e(resp)}{resp_selic}</p>
            <div class="mt-4 flex flex-wrap gap-3 font-mono text-xs">
                {f'<span class="px-2 py-1 border border-lect-teal text-lect-teal font-bold" data-cp-alvo="{prox["decisao"]}T18:30:00-03:00">decisão em {prox["decisao_d"].strftime("%d/%m")}, 18h30</span>' if prox else ''}
                {f'<span class="px-2 py-1 border border-slate-300 dark:border-lect-borderDark">Selic {p2(selic)}% a.a. · {e(fonte_selic)}</span>' if selic else ''}
                <span class="px-2 py-1 border border-slate-300 dark:border-lect-borderDark">Atualizado em {HOJE.strftime("%d/%m/%Y")}</span>
            </div>
        </div></section>
        <div class="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid gap-6">
            {esperar}
            <section class="term-panel p-5" aria-labelledby="cp-cal">
                <h2 id="cp-cal" class="font-display text-xl font-bold">Calendário de reuniões do Copom {"–".join(map(str, anos))}</h2>
                <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">Cada reunião tem dois dias. A decisão sai a partir das 18h30 do segundo dia (horário de Brasília) e a ata às 8h da terça-feira seguinte.</p>
                <div class="mt-3 overflow-x-auto"><table class="w-full text-sm tabular-nums">
                    <thead><tr class="text-left font-mono text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-lect-borderDark"><th class="py-2 pr-3">Reunião</th><th class="py-2 pr-3">Datas</th><th class="py-2 pr-3">Ata</th><th class="py-2 pr-3">Focus</th><th class="py-2">Decisão</th></tr></thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-lect-borderDark">{linhas}</tbody></table></div>
                <p class="mt-2 text-[11px] text-slate-500">Fonte: <a href="{e(cal.get("fonte_url"))}" class="text-lect-teal underline" rel="noopener" target="_blank">{e(cal.get("fonte"))}</a>{e(focus_nota)}</p>
            </section>
            {reac}
            <section class="term-panel p-5" aria-labelledby="cp-hist">
                <h2 id="cp-hist" class="font-display text-xl font-bold">Decisões recentes do Copom</h2>
                <div class="mt-3 overflow-x-auto"><table class="w-full text-sm tabular-nums"><thead><tr class="text-left font-mono text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-lect-borderDark"><th class="py-2 pr-3">Data</th><th class="py-2 pr-3">Selic</th><th class="py-2">Movimento</th></tr></thead>
                <tbody class="divide-y divide-slate-100 dark:divide-lect-borderDark">{hist}</tbody></table></div>
                <p class="mt-2 text-[11px] text-slate-500">Fonte: comunicados do Copom, Banco Central do Brasil.</p>
            </section>
            <section class="term-panel p-5" aria-labelledby="cp-faq">
                <h2 id="cp-faq" class="font-display text-xl font-bold">Perguntas frequentes</h2>
                <h3 class="mt-4 font-semibold">O que é o Copom?</h3>
                <p class="mt-1 text-sm text-slate-700 dark:text-slate-300">O Comitê de Política Monetária do Banco Central define a meta da taxa Selic, a taxa básica de juros do Brasil. É formado pelo presidente e pelos diretores do BC e se reúne oito vezes por ano.</p>
                <h3 class="mt-4 font-semibold">Que horas sai a decisão do Copom?</h3>
                <p class="mt-1 text-sm text-slate-700 dark:text-slate-300">A partir das 18h30 (Brasília) do segundo dia da reunião, no site do Banco Central. Como a B3 já fechou, os contratos de juros (DI), o mini índice (WIN) e o mini dólar (WDO) reagem na abertura do pregão seguinte.</p>
                <h3 class="mt-4 font-semibold">Quando sai a ata do Copom?</h3>
                <p class="mt-1 text-sm text-slate-700 dark:text-slate-300">Às 8h da terça-feira seguinte à reunião. A ata explica os motivos da decisão e costuma mexer com os juros futuros quando muda o tom sobre os próximos passos.</p>
                <h3 class="mt-4 font-semibold">Por que a Selic mexe com o dólar e a bolsa?</h3>
                <p class="mt-1 text-sm text-slate-700 dark:text-slate-300">Juro mais alto torna a renda fixa brasileira mais atraente para o investidor de fora (tende a fortalecer o real) e encarece o crédito das empresas (tende a pesar nas ações). Juro mais baixo costuma ter o efeito contrário. Veja os caminhos completos em <a href="macro.html" class="text-lect-teal underline">Agenda &amp; Juros</a>.</p>
            </section>
            <p class="text-[11px] text-slate-500">Página atualizada automaticamente pelo Lectnex com dados públicos do Banco Central do Brasil. Conteúdo educacional, não é recomendação de investimento.</p>
        </div>
        <script>(function(){{var el=document.querySelector('[data-cp-alvo]');if(!el)return;var t=new Date(el.dataset.cpAlvo).getTime(),d=Math.ceil((t-Date.now())/864e5);if(d>=0)el.textContent=(d>1?'faltam '+d+' dias':d===1?'é amanhã':'é hoje')+' · '+el.textContent;}})();</script>
'''
    html = head(titulo, desc, URL, ld).replace('<base href="../">', '').replace('data-page="semana"', 'data-page="macro"').replace(
        'Gerado por scripts/semana.py', 'Gerado por scripts/copom_pagina.py') + corpo + foot()
    arq = os.path.join(R, 'copom.html')
    antigo = open(arq, encoding='utf-8').read() if os.path.exists(arq) else ''
    # a data de "atualizado" só muda quando o conteúdo muda (nada de data trocada sem mudança real)
    limpa = lambda s: re.sub(r'Atualizado em \d{2}/\d{2}/\d{4}', '', re.sub(r'"dateModified": "[^"]*"', '', s))
    if limpa(antigo) != limpa(html):
        open(arq, 'w', encoding='utf-8').write(html)
        print('::notice::copom.html atualizada')
        print('PAGINAS=copom.html')
    else:
        print('copom.html sem mudança')


if __name__ == '__main__':
    main()
