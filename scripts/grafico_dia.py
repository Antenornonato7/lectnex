"""Story 1080×1920 (desde 18/12/2026; antes era post de feed): gráfico do dia (Ibovespa ou dólar, o que mais se mexeu) com as 3 manchetes seguidas
dos maiores movimentos em 30 min marcadas no horário. Enviado no Telegram PRIVADO do dono no fechamento.
Uso: python3 scripts/grafico_dia.py mercado.json [saida.png]   (mercado.json = campo 'mercado' do ao-vivo)
"""
import datetime as dt
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, DIAS, LINE, MUTED, ORANGE, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402
from story_leitura import enviar  # noqa: E402

W, H, M = 1080, 1350, 72


def pct(v):
    return ('+' if v > 0 else '−' if v < 0 else '') + f'{abs(v):.2f}%'.replace('.', ',')


def minutos(hm):
    h, m = map(int, hm.split(':'))
    return h * 60 + m


def escolher(m):
    """Ativo com o maior movimento do dia; manchetes com maior reação nesse ativo."""
    def var(k):
        s = m.get(k) or {}
        p = s.get('pontos') or []
        return (p[-1][1] / (s.get('anterior') or p[0][1]) - 1) * 100 if p else None
    vi, vd = var('ibov'), var('dolar')
    k = 'ibov' if (vi is not None and (vd is None or abs(vi) >= abs(vd) * 1.5)) else 'dolar'  # dólar anda menos: peso 1,5
    if (m.get(k) or {}).get('pontos') is None:
        k = 'ibov' if k == 'dolar' else 'dolar'
    campo = 'ibov30' if k == 'ibov' else 'dolar30'
    mks = [x for x in m.get('marcadores', []) if x.get(campo) is not None]
    mks = sorted(mks, key=lambda x: -abs(x[campo]))[:3]
    return k, campo, sorted(mks, key=lambda x: x['hora']), var(k)


def titulo_conclusao(m, k, vdia):
    """O título é a própria conclusão do dia (padrão aprovado em 19/11: um gráfico, uma conclusão)."""
    ult = m[k]['pontos'][-1][1]
    verbo = 'sobe' if vdia > 0 else 'cai' if vdia < 0 else 'fica estável'
    vv = f' {pct(vdia)[1:]}' if vdia else ''
    if k == 'ibov':
        return f'Ibovespa {verbo}{vv} e fecha aos {ult:,.0f} pontos'.replace(',', '.')
    return f'Dólar {verbo}{vv} e fecha a R$ {ult:.2f}'.replace('.', ',')


def partes_titulo(m, k, vdia):
    """O título-conclusão em três linhas (identidade Lectnex Social): nome · variação na caixa · onde fechou."""
    ult = m[k]['pontos'][-1][1]
    caixa = f'sobe {pct(vdia)[1:]}' if vdia > 0 else f'cai {pct(vdia)[1:]}' if vdia < 0 else 'fica estável'
    if k == 'ibov':
        return 'Ibovespa', caixa, f'e fecha aos {ult:,.0f} pontos.'.replace(',', '.')
    return 'Dólar', caixa, 'e fecha a R$ ' + f'{ult:.2f}'.replace('.', ',') + '.'


