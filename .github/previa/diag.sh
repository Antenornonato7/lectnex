# navegadores: nenhum
cat > "$RUNNER_TEMP/diag.py" <<'P'
import sys; sys.path.insert(0,'coletor')
import cvm_fundamentos as F, fii_indicadores as I, datetime, re
print('HOJE',F.HOJE)
cad=F.cadastro()
rows={}
for a in (2027,2026,2025):
    try: z=F.zipar(f'{F.CVM}/DOC/FCA/DADOS/fca_cia_aberta_{a}.zip')
    except Exception as e: print(a,e); continue
    rows[a]=F.linhas(z,'valor_mobiliario'); rows[a]=list(rows[a]); print('FCA',a,len(rows[a]),len({r['CNPJ_Companhia'] for r in rows[a]}))
def cods(a):
    o={}
    for r in rows.get(a,[]):
        cod=(r.get('Codigo_Negociacao') or '').strip().upper(); fim=(r.get('Data_Fim_Negociacao') or '').strip(); m=(r.get('Mercado') or '')+(r.get('Segmento') or '')
        if not re.fullmatch(r'[A-Z]{4}\d{1,2}',cod) or (fim and fim<'2026-12-31') or (m and 'olsa' not in m): continue
        o.setdefault(r['CNPJ_Companhia'],set()).add(cod)
    return o
A,B=cods(2025),cods(2026)
for c in sorted(set(A)-set(B)):
    n=[r for r in rows[2026] if r['CNPJ_Companhia']==c]
    print('SO 2025',c,A[c],'cadastro' if c in cad else 'fora',(n or [{}])[0].get('Nome_Empresarial'),'linhas 2026:',[(r.get('Codigo_Negociacao'),r.get('Valor_Mobiliario'),r.get('Mercado'),r.get('Segmento'),r.get('Data_Fim_Negociacao'),r.get('Data_Referencia'),r.get('Versao')) for r in n][:6])
for c in sorted(set(A)&set(B)):
    if A[c]-B[c]: print('CODIGO A MENOS',cad.get(c,{}).get('nome'),A[c],B[c],[(r.get('Codigo_Negociacao'),r.get('Mercado'),r.get('Data_Fim_Negociacao')) for r in rows[2026] if r['CNPJ_Companhia']==c and (r.get('Codigo_Negociacao') or '').strip().upper() in A[c]-B[c]])
print('FII')
G={}
for a in (2026,2025):
    z=I.zipar(f'{I.FII}/INF_MENSAL/DADOS/inf_mensal_fii_{a}.zip')
    for r in I.linhas(z,'geral'):
        isin=(I.campo(r,'Codigo_ISIN','ISIN') or '').strip().upper()
        if isin[2:6] in('FATN','RBRY','SNEL') : G.setdefault((a,isin,I.cnpj(r)),[]).append(I.campo(r,'Data_Referencia'))
for k,v in sorted(G.items()): print(k,min(v),max(v),len(v))
fat={k[2] for k in G if 'FATN' in k[1]}
z=I.zipar(f'{I.FII}/INF_MENSAL/DADOS/inf_mensal_fii_2026.zip')
print([(r.get('Codigo_ISIN'),r.get('Data_Referencia'),I.cnpj(r)) for r in I.linhas(z,'geral') if I.cnpj(r) in fat][:14])
for a in (2026,2025,2022,2021):
    try: z=F.zipar(f'{F.CVM}/DOC/DFP/DADOS/dfp_cia_aberta_{a}.zip'); print('DFP',a,len({(r['CNPJ_CIA'],r['DT_REFER']) for r in F.linhas(z,f'dfp_cia_aberta_{a}.csv')}), sorted({r['DT_REFER'] for r in F.linhas(z,f'dfp_cia_aberta_{a}.csv')}))
    except Exception as e: print('DFP',a,e)
P
python3 "$RUNNER_TEMP/diag.py"
