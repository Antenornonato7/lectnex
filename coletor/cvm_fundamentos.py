"""Fundamentos das companhias abertas a partir dos dados abertos da CVM (DFP anual e ITR trimestral) + cotação do Yahoo.

Grava:
  data/fundamentos/resumo.json      indicadores de todas as empresas com ação negociada (screener, rankings, comparador)
  data/fundamentos/<TICKER>.json    séries anuais e trimestrais de cada empresa (análise fundamentalista, valuation)
  data/fundamentos/resultados.json  últimos resultados trimestrais entregues à CVM (resultados corporativos)

Metodologia (documentada também no terminal):
  - demonstrações consolidadas quando existem, senão individuais; última versão entregue de cada documento;
  - valores em reais (escala MIL convertida); contas pelo código padrão da CVM (3.01 receita, 3.05 EBIT, 3.11 lucro do período,
    1 ativo, patrimônio líquido pelo nome da conta (2.03 nas empresas; 2.07 ou 2.08 nos bancos), 1.01.01 + 1.01.02 caixa e aplicações, 2.01.04 + 2.02.01 empréstimos e financiamentos);
  - 12 meses (TTM) = último ano fechado (DFP) + acumulado do ano corrente (ITR) − mesmo acumulado do ano anterior;
  - depreciação/amortização e dividendos/JCP pagos vêm da DFC; EBITDA = EBIT + D&A;
  - valor de mercado = soma de (preço × ações em circulação) de ON e PN quando os dois códigos existem; senão preço do código principal × total.
Só biblioteca padrão do Python.
"""
import csv, io, json, math, os, re, sys, time, unicodedata, urllib.request, zipfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone

BRT = timezone(timedelta(hours=-3))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'data', 'fundamentos')
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
CVM = 'https://dados.cvm.gov.br/dados/CIA_ABERTA'
csv.field_size_limit(50_000_000)
HOJE = datetime.now(BRT).date()   # dia de Brasília: o relógio do GitHub (UTC) vira o ano às 21h daqui


def baixar(url, tent=3):
    for i in range(tent):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
                return r.read()
        except Exception as e:
            if i == tent - 1:
                raise
            print(f'  nova tentativa ({e})'); time.sleep(5)


def zipar(url):
    return zipfile.ZipFile(io.BytesIO(baixar(url)))


def linhas(z, parte):
    nome = next((n for n in z.namelist() if parte.lower() in n.lower()), None)
    if not nome:
        return []
    return csv.DictReader(io.TextIOWrapper(z.open(nome), encoding='latin1'), delimiter=';')


def num(s):
    try:
        return float((s or '').replace(',', '.'))
    except ValueError:
        return None


# ---------- cadastro e tickers ----------
def cadastro():
    out = {}
    txt = baixar(f'{CVM}/CAD/DADOS/cad_cia_aberta.csv').decode('latin1')
    for r in csv.DictReader(io.StringIO(txt), delimiter=';'):
        if (r.get('SIT') or '').strip() != 'ATIVO':
            continue
        out[r['CNPJ_CIA']] = {'nome': (r.get('DENOM_COMERC') or r.get('DENOM_SOCIAL') or '').strip().title()[:60], 'setor': (r.get('SETOR_ATIV') or '').strip()[:60]}
    return out


def tickers():
    out = defaultdict(set)
    for a in (HOJE.year, HOJE.year - 1):
        try:
            z = zipar(f'{CVM}/DOC/FCA/DADOS/fca_cia_aberta_{a}.zip')
        except Exception as e:
            print(f'::warning title=FCA {a}::{e}'); continue
        for r in linhas(z, 'valor_mobiliario'):
            cod = (r.get('Codigo_Negociacao') or '').strip().upper()
            fim = (r.get('Data_Fim_Negociacao') or '').strip()
            mercado = (r.get('Mercado') or '') + (r.get('Segmento') or '')
            if not re.fullmatch(r'[A-Z]{4}\d{1,2}', cod) or (fim and fim < HOJE.isoformat()):
                continue
            if mercado and 'olsa' not in mercado:
                continue
            out[r['CNPJ_Companhia']].add(cod)
    pref = lambda t: (0 if t.endswith('11') else 1 if t.endswith('4') else 2 if t.endswith('3') else 3, t)
    return {k: sorted(v, key=pref) for k, v in out.items()}


