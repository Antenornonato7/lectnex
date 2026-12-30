"""Revisão do payroll (scripts/revisao_dado.py): os números da página são os de coletor/reacao.py. Uso: python3 tests/revisao.py"""
import json
import os
import sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(RAIZ, 'scripts'))
import revisao_dado as V  # noqa: E402

falhas = []


def confere(nome, veio, esperado):
    ok = veio == esperado
    print('ok  ' if ok else 'ERRO', nome, '' if ok else f': veio {veio}, esperado {esperado}')
    if not ok:
        falhas.append(nome)


vezes = {v['data']: v for v in V.montar('payroll')['vezes']}
regs = {r['data']: r for r in json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros'] if r['tipo'] == 'payroll'}
for dia in ('2026-09-04', '2026-10-02', '2026-11-06', '2026-12-04'):  # saem da página com o tempo, mas a conta continua conferida
    vezes[dia] = V.vez(regs[dia])
for dia, v in vezes.items():
    r, em = regs[dia], dict(v['dolar'])
    confere(f'{dia}: 30 min iguais aos gravados no site', (v['dolar30'], v['ibov30']), (r['wdo'], r['win']))
    confere(f'{dia}: Bolsa fechada marcada como no site', v['ibov_abertura'], bool(r.get('win_abertura')))
    confere(f'{dia}: a linha parte de zero e bate com a tabela', (em[0], em[5], em[30]), (0.0, v['dolar5'], v['dolar30']))
    confere(f'{dia}: de 30 min antes a 2 h depois', min(em) >= -30 and max(em) == 120, True)
confere('4/12: dólar em 5 e em 30 min', (vezes['2026-12-04']['dolar5'], vezes['2026-12-04']['dolar30']), (-0.437, -0.025))
confere('4/9: Bolsa fechada, a linha começa na abertura', vezes['2026-09-04']['ibov'][0], [35, -0.378])
confere('dólar do dia termina às 17h com o fechamento oficial', vezes['2026-12-04']['dia']['pontos'][-1], ['17:00', 5.708])
m = {'marcadores': [{'hora': h, 'titulo': t} for h, t in (('10:31', 'Payroll: EUA criam vagas'), ('10:32', 'Payroll: EUA criam vagas!'), ('10:40', 'Caged: emprego cresce no Brasil'), ('10:50', 'Petrobras sobe'))]}
confere('manchetes: só as do payroll, sem repetir', [x['hora'] for x in V.manchetes(m, 'payroll')], ['10:31'])

# CPI dos EUA (fase 2): mesma conta, com as vezes "em linha"
cpi = {v['data']: v for v in V.montar('cpi-eua')['vezes']}
rc = {r['data']: r for r in json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros'] if r['tipo'] == 'cpi-eua'}
for dia in ('2026-09-11', '2026-10-14', '2026-11-10', '2026-12-10'):
    v = cpi.get(dia) or V.vez(rc[dia]); em = dict(v['dolar'])
    confere(f'CPI {dia}: 30 min iguais aos gravados no site', (v['dolar30'], v['ibov30']), (rc[dia]['wdo'], rc[dia]['win']))
    confere(f'CPI {dia}: a linha parte de zero e bate com a tabela', (em[0], em[5], em[30]), (0.0, v['dolar5'], v['dolar30']))
confere('IPCA: o número cabe na tabela', V.curto('+0,36% no mês (4,82% em 12 meses)'), '+0,36%')
confere('CPI: o número cabe na tabela', V.curto('−0,1% no mês (núcleo: +0,2%); 12 meses: 3,7% (núcleo 2,9%)'), '−0,1% (núcleo +0,2%)')
m = {'marcadores': [{'hora': h, 'titulo': t} for h, t in (('10:31', 'Inflação ao consumidor nos EUA sobe 0,4%'), ('10:33', 'Ouro cai após CPI'), ('10:40', 'IPCA: inflação desacelera, diz IBGE'), ('10:50', 'Petrobras sobe'))]}
confere('CPI: manchetes só da inflação dos EUA', [x['hora'] for x in V.manchetes(m, 'cpi-eua')], ['10:31', '10:33'])

# IPCA (fase 3): sai às 9h em ponto. O dólar precisa do preço de antes das 9h ('antes', coletor/noticias.py); o Ibovespa conta da
# última barra da véspera (16h55), como reacao.py, e não do fechamento oficial
ipca = {v['data']: v for v in V.montar('ipca')['vezes']}
ri = {r['data']: r for r in json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros'] if r['tipo'] == 'ipca'}
for dia in ('2026-09-11', '2026-10-09', '2026-11-12', '2026-12-11'):
    v = ipca.get(dia) or V.vez(ri[dia])
    confere(f'IPCA {dia}: 30 min iguais aos gravados no site', (v['dolar30'], v['ibov30'], v['ibov_abertura']), (ri[dia]['wdo'], ri[dia]['win'], True))
for dia in ('2026-11-12', '2026-12-11'):
    v = ipca.get(dia) or V.vez(ri[dia]); em = dict(v['dolar'])
    confere(f'IPCA {dia}: com o dólar de antes das 9h, a linha parte de zero e bate com a tabela', (em[0], em[5], em[30], v.get('dolar_sem_linha')), (0.0, v['dolar5'], v['dolar30'], None))
    confere(f'IPCA {dia}: o dólar do dia continua começando às 9h', v['dia']['pontos'][0][0], '09:05')
for dia in ('2026-09-11', '2026-10-09'):
    v = ipca.get(dia) or V.vez(ri[dia])
    confere(f'IPCA {dia}: sem o dólar de antes das 9h não há linha nem 5 min', (v['dolar'], v['dolar5'], v.get('dolar_sem_linha')), ([], None, True))
s = {'anterior': 5.0, 'pontos': [['09:00', 5.05], ['09:05', 5.06]], 'antes': [['08:55', 5.02]]}
t9 = V.R.hora_ev({'data': '2026-12-11', 'hora': '09h'})
confere('dado das 9h: o preço de antes é o das 8h55, não o fechamento da véspera', V.R.preco_antes(V.barras('2026-12-11', s), t9)[1], 5.02)
m = {'marcadores': [{'hora': h, 'titulo': t} for h, t in (('09:01', 'IPCA sobe 0,36% em novembro'), ('09:05', 'IPCA-15 sobe em dezembro'), ('09:10', 'Prévia da inflação: IPCA desacelera'), ('09:20', 'CPI dos EUA vem acima'))]}
confere('IPCA: manchetes só do IPCA cheio', [x['hora'] for x in V.manchetes(m, 'ipca')], ['09:01'])
confere('alerta de 5 min do IPCA abre a revisão do IPCA', __import__('push').destino_agenda({'tipo': 'ipca'}, 'https://lectnex.com.br/'), 'https://lectnex.com.br/revisao-ipca.html')

# Fed (fase 4): decisão de juros com o mercado aberto; a cor é pela decisão
fed = {v['data']: v for v in V.montar('fomc')['vezes']}
rf = {r['data']: r for r in json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros'] if r['tipo'] == 'fomc' and r.get('janela') != '1h'}
for dia in ('2026-09-16', '2026-10-28', '2026-12-09'):
    v = fed.get(dia) or V.vez(rf[dia]); em = dict(v['dolar'])
    confere(f'Fed {dia}: 30 min iguais aos gravados no site', (v['dolar30'], v['ibov30'], v['ibov_abertura']), (rf[dia]['wdo'], rf[dia]['win'], False))
    confere(f'Fed {dia}: a linha parte de zero e bate com a tabela', (em[0], em[5], em[30]), (0.0, v['dolar5'], v['dolar30']))
confere('Fed: alta com a faixa', V.decisao('Alta de 0,25 p.p., para 4,00% a 4,25% (12 a 0)'), ('acima', 'Subiu (4,00–4,25%)'))
confere('Fed: manutenção', V.decisao('manutenção em 3,75%–4,00%'), ('linha', 'Manteve (3,75–4,00%)'))
confere('Fed: corte', V.decisao('corte para 3,50%–3,75%'), ('abaixo', 'Cortou (3,50–3,75%)'))
confere('Fed: texto sem decisão não ganha cor inventada', V.decisao('Powell fala às 15h30'), (None, None))
confere('Fed: grupo e esperado na página', [(v['data'], v['grupo'], v['esperado']) for v in (fed.get(d) or V.vez(rf[d]) for d in ('2026-10-28', '2026-12-09'))], [('2026-10-28', 'linha', None), ('2026-12-09', 'acima', 'Alta')])
confere('alerta de 5 min do Fed abre a revisão do Fed', __import__('push').destino_agenda({'tipo': 'fomc'}, 'https://lectnex.com.br/'), 'https://lectnex.com.br/revisao-fed.html')

import push  # noqa: E402  (coletor/, já no caminho por revisao_dado)
confere('alerta de 5 min do payroll abre a revisão', push.destino_agenda({'tipo': 'payroll'}, 'https://lectnex.com.br/'), 'https://lectnex.com.br/revisao-payroll.html')
confere('alerta de 5 min do CPI abre a revisão do CPI', push.destino_agenda({'tipo': 'cpi-eua'}, 'https://lectnex.com.br/'), 'https://lectnex.com.br/revisao-cpi.html')
confere('alerta de 5 min dos outros dados segue no plantão', push.destino_agenda({'tipo': 'caged'}, 'https://lectnex.com.br/'), 'https://lectnex.com.br/#ed-plantao')

if falhas:
    print(f'::error::Revisão do Pregão: {len(falhas)} conferência(s) falharam')
    sys.exit(1)
print('Revisão do Pregão: tudo certo')
