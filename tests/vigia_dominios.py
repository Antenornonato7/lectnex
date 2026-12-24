"""Teste do vigia dos domínios (coletor/vigia_dominios.py): avisa quando precisa e não repete o mesmo alarme todo dia.
Não usa a internet: as leituras são inventadas. Uso: python3 tests/vigia_dominios.py"""
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import vigia_dominios as v  # noqa: E402

D0 = dt.date(2027, 9, 1)
DMARC = ('DMARC', 'FAIL', "No DMARC record: spoofed email won't be blocked or reported")
CONHECIDO = [{'dominio': 'x.com', 'checagem': 'DMARC', 'nivel': 'FAIL', 'texto': 'No DMARC record'}]
OK = ('DMARC', 'PASS', 'p=quarantine, with reports')
CEGO = ('DMARC', v.SEM_LEITURA, 'TXT de _dmarc.x.com: código 2')
reg = lambda n: ('Registration', 'FAIL' if n < 30 else 'WARN' if n < 60 else 'PASS', f'Expires 2027-10-24 ({n} days)')
ssl = lambda n: ('SSL', 'FAIL' if n < 14 else 'WARN' if n < 30 else 'PASS', f'x.com: certificate expires 2027-10-24 ({n} days)')


def rodar(leituras, conhecidos=()):
    """Um item por dia; devolve os dias (0, 1, 2...) em que houve aviso."""
    estado, avisou = {}, []
    for i, item in enumerate(leituras):
        avisos, _, estado = v.decidir({'x.com': [item]}, conhecidos, estado, D0 + dt.timedelta(days=i))
        if avisos:
            avisou.append(i)
    return avisou


casos = [
    ('tudo certo: nunca avisa', [OK] * 10, (), []),
    ('falha já conhecida: nunca avisa', [DMARC] * 30, CONHECIDO, []),
    ('falha conhecida que muda de tipo: avisa', [DMARC, ('DMARC', 'FAIL', 'More than one DMARC record')], CONHECIDO, [1]),
    ('falha nova: avisa no dia e lembra a cada 7', [OK, OK] + [DMARC] * 15, (), [2, 9, 16]),
    ('voltou e quebrou de novo: avisa de novo', [DMARC, OK, DMARC], (), [0, 2]),
    ('domínio vencendo: 59 dias, a cada 7, aos 29 e todo dia na última semana', [reg(n) for n in range(62, -1, -1)], (),
     [3, 10, 17, 24, 31, 33, 40, 47, 54, 55, 56, 57, 58, 59, 60, 61, 62]),
    ('cadeado abaixo de 30 dias renova sozinho: só avisa abaixo de 14', [ssl(n) for n in (31, 29, 20, 14, 13, 12)], (), [4]),
    ('consulta falhou 2 dias e voltou: não avisa', [OK, CEGO, CEGO, OK, CEGO, CEGO, OK], (), []),
    ('consulta falhando: avisa no 3º dia e a cada 7', [CEGO] * 12, (), [2, 9]),
    ('queda da consulta não renova o aviso do mesmo problema', [DMARC, CEGO, DMARC, DMARC], (), [0]),
]
falhas = 0
for nome, leituras, conhecidos, esperado in casos:
    r = rodar(leituras, conhecidos)
    falhas += r != esperado
    print(f"{'✅' if r == esperado else '❌'} {nome}: dias {r}" + ('' if r == esperado else f' (esperado {esperado})'))

# DNS: TXT em pedaços vira um só; "não existe" é diferente de "não respondeu"
respostas = {'a': ['"v=spf1 include:x" " -all"'], 'b': ['v=DMARC1; p=reject'], 'c': []}
original, v.dns = v.dns, lambda nome, tipo: respostas[nome]
t = [v.txt(k) for k in 'abc']
v.dns = original
ok = t == [['v=spf1 include:x -all'], ['v=DMARC1; p=reject'], []]
falhas += not ok
print(f"{'✅' if ok else '❌'} leitura do TXT: {t}")

# configuração: os dois domínios lá, e nenhum "conhecido" pode calar o vencimento do domínio ou o cadeado
cfg = v.json.load(open(v.CONFIG, encoding='utf-8'))
nomes = {d['nome'] for d in cfg['dominios']}
ok = nomes == {'lectnex.com.br', 'lectnex.com'} and all(
    c['checagem'] not in ('Registration', 'SSL') and c['dominio'] in nomes and c['texto'] for c in cfg['conhecidos'])
falhas += not ok
print(f"{'✅' if ok else '❌'} lista de conhecidos não cala vencimento nem cadeado")
sys.exit(1 if falhas else 0)
