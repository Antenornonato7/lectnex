"""Contas de coletor/ritmo.py com dias feitos à mão, e o arquivo data/ritmo.json coerente."""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(R, 'coletor'))
import ritmo as M

erros = []
def confere(nome, veio, quer):
    print(('ok   ' if veio == quer else 'ERRO ') + f'{nome}: {veio}' + ('' if veio == quer else f' (esperado {quer})'))
    if veio != quer:
        erros.append(nome)

confere('andou: só cresce e repete a barra que falta', M.andou([None, 0, 10, None, -5, 3]), [None, 0, 10, 10, 15, 15])
confere('mediana e quartos', [M.quantil([4, 1, 3, 2, 5], p) for p in (.25, .5, .75)], [2, 3, 4])
dias = [(f'd{i:02d}', [0, 10 * (i + 1), 20 * (i + 1)]) for i in range(30)]
r = M.resumo(dias, 600, 3)
confere('metade do caminho na 2ª barra', r['feito'], [0, 50, 100])
confere('dia comum no meio da lista', r['p50'], [0, 155.0, 310.0])
confere('poucos dias: sem comparação', M.resumo(dias[:10], 600, 3), None)
confere('só os últimos 60', M.resumo([(f'{i:03d}', [0, 1, 2]) for i in range(90)], 600, 3)['de'], '030')
d = json.load(open(os.path.join(R, 'data/ritmo.json'), encoding='utf-8'))
for k, n, ini in (('ibov', 84, 600), ('dolar', 97, 540)):
    x = d[k]
    sobe = lambda v: all(a is None or b is None or a <= b + .11 for a, b in zip(v, v[1:]))
    confere(f'{k}: barras, começo e ordem', ([len(x[p]) for p in ('p25', 'p50', 'p75', 'feito')], x['inicio'], all(a <= b <= c for a, b, c in zip(x['p25'], x['p50'], x['p75'])), sobe(x['p50']), x['feito'][-1]), ([n] * 4, ini, True, True, 100))
sys.exit(1 if erros else 0)
