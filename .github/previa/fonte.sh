# navegadores: nenhum
pip install -q pypdf==7.4.2
echo "== página de agora"; time python3 coletor/caged.py 2>/dev/null || true
python3 - 2>/dev/null <<'P'
import sys, time, os
sys.path.insert(0, 'coletor')
import caged
S = os.environ['SAIDA']
casos = [(2026, m) for m in range(11, 0, -1)] + [(2025, m) for m in range(12, 0, -1)]
for ref in casos:
    base = f'{caged.PAGINA}/{ref[0]}/{caged.MESES[ref[1]-1]}/pagina-inicial'
    try:
        c, final = caged.baixar(base); pg = c.decode('utf-8', 'replace')
        u = caged.link_sumario(pg, final, ref); m = caged.mes_da_pagina(pg)
        t = caged.texto_pdf(caged.baixar(u)[0]) if u else ''
        open(f'{S}/{ref[0]}-{ref[1]:02d}.txt', 'w').write(t[:40000])
        print(ref, 'página:', m, '| pdf:', (u or 'NÃO ACHEI').split('/')[-1], '|', caged.ler_sumario(t, ref), flush=True)
    except Exception as e:
        print(ref, 'ERRO', e.__class__.__name__, e, flush=True)
    time.sleep(1)
P
