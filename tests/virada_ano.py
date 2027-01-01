"""Virada do ano nos fundamentos: o histórico fica com 5 anos e 9 trimestres em qualquer dia, com o balanço novo entregue por todas,
por parte ou por nenhuma empresa. Sem rede: a CVM é imitada com arquivos pequenos. Uso: python3 tests/virada_ano.py"""
import contextlib, io, json, os, sys, tempfile, zipfile
from datetime import date
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import cvm_fundamentos as F, fii_indicadores as I

N = 120   # o robô não grava com menos de 100 empresas
EMPRESAS = [f'E{i:03d}' for i in range(N)]
TK = {c: [f'{chr(65 + i // 26)}{chr(65 + i % 26)}XX3'] for i, c in enumerate(EMPRESAS)}
CAB = 'CNPJ_CIA;DT_REFER;VERSAO;ESCALA_MOEDA;ORDEM_EXERC;DT_INI_EXERC;DT_FIM_EXERC;CD_CONTA;DS_CONTA;VL_CONTA'
FIM_TRI = {1: '03-31', 2: '06-30', 3: '09-30'}


def receita(ano, tri=4):   # acumulado do ano até o trimestre: cada trimestre vale o ano
    return ano * tri


def arquivo(tipo, ano, docs, zerar=(), individual=(), so_individual_itr='E006'):
    """docs = [(empresa, trimestre)]; cada documento traz o período e o mesmo período do ano anterior, como na CVM."""
    P = {g: {d: [CAB] for d in ('DRE', 'BPA', 'BPP')} for g in ('con', 'ind')}
    for c, t in docs:
        dre, bpa, bpp = P['ind' if c in individual or (tipo == 'itr' and c == so_individual_itr) else 'con'].values()
        ref = f'{ano}-12-31' if tipo == 'dfp' else f'{ano}-{FIM_TRI[t]}'
        for ordem, a in (('ÚLTIMO', ano), ('PENÚLTIMO', ano - 1)):
            fim = f'{a}{ref[4:]}'
            L = lambda ini, fim, cd, ds, v: f'{c};{ref};1;UNIDADE;{ordem};{ini};{fim};{cd};{ds};{v}'
            dre += [L(f'{a}-01-01', fim, '3.01', 'Receita', receita(a, t)), L(f'{a}-01-01', fim, '3.11', 'Lucro', a)]
            if tipo == 'itr' and t > 1:   # a linha só do trimestre
                dre.append(L(f'{a}-{3 * t - 2:02d}-01', fim, '3.01', 'Receita', a))
            fb = fim if tipo == 'dfp' or ordem == 'ÚLTIMO' else f'{a}-12-31'   # no ITR o balanço comparado é o de dezembro
            v = 0 if c in zerar and ordem == 'PENÚLTIMO' else a
            bpa.append(L('', fb, '1', 'Ativo Total', v)); bpp.append(L('', fb, '2.03', 'Patrimônio Líquido', v))
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w') as z:
        for g, ds in P.items():
            for nome, l in ds.items():
                z.writestr(f'{tipo}_cia_aberta_{nome}_{g}_{ano}.csv', '\n'.join(l).encode('latin1'))
    return zipfile.ZipFile(b)


def rodar(hoje, dfp_novo, tri_novo=0):
    """dfp_novo: empresas que já entregaram o balanço do último ano fechado; tri_novo: quantos trimestres do ano corrente já saíram."""
    ult = hoje.year - 1

    def zipar(url):
        tipo = 'dfp' if '/DFP/' in url else 'itr'; ano = int(url[-8:-4])
        if tipo == 'dfp':
            docs = [(c, 4) for c in (EMPRESAS if ano < ult else dfp_novo if ano == ult else [])]
        else:
            docs = [(c, t) for c in EMPRESAS for t in (1, 2, 3) if ano <= ult or t <= tri_novo]
        if not docs:
            raise OSError('HTTP Error 404: Not Found')
        antigo = tipo == 'itr' and ano == hoje.year - 2   # três bancos com o balanço comparado zerado, e três empresas que só consolidam nos trimestres novos
        return arquivo(tipo, ano, docs, zerar=EMPRESAS[:3] if antigo else (), individual=EMPRESAS[3:6] if antigo or tipo == 'dfp' else ())

    with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
        F.HOJE, F.SAIDA, F.zipar = hoje, d, zipar
        F.cadastro = lambda: {c: {'nome': c, 'setor': 'Teste'} for c in EMPRESAS}
        F.tickers = lambda: TK
        F.yahoo = lambda t: {'preco': 10.0, 'liq': 1e6}
        F.time.sleep = lambda s: None
        F.main()
        return {c: json.load(open(os.path.join(d, TK[c][0] + '.json'), encoding='utf-8')) for c in EMPRESAS}


