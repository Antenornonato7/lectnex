"""Patrimônio líquido nos dois planos de contas da CVM: empresa comum (2.03) e banco (2.08, com o 2.03 sendo passivo). Uso: python3 tests/fundamentos_pl.py"""
import io, os, sys, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import cvm_fundamentos as F

CAB = 'CNPJ_CIA;DT_REFER;VERSAO;DENOM_CIA;ESCALA_MOEDA;ORDEM_EXERC;DT_FIM_EXERC;CD_CONTA;DS_CONTA;VL_CONTA'
L = lambda cnpj, cd, ds, v: f'{cnpj};2026-09-30;1;X;MIL;ÚLTIMO;2026-09-30;{cd};{ds};{v}'
bpp = '\n'.join([CAB, L('A', '2.03', 'Patrimônio Líquido Consolidado', 500), L('A', '2.03.01', 'Capital Social Realizado', 300), L('A', '2.01.04', 'Empréstimos e Financiamentos', 80),
                  L('B', '2.03', 'Passivos Financeiros ao Custo Amortizado', 9000), L('B', '2.08', 'Patrimônio Líquido Consolidado', 700), L('B', '2.08.09', 'Participação dos Acionistas Não Controladores', 10),
                  L('C', '2.03', 'Provisões', 40), L('C', '2.07', 'PATRIMONIO LIQUIDO', 60)])
b = io.BytesIO(); z = zipfile.ZipFile(b, 'w'); z.writestr('itr_cia_aberta_BPP_con_2026.csv', bpp.encode('latin1')); z.close()
V = F.Docs(); V.carregar(zipfile.ZipFile(io.BytesIO(b.getvalue())), 'itr_cia_aberta', 'ITR')
pl = {c: F.balanco({}, F.por_tipo(V, c, '2026-09-30', None)[4])['pl'] for c in 'ABC'}
assert pl == {'A': 500000, 'B': 700000, 'C': 60000}, pl
print('ok   patrimônio líquido certo em empresa comum e em banco', pl)