# ---------- demonstrações ----------
GUARDA = {'3.01', '3.05', '3.09', '3.11', '3.09.01', '3.11.01', '1', '1.01.01', '1.01.02', '2.01.04', '2.02.01'}

PL = 'PL'


def sem_acento(t):
    return ''.join(c for c in unicodedata.normalize('NFD', (t or '').lower().strip()) if unicodedata.category(c) != 'Mn')


class Docs:
    """valores[cnpj][(dt_fim, dt_ini, ordem)][conta] = valor (R$), só a última versão de cada (cnpj, dt_refer)."""
    def __init__(self):
        self.v = defaultdict(lambda: defaultdict(dict))
        self.ds = defaultdict(lambda: defaultdict(dict))   # descrições, para achar D&A e dividendos na DFC
        self.tem_con = set(); self.con_anual = set()
        self.versao = {}

    def carregar(self, z, prefixo, tipo, so_faltando=False):
        """so_faltando: não mexe nos períodos que outro arquivo já trouxe (para completar o histórico com um arquivo mais antigo)."""
        ja = {c: set(d) for c, d in self.v.items()} if so_faltando else {}
        # consolidado e individual não se misturam. No arquivo antigo vale o que o balanço anual mostra: quem só passou a consolidar
        # nos trimestres deste ano ainda entregava o individual, e quem consolida no anual não recebe trimestre individual.
        tem_con = set(self.con_anual) if so_faltando else self.tem_con
        for grupo in ('con', 'ind'):
            for nome_dem in ('DRE', 'BPA', 'BPP', 'DFC_MI', 'DFC_MD'):
                for r in linhas(z, f'{prefixo}_{nome_dem}_{grupo}_'):
                    if (r.get('ORDEM_EXERC') or '') not in ('ÚLTIMO', 'PENÚLTIMO'):
                        continue
                    cnpj = r['CNPJ_CIA']
                    if grupo == 'ind' and cnpj in tem_con:
                        continue
                    if grupo == 'con':
                        tem_con.add(cnpj)
                        if tipo == 'DFP':
                            self.con_anual.add(cnpj)
                    chave_v = (cnpj, r['DT_REFER'], tipo)
                    ver = int(r.get('VERSAO') or 1)
                    if self.versao.get(chave_v, 0) > ver:
                        continue
                    self.versao[chave_v] = ver
                    cd = r['CD_CONTA']
                    # bancos e seguradoras usam outro plano de contas: neles o 2.03 é passivo, e o patrimônio líquido fica em 2.07, 2.08...
                    # por isso vale a conta de segundo nível que se chama patrimônio líquido, em qualquer código
                    if nome_dem == 'BPP' and re.fullmatch(r'2\.\d\d', cd) and sem_acento(r.get('DS_CONTA')).startswith('patrimonio liquido'):
                        cd = PL
                    if not (cd in GUARDA or cd == PL or (nome_dem.startswith('DFC') and (cd.startswith('6.01.01.') or cd.startswith('6.03.')))):
                        continue
                    v = num(r.get('VL_CONTA'))
                    if v is None:
                        continue
                    if (r.get('ESCALA_MOEDA') or '').upper().startswith('MIL'):
                        v *= 1000
                    k = (r['DT_FIM_EXERC'], r.get('DT_INI_EXERC') or '', nome_dem[:3])
                    if k in ja.get(cnpj, ()):
                        continue
                    self.v[cnpj][k][cd] = v
                    if nome_dem.startswith('DFC'):
                        self.ds[cnpj][k][r['CD_CONTA']] = (r.get('DS_CONTA') or '').lower()


def conta(d, *codigos):
    for c in codigos:
        if c in d:
            return d[c]
    return None


def soma_dfc(d, ds, teste):
    s = 0.0; achou = False
    for c, v in d.items():
        if c.count('.') >= 2 and teste(c, ds.get(c, '')):
            s += v; achou = True
    return s if achou else None


def da(d, ds):   # depreciação e amortização (ajustes do caixa operacional)
    return soma_dfc(d, ds, lambda c, t: c.startswith('6.01.01.') and ('deprec' in t or 'amortiz' in t or 'exaust' in t) and 'juros' not in t)