metade = set(EMPRESAS[::2])
for nome, hoje, dfp, tri in [
        ('31/12/2026, ano velho', date(2026, 12, 31), EMPRESAS, 3),
        ('01/01/2027, nenhum balanço novo', date(2027, 1, 1), (), 0),
        ('20/02/2027, metade entregou', date(2027, 2, 20), sorted(metade), 0),
        ('10/04/2027, todas entregaram', date(2027, 4, 10), EMPRESAS, 0),
        ('20/05/2027, com o 1º trimestre', date(2027, 5, 20), EMPRESAS, 1),
        ('01/01/2028, a virada seguinte', date(2028, 1, 1), (), 0)]:
    R = rodar(hoje, dfp, tri)
    for c, D in R.items():
        fim = hoje.year - (1 if c in dfp else 2)
        assert [x['ano'] for x in D['anual']] == list(range(fim - 4, fim + 1)), (nome, c, [x['ano'] for x in D['anual']])
        assert [x['receita'] for x in D['anual']] == [receita(a) for a in range(fim - 4, fim + 1)], (nome, c)
        assert all(x['ativo'] == x['ano'] == x['pl'] for x in D['anual']), (nome, c, 'balanço zerado ou trocado', D['anual'])
        if c == 'E006':   # anual consolidado e trimestre individual: não mistura os dois
            assert not D['trimestral'], (nome, c, D['trimestral'])
            continue
        assert len(D['trimestral']) == 9 and all(t['receita'] == int(t['fim'][:4]) for t in D['trimestral']), (nome, c, D['trimestral'])
        a, k = (hoje.year, tri) if tri else (hoje.year - 1, 3) if c not in dfp else (fim, 0)   # último trimestre entregue depois do balanço
        assert D['ttm']['receita'] == receita(fim) + receita(a, k) - receita(a - 1, k), (nome, c, '12 meses', D['ttm'])
    print(f'ok   {nome}: 5 anos e 9 trimestres nas {N} empresas')


# fundos imobiliários: 12 meses de rendimento em 1º de janeiro, e o código cortado na fonte não tira o fundo da lista
def zipar_fii(url):
    ano = int(url[-8:-4])
    if ano > 2026 or 'TRIMESTRAL' in url:
        raise OSError('HTTP Error 404: Not Found')
    meses = range(1, 12) if ano == 2026 else range(1, 13)   # dezembro de 2026 ainda não foi entregue
    g, c = ['CNPJ_Fundo_Classe;Data_Referencia;Codigo_ISIN;Nome_Fundo_Classe'], ['CNPJ_Fundo_Classe;Data_Referencia;Patrimonio_Liquido;Valor_Patrimonial_Cotas;Percentual_Dividend_Yield_Mes']
    for i, tk in enumerate(FIIS):
        for m in meses:
            g.append(f'{i};{ano}-{m:02d}-01;BR{tk[:4]}CTF{"" if i == 0 else "001"};{tk}'); c.append(f'{i};{ano}-{m:02d}-01;1000;10;0.01')
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w') as z:
        z.writestr(f'inf_mensal_fii_geral_{ano}.csv', '\n'.join(g).encode('latin1')); z.writestr(f'inf_mensal_fii_complemento_{ano}.csv', '\n'.join(c).encode('latin1'))
    return zipfile.ZipFile(b)


class Dia(date):
    today = classmethod(lambda cls: date(2027, 1, 1))


FIIS = [f'F{chr(65 + i // 26)}{chr(65 + i % 26)}X11' for i in range(50)]
with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
    I.PROV, I.SAIDA = os.path.join(d, 'prov.json'), os.path.join(d, 'fiis.json')
    json.dump({'fundos': {t: [] for t in FIIS}}, open(I.PROV, 'w', encoding='utf-8'))
    I.zipar, I.yahoo, I.date, I.time.sleep = zipar_fii, (lambda t: {'preco': 9.0, 'liq': 1e5}), Dia, (lambda s: None)
    I.main()
    R = json.load(open(I.SAIDA, encoding='utf-8'))['fiis']
assert {x['tk'] for x in R} == set(FIIS), set(FIIS) - {x['tk'] for x in R}
assert all([h['ref'] for h in x['dy_hist']] == ['2025-12'] + [f'2026-{m:02d}' for m in range(1, 12)] for x in R), R[0]['dy_hist']
print('ok   fundos imobiliários: 12 meses de rendimento em 01/01/2027')
