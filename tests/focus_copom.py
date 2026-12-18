"""Teste semanal: a página Copom (copom.html) está com o Focus por reunião em dia?

Confere no arquivo publicado: (1) a nota "Focus: … coleta de DD/MM/AAAA" existe e a coleta tem no máximo 10 dias
(o Banco Central divulga o Focus toda segunda); (2) pelo menos 3 reuniões futuras com a mediana do Focus preenchida
(coluna "Focus" da tabela, formato 13,75%). Se o Banco Central mudar o formato da API e a coluna ficar "—", o teste falha
e o GitHub avisa por e-mail antes de o leitor encontrar um campo vazio. Uso: python3 tests/focus_copom.py [copom.html]
"""
import datetime as dt
import os
import re
import sys

arq = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'copom.html')
s = open(arq, encoding='utf-8').read()
hoje = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
erros, linhas = [], []

m = re.search(r'Focus: mediana da Selic esperada para cada reunião, coleta de (\d{2})/(\d{2})/(\d{4})', s)
if not m:
    erros.append('a nota do Focus sumiu da página (o robô não conseguiu ler o Focus)')
else:
    coleta = dt.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    idade = (hoje - coleta).days
    linhas.append(f'coleta do Focus: {coleta:%d/%m/%Y} ({idade} dias)')
    if idade > 10:
        erros.append(f'Focus velho: coleta de {coleta:%d/%m/%Y}, {idade} dias atrás')

tab = re.search(r'<th[^>]*>Focus</th>.*?</thead>\s*<tbody[^>]*>(.*?)</tbody>', s, re.S)
if not tab:
    erros.append('a tabela de reuniões com a coluna Focus não foi encontrada')
else:
    celulas = [re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S) for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', tab.group(1), re.S)]
    focus = [c[3].strip() for c in celulas if len(c) >= 4]
    cheias = [f for f in focus if re.fullmatch(r'\d{1,2},\d{2}%', re.sub(r'<[^>]+>', '', f))]
    linhas.append(f'reuniões com Focus: {len(cheias)} de {len(focus)}')
    if len(cheias) < 3:
        erros.append(f'só {len(cheias)} reunião(ões) com a mediana do Focus preenchida (esperado: 3 ou mais)')

resumo = os.environ.get('GITHUB_STEP_SUMMARY')
texto = ('### ' + ('❌ Focus na página Copom com problema' if erros else '✅ Focus na página Copom em dia') + '\n\n'
         + '\n'.join(f'- {x}' for x in linhas + erros) + '\n')
if resumo:
    open(resumo, 'a', encoding='utf-8').write(texto)
print(texto)
for e in erros:
    print(f'::error::Página Copom: {e}')
sys.exit(1 if erros else 0)