def divs(d, ds):  # dividendos e JCP pagos (atividades de financiamento), positivo
    s = soma_dfc(d, ds, lambda c, t: c.startswith('6.03.') and ('dividend' in t or 'juros sobre' in t or 'jscp' in t or 'jcp' in t))
    return abs(s) if s is not None else None


def fluxo(dre, dfc, dsdfc):
    lucro = conta(dre, '3.11', '3.09')
    return {'receita': conta(dre, '3.01'), 'ebit': conta(dre, '3.05'), 'lucro': lucro, 'lucro_ctrl': conta(dre, '3.11.01', '3.09.01') or lucro,
            'da': da(dfc, dsdfc) if dfc else None, 'divs': divs(dfc, dsdfc) if dfc else None}


def balanco(bpa, bpp):
    cx = (conta(bpa, '1.01.01') or 0) + (conta(bpa, '1.01.02') or 0)
    div = (conta(bpp, '2.01.04') or 0) + (conta(bpp, '2.02.01') or 0)
    pl = conta(bpp, PL)
    return {'ativo': conta(bpa, '1'), 'pl': pl, 'caixa': cx, 'divida': div}


def por_tipo(V, cnpj, fim, ini_ano):
    """devolve (dre, dfc, dsdfc, bpa, bpp) acumulados do início do exercício até 'fim'."""
    dre = dfc = bpa = bpp = None; dsd = {}
    melhor_dre = melhor_dfc = None
    for (f, i, dem), d in V.v[cnpj].items():
        if f != fim:
            continue
        if dem == 'DRE' and (melhor_dre is None or i < melhor_dre):   # o acumulado começa mais cedo
            melhor_dre, dre = i, d
        elif dem == 'DFC' and (melhor_dfc is None or i < melhor_dfc):
            melhor_dfc, dfc, dsd = i, d, V.ds[cnpj][(f, i, dem)]
        elif dem == 'BPA':
            bpa = d
        elif dem == 'BPP':
            bpp = d
    return dre or {}, dfc or {}, dsd, bpa or {}, bpp or {}


def tri(V, cnpj, fim):
    """valores só do trimestre que termina em 'fim' (linha de 3 meses da DRE), ou None."""
    f = datetime.strptime(fim, '%Y-%m-%d').date()
    for (ff, i, dem), d in V.v[cnpj].items():
        if ff == fim and dem == 'DRE' and i and (f - datetime.strptime(i, '%Y-%m-%d').date()).days < 100:
            return d
    return None


# ---------- cotações ----------
def yahoo(sym):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'https://query2.finance.yahoo.com/v8/finance/chart/{sym}.SA?interval=1d&range=1mo', headers=UA), timeout=20) as r:
            j = json.load(r)['chart']['result'][0]
        q = j['indicators']['quote'][0]; c = [x for x in q.get('close') or [] if x]; vol = [x for x in q.get('volume') or [] if x]
        p = j['meta'].get('regularMarketPrice') or (c[-1] if c else None)
        return {'preco': p, 'liq': (sum(vol[-21:]) / len(vol[-21:]) * p) if vol and p else None} if p else None
    except Exception:
        return None


def r2(v, d=4):
    return None if v is None or (isinstance(v, float) and (math.isnan(v) or math.isinf(v))) else round(v, d)


def div0(a, b):
    return a / b if a is not None and b not in (None, 0) else None