def gerar(m, saida):
    import identidade as ID
    k, campo, mks, vdia = escolher(m)
    s = m[k]
    pts = [(minutos(h), v) for h, v in s['pontos'] if k == 'ibov' or minutos(h) <= 18 * 60 + 25]
    base = s.get('anterior') or pts[0][1]
    outro = 'dolar' if k == 'ibov' else 'ibov'
    so = m.get(outro) or {}
    vo = (so['pontos'][-1][1] / (so.get('anterior') or so['pontos'][0][1]) - 1) * 100 if so.get('pontos') else None
    cor = ID.cor_var(vdia) if vdia else ID.TEAL
    fmtv = (lambda v: f'{v:,.0f}'.replace(',', '.')) if k == 'ibov' else (lambda v: f'R$ {v:.2f}'.replace('.', ','))
    im, dr = ID.nova(ID.STORY, 'noite')
    W, M = ID.STORY[0], ID.M
    d = dt.date.fromisoformat(m['data'])
    ID.topo(dr, 'Gráfico do dia', f'{DIAS[d.weekday()]} {d:%d/%m}', y=250)
    l1, cx, it = partes_titulo(m, k, vdia)
    y = ID.titulo(dr, l1, cx, it, y=350, tam=140)
    sub = (f'{"Dólar" if outro == "dolar" else "Ibovespa"} {pct(vo)} no mesmo dia. ' if vo is not None else '') + \
          ('Ibovespa' if k == 'ibov' else 'Dólar comercial') + ', de 5 em 5 minutos.'
    for i2, l in enumerate(ID.quebrar(dr, sub, ID.inter(30), W - 2 * M, 2)):
        dr.text((M, y + 6 + i2 * 40), l, font=ID.inter(30), fill=ID.NEVOA)
    gx0, gx1, gy0, gy1 = M, W - M - 170, y + 190, 1340
    ys = [v for _, v in pts] + [base]
    lo, hi = min(ys), max(ys)
    pad = (hi - lo) * 0.12 or base * 0.002
    X = lambda t: gx0 + (t - pts[0][0]) / max(1, pts[-1][0] - pts[0][0]) * (gx1 - gx0)
    Y = lambda v: gy1 - (v - lo + pad) / (hi - lo + 2 * pad) * (gy1 - gy0)
    fm = ID.mono(22)
    for xx in range(int(gx0), int(gx1), 14):
        dr.line([(xx, Y(base)), (xx + 7, Y(base))], fill='#5B6B80', width=2)
    dr.text((gx1 + 16, Y(base) - 14), 'ontem\n' + fmtv(base), font=fm, fill=ID.NEVOA)
    dr.line([(X(t), Y(v)) for t, v in pts], fill=cor, width=6, joint='curve')
    xe, ye = X(pts[-1][0]), Y(pts[-1][1])
    dr.ellipse([xe - 10, ye - 10, xe + 10, ye + 10], fill=cor)
    dr.text((gx1 + 16, ye - 34), fmtv(pts[-1][1]), font=ID.mono(30 if k == 'dolar' else 26), fill=ID.BRANCO)
    dr.text((gx1 + 16, ye + 4), pct(vdia), font=ID.mono(26), fill=cor)
    top = max(mks, key=lambda x: abs(x[campo])) if mks else None
    if top:   # um destaque só: a manchete com a maior reação em 30 min (o único laranja da peça)
        t0 = minutos(top['hora'])
        antes = [v for t, v in pts if t <= t0] or [pts[0][1]]
        x, yy = X(t0), Y(antes[-1])
        dr.ellipse([x - 9, yy - 9, x + 9, yy + 9], fill=ID.LARANJA)
        ly = gy0 + 6 if yy > (gy0 + gy1) / 2 else gy1 - 150
        dr.line([(x, yy), (x, ly + (110 if ly < yy else 0))], fill=ID.LARANJA, width=2)
        tx = max(gx0, min(x - 10, gx1 - 460))
        linhas_t = ID.quebrar(dr, top['titulo'], ID.inter(28, 600), 460, 2)
        dr.rectangle([tx - 12, ly - 10, tx + 472, ly + 32 + len(linhas_t) * 36 + 8], fill=ID.NOITE, outline='#22344B', width=2)
        dr.text((tx, ly), f'{top["hora"]} · {pct(top[campo])} em 30 min', font=fm, fill=ID.LARANJA)
        for i2, l in enumerate(linhas_t):
            dr.text((tx, ly + 32 + i2 * 36), l, font=ID.inter(28, 600), fill=ID.BRANCO)
    for h in range(10, 19, 2):
        if pts[0][0] <= h * 60 <= pts[-1][0]:
            dr.text((X(h * 60) - 18, gy1 + 14), f'{h}h', font=fm, fill=ID.NEVOA)
    t = 'Fonte: Yahoo Finance (5 min) · reação em 30 min não prova causa'
    dr.text((M, 1410), t, font=ID.mono(20), fill=ID.NEVOA)
    ID.faixa_site(dr, (M, 1486, W - M, 1626))
    t = 'Conteúdo educacional, sem recomendação de compra ou venda'
    dr.text(((W - dr.textlength(t, font=ID.inter(24))) / 2, 1648), t, font=ID.inter(24), fill=ID.NEVOA)
    ID.salvar(im, saida)
    return k, mks, vdia


def main():
    m = json.load(open(sys.argv[1], encoding='utf-8'))
    saida = sys.argv[2] if len(sys.argv) > 2 else 'grafico-dia.png'
    if not (m.get('ibov') or m.get('dolar')):
        print('Sem série do dia: post não gerado.')
        return
    k, mks, vdia = gerar(m, saida)
    d = dt.date.fromisoformat(m['data'])
    nome = 'Ibovespa' if k == 'ibov' else 'dólar'
    lst = '\n'.join(f'{i}. {x["hora"]} · {x["titulo"]}' for i, x in enumerate(mks, 1))
    tit = titulo_conclusao(m, k, vdia)
    legenda = (f'📲 <b>Story do gráfico do dia</b> · {DIAS[d.weekday()].lower()} {d:%d/%m}\n\n'
               f'{tit}. Manchetes com os maiores movimentos em 30 minutos:\n{lst}\n\n'
               'Vai para os <b>Stories</b> (desde 18/12 o fechamento não sai mais no feed). O endereço do site já está na imagem.')
    enviar(saida, legenda)


if __name__ == '__main__':
    main()