def main():
    os.makedirs(SAIDA, exist_ok=True)
    cad = cadastro(); tks = tickers()
    print('cadastro', len(cad), 'com ticker', len(tks))
    V = Docs(); cap = {}; entregas = []
    # O histórico mostra 5 anos, e cada arquivo anual traz também o ano anterior. De janeiro até a empresa entregar o balanço do ano
    # que acabou (em geral até março), o arquivo mais novo ainda não a traz: por isso são 5 arquivos, e não 4, e 3 de trimestres, e não 2.
    # Sem essa folga, na virada para 2027 o ano de 2021 e dois trimestres sumiram de quase todas as empresas.
    for a in [HOJE.year - k for k in range(1, 6)]:
        try:
            z = zipar(f'{CVM}/DOC/DFP/DADOS/dfp_cia_aberta_{a}.zip'); V.carregar(z, 'dfp_cia_aberta', 'DFP')
            for r in linhas(z, 'composicao_capital'):
                cap.setdefault(r['CNPJ_CIA'], []).append((r['DT_REFER'], r))
            print('DFP', a, 'ok')
        except Exception as e:
            print(f'::warning title=DFP {a}::{e}')
    for a in (HOJE.year - 1, HOJE.year, HOJE.year - 2):   # o mais antigo por último, só para completar o que faltar
        try:
            z = zipar(f'{CVM}/DOC/ITR/DADOS/itr_cia_aberta_{a}.zip'); V.carregar(z, 'itr_cia_aberta', 'ITR', so_faltando=a == HOJE.year - 2)
            for r in linhas(z, 'composicao_capital'):
                cap.setdefault(r['CNPJ_CIA'], []).append((r['DT_REFER'], r))
            for r in linhas(z, f'itr_cia_aberta_{a}.csv'):
                entregas.append(r)
            print('ITR', a, 'ok')
        except Exception as e:
            print(f'::warning title=ITR {a}::{e}')

    resumo, resultados = [], []
    alvo = [c for c in tks if c in cad and c in V.v]
    vigia = {'B3SA3', 'BPAC11', 'EMBR3', 'EMBJ3', 'CPLE3', 'CPLE6', 'ITUB4'}
    for c, l in tks.items():
        if vigia & set(l):
            print('diagnóstico', l[:3], 'cadastro' if c in cad else 'SEM CADASTRO', 'demonstrações' if c in V.v else 'SEM DEMONSTRAÇÕES', sorted({k[0] for k in V.v.get(c, {})})[-3:])
    print('empresas com demonstrações e ticker:', len(alvo))
    for n, cnpj in enumerate(alvo):
        fins = sorted({k[0] for k in V.v[cnpj]})
        anuais = [f for f in fins if f.endswith('-12-31')]
        if not anuais:
            continue
        fy = anuais[-1]; ult = fins[-1]
        # séries anuais
        serie_a = []
        for f in anuais[-5:]:
            dre, dfc, dsd, bpa, bpp = por_tipo(V, cnpj, f, None)
            x = fluxo(dre, dfc, dsd); x.update(balanco(bpa, bpp)); x['ano'] = int(f[:4]); serie_a.append(x)
        # TTM
        dre_fy, dfc_fy, ds_fy, bpa_u, bpp_u = por_tipo(V, cnpj, fy, None)
        T = fluxo(dre_fy, dfc_fy, ds_fy)
        if ult > fy:
            dre_c, dfc_c, ds_c, bpa_u, bpp_u = por_tipo(V, cnpj, ult, None)
            ant = str(int(ult[:4]) - 1) + ult[4:]
            dre_p, dfc_p, ds_p, _, _ = por_tipo(V, cnpj, ant, None)
            C, P = fluxo(dre_c, dfc_c, ds_c), fluxo(dre_p, dfc_p, ds_p)
            for k in T:
                T[k] = (T[k] + C[k] - P[k]) if None not in (T[k], C[k], P[k]) else (T[k] if C[k] is None else None)
        B = balanco(bpa_u, bpp_u)
        # trimestres (receita e lucro do trimestre)
        serie_t = []
        for f in [x for x in fins if x[5:] in ('03-31', '06-30', '09-30', '12-31')][-9:]:
            d = tri(V, cnpj, f)
            if d is None and f.endswith('-12-31'):   # 4º tri = ano − acumulado de 9 meses
                dre_a = por_tipo(V, cnpj, f, None)[0]; dre_9 = por_tipo(V, cnpj, f[:4] + '-09-30', None)[0]
                if dre_a and dre_9:
                    d = {c: dre_a[c] - dre_9.get(c, 0) for c in ('3.01', '3.05', '3.11', '3.09') if c in dre_a}
            if d:
                serie_t.append({'fim': f, 'receita': r2(conta(d, '3.01'), 0), 'ebit': r2(conta(d, '3.05'), 0), 'lucro': r2(conta(d, '3.11', '3.09'), 0)})
        # ações em circulação
        acoes = on = pn = None
        if cnpj in cap:
            dref, r = sorted(cap[cnpj], key=lambda x: x[0])[-1]
            def g(*pal):   # coluna pelo pedaço do nome (a CVM já mudou os nomes: ORDIN/ORDINARIA, PREF/PREFERENCIAL)
                k = next((c for c in r if c and all(p in c.upper() for p in pal)), None)
                return (num(r.get(k)) or 0) if k else 0
            on = g('ORDIN', 'INTEGR') - g('ORDIN', 'TESOURO')
            pn = g('PREF', 'INTEGR') - g('PREF', 'TESOURO')
            acoes = (g('TOTAL', 'INTEGR') - g('TOTAL', 'TESOURO')) or (on + pn) or None
        lista = tks[cnpj]; tk = lista[0]
        cot = {t: yahoo(t) for t in lista[:3]}; time.sleep(0.15)
        prin = cot.get(tk) or next((cot[t] for t in lista if cot.get(t)), None)
        if not prin:
            print('sem cotação no Yahoo:', lista[:3]); continue
        t3 = next((t for t in lista if t.endswith('3') and cot.get(t)), None); t4 = next((t for t in lista if (t.endswith('4') or t.endswith('5') or t.endswith('6')) and cot.get(t)), None)
        if t3 and t4 and on and pn:
            mcap = cot[t3]['preco'] * on + cot[t4]['preco'] * pn
        elif acoes:
            base = cot.get(t3) or cot.get(t4) or prin
            mcap = base['preco'] * acoes if not tk.endswith('11') or not (on or pn) else (cot.get(t3) or prin)['preco'] * acoes
        else:
            mcap = None
        # escala: parte das empresas informa a quantidade de ações em milhares; se o valor de mercado ficar irrisório perto do patrimônio, multiplica por mil
        if mcap and B['pl'] and B['pl'] > 0 and mcap / B['pl'] < 0.02:
            mcap *= 1000; acoes = acoes * 1000 if acoes else acoes
        fin = any(s in cad[cnpj]['setor'].lower() for s in ('banco', 'segur', 'financ', 'intermed', 'arrendamento', 'holding'))
        ebitda = (T['ebit'] + T['da']) if T['ebit'] is not None and T['da'] is not None else None
        ev = (mcap + B['divida'] - B['caixa']) if mcap is not None and not fin else None
        cagr = None
        rec = [x['receita'] for x in serie_a if x.get('receita')]
        if len(rec) >= 4 and rec[-4] and rec[-4] > 0 and rec[-1] > 0:
            cagr = (rec[-1] / rec[-4]) ** (1 / 3) - 1
        lucro = T['lucro_ctrl']
        item = {
            'tk': tk, 'tks': lista[:4], 'nome': cad[cnpj]['nome'], 'setor': cad[cnpj]['setor'], 'cnpj': cnpj, 'ref': ult, 'fin': fin,
            'preco': r2(prin['preco'], 2), 'liq': r2(prin['liq'], 0), 'mcap': r2(mcap, 0), 'acoes': r2(acoes, 0),
            'receita': r2(T['receita'], 0), 'ebit': r2(T['ebit'], 0), 'ebitda': r2(ebitda, 0), 'lucro': r2(lucro, 0), 'divs': r2(T['divs'], 0),
            'pl_cont': r2(B['pl'], 0), 'divida': r2(B['divida'], 0), 'caixa': r2(B['caixa'], 0), 'ativo': r2(B['ativo'], 0),
            'pl': r2(div0(mcap, lucro) if lucro and lucro > 0 else None, 2), 'pvp': r2(div0(mcap, B['pl']) if B['pl'] and B['pl'] > 0 else None, 2),
            'evebit': r2(div0(ev, T['ebit']) if T['ebit'] and T['ebit'] > 0 else None, 2), 'evebitda': r2(div0(ev, ebitda) if ebitda and ebitda > 0 else None, 2),
            'roe': r2(div0(lucro, B['pl']) if B['pl'] and B['pl'] > 0 else None), 'roic': r2(div0(T['ebit'] * 0.66, B['pl'] + B['divida'] - B['caixa']) if T['ebit'] is not None and B['pl'] and not fin and (B['pl'] + B['divida'] - B['caixa']) > 0 else None),
            'ml': r2(div0(lucro, T['receita'])), 'mebit': r2(div0(T['ebit'], T['receita']) if not fin else None),
            'dlebitda': r2(div0(B['divida'] - B['caixa'], ebitda) if ebitda and ebitda > 0 and not fin else None, 2),
            'dlpl': r2(div0(B['divida'] - B['caixa'], B['pl']) if B['pl'] and B['pl'] > 0 and not fin else None, 2),
            'dy': r2(div0(T['divs'], mcap)), 'payout': r2(div0(T['divs'], lucro) if lucro and lucro > 0 else None),
            'cagr': r2(cagr), 'lpa': r2(div0(lucro, acoes), 4), 'vpa': r2(div0(B['pl'], acoes), 4), 'dpa': r2(div0(T['divs'], acoes), 4),
        }
        resumo.append(item)
        det = {'tk': tk, 'nome': item['nome'], 'setor': item['setor'], 'cnpj': cnpj, 'ref': ult, 'fin': fin,
               'anual': [{k: (r2(v, 0) if isinstance(v, float) else v) for k, v in x.items()} for x in serie_a], 'trimestral': serie_t,
               'ttm': {k: r2(v, 0) for k, v in T.items()}, 'balanco': {k: r2(v, 0) for k, v in B.items()}, 'dpa_anual': [{'ano': x['ano'], 'dpa': r2(div0(x.get('divs'), acoes), 4)} for x in serie_a]}
        for t in lista[:4]:
            with open(os.path.join(SAIDA, f'{t}.json'), 'w', encoding='utf-8') as fh:
                json.dump(det, fh, ensure_ascii=False, separators=(',', ':'))
        # resultado mais recente: trimestre contra o mesmo trimestre do ano anterior
        if len(serie_t) >= 5:
            u, a = serie_t[-1], next((x for x in serie_t if x['fim'][:4] == str(int(serie_t[-1]['fim'][:4]) - 1) and x['fim'][5:] == serie_t[-1]['fim'][5:]), None)
            if a:
                resultados.append({'tk': tk, 'nome': item['nome'], 'fim': u['fim'], 'receita': u['receita'], 'lucro': u['lucro'],
                                   'rec_var': r2(div0(u['receita'] - a['receita'], abs(a['receita'])) if u['receita'] is not None and a['receita'] else None),
                                   'luc_var': r2(div0(u['lucro'] - a['lucro'], abs(a['lucro'])) if u['lucro'] is not None and a['lucro'] else None)})
        if n % 50 == 0:
            print(n, tk)
    receb = {}
    for r in entregas:
        c, d = r.get('CNPJ_CIA'), r.get('DT_RECEB') or ''
        if c and d > receb.get((c, r.get('DT_REFER')), ''):
            receb[(c, r.get('DT_REFER'))] = d
    por_cnpj = {x['tk']: x['cnpj'] for x in resumo}
    for x in resultados:
        x['receb'] = receb.get((por_cnpj[x['tk']], x['fim']))
    if len(resumo) < 100:
        print(f'::error::poucas empresas ({len(resumo)}), arquivos não gravados'); sys.exit(1)
    agora = datetime.now(BRT).isoformat(timespec='minutes')
    meta = {'atualizado_em': agora, 'fonte': 'CVM (DFP e ITR, dados abertos) · cotações Yahoo Finance', 'metodo': __doc__.split('Metodologia')[1].split('Só biblioteca')[0].strip()}
    with open(os.path.join(SAIDA, 'resumo.json'), 'w', encoding='utf-8') as fh:
        json.dump({**meta, 'empresas': sorted(resumo, key=lambda x: -(x['mcap'] or 0))}, fh, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(SAIDA, 'resultados.json'), 'w', encoding='utf-8') as fh:
        json.dump({**meta, 'resultados': sorted(resultados, key=lambda x: (x.get('receb') or x['fim']), reverse=True)[:300]}, fh, ensure_ascii=False, separators=(',', ':'))
    print('gravado:', len(resumo), 'empresas,', len(resultados), 'resultados')


if __name__ == '__main__':
    main()
