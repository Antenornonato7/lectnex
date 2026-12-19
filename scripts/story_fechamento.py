"""Story do fechamento (1080×1920): Ibovespa, dólar, maiores altas e baixas e agenda de amanhã.
Lê o resumo que coletor/fechamento.py grava (FECH_JSON) e envia no Telegram PRIVADO do dono.
Uso: python3 scripts/story_fechamento.py resumo.json [saida.png] [--previa "texto da faixa de prévia"]
"""
import datetime as dt
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, DIAS, LINE, MUTED, ORANGE, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402
from story_leitura import H, M, W, enviar, faixa_link  # noqa: E402

SETA = {'bullish': '▲ alta', 'bearish': '▼ baixa', 'neutro': '● neutro'}


def pct(v):
    return ('+' if v > 0 else '−' if v < 0 else '') + f'{abs(v):.2f}%'.replace('.', ',')


def cor(v):
    return VERDE if v > 0 else VERMELHO if v < 0 else MUTED


def gerar(r, saida, previa=None):
    """Story 1080×1920 na identidade Lectnex Social (noite): título em três linhas, Ibovespa e dólar, altas e baixas,
    antes × depois do dado forte e a agenda do próximo pregão. O conteúdo vai de y=250 a y=1460 (fora da área que o
    Instagram cobre)."""
    import identidade as ID
    im, dr = ID.nova(ID.STORY, 'noite')
    W = ID.STORY[0]
    dia = dt.date.fromisoformat(r['data'])
    ID.topo(dr, 'Fechamento', f'{DIAS[dia.weekday()]} {dia:%d/%m}', y=250)
    if previa:
        fp = ID.mono(22)
        tw = dr.textlength(previa, font=fp)
        dr.rectangle([W - ID.M - tw - 28, 296, W - ID.M, 334], fill=ID.LARANJA)
        dr.text((W - ID.M - tw - 14, 302), previa, font=fp, fill=ID.NOITE)
    ib, us = r.get('ibov'), r.get('dolar')
    principal, nome = (ib, 'Ibovespa') if ib else (us, 'Dólar')
    v = principal['var'] if principal else 0
    caixa = (f'sobe {ID.pct(v)[1:]}' if v > 0 else f'cai {ID.pct(v)[1:]}' if v < 0 else 'fica estável')
    fecho = ''
    if ib and us:
        vu = us['var']
        fecho = 'e o dólar ' + (f'sobe {ID.pct(vu)[1:]}.' if vu > 0 else f'cai {ID.pct(vu)[1:]}.' if vu < 0 else 'fica estável.')
    y = ID.titulo(dr, nome, caixa, fecho, y=350, tam=140) + 40

    # Ibovespa e dólar lado a lado
    col = (W - 2 * ID.M - 24) // 2
    for i, (chave, rot, fmt) in enumerate((('ibov', 'IBOVESPA', lambda p: f'{p:,.0f}'.replace(',', '.')),
                                          ('dolar', 'DÓLAR À VISTA', lambda p: 'R$ ' + f'{p:.3f}'.replace('.', ',')))):
        d = r.get(chave)
        if not d:
            continue
        x = ID.M + i * (col + 24)
        dr.rectangle([x, y, x + col, y + 210], outline='#22344B', width=2)
        dr.rectangle([x, y, x + 8, y + 210], fill=ID.cor_var(d['var']))
        dr.text((x + 32, y + 26), rot, font=ID.mono(22), fill=ID.NEVOA)
        dr.text((x + 32, y + 60), fmt(d['preco']), font=ID.anton(76), fill=ID.BRANCO)
        dr.text((x + 32, y + 156), ID.pct(d['var']), font=ID.mono(32), fill=ID.cor_var(d['var']))
    y += 250

    if r.get('altas') and r.get('baixas'):
        fa = ID.mono(30)
        for i, (rot, lista) in enumerate((('MAIORES ALTAS', r['altas']), ('MAIORES BAIXAS', r['baixas']))):
            x = ID.M + i * (col + 24)
            dr.text((x, y), rot, font=ID.mono(22), fill=ID.NEVOA)
            yy = y + 44
            for tk, vv in lista[:3]:
                dr.text((x, yy), tk, font=fa, fill=ID.BRANCO)
                t = ID.pct(vv)
                dr.text((x + col - dr.textlength(t, font=fa), yy), t, font=fa, fill=ID.cor_var(vv))
                yy += 46
        y += 44 + 46 * 3 + 30

    ad = r.get('antes_depois')
    if ad and y < 1180:
        dr.text((ID.M, y), f'ANTES × DEPOIS · {ad["evento"].upper()}'[:44], font=ID.mono(22), fill=ID.TEAL)
        y += 44
        fa = ID.inter(30)
        sp = {'acima': 'Veio ACIMA do consenso', 'abaixo': 'Veio ABAIXO do consenso', 'em linha': 'Veio em linha com o consenso'}.get(ad.get('surpresa'))
        if sp:
            dr.text((ID.M, y), sp + (f' ({ad["resultado"]} × {ad["consenso"]})' if ad.get('resultado') and ad.get('consenso') else ''), font=fa, fill=ID.BRANCO)
            y += 44
        for k, nm in (('win', 'Ibovespa'), ('wdo', 'Dólar')):
            h = (ad.get('hist') or {}).get(k)
            hj = (ad.get('hoje') or {}).get(k)
            if not h and hj is None:
                continue
            dr.text((ID.M, y), f'{nm}: subiu em {h["sobe"]}% das {h["n"]} vezes' if h else f'{nm}:', font=fa, fill='#C9D6E3')
            if hj is not None:
                t2 = f'hoje {ID.pct(hj)}'
                dr.text((W - ID.M - dr.textlength(t2, font=ID.mono(28)), y + 2), t2, font=ID.mono(28), fill=ID.cor_var(hj))
            y += 44
        y += 20

    ag = r.get('agenda')
    if ag and ag.get('eventos') and y + 100 < 1460:
        dr.text((ID.M, y), ag['nome'].upper(), font=ID.mono(22), fill=ID.TEAL)
        y += 44
        for hora, ev, forte in ag['eventos']:
            if y + 46 > 1460:
                break
            dr.text((ID.M, y + 4), hora[:8], font=ID.mono(26), fill=ID.NEVOA)
            linha = ID.quebrar(dr, ev, ID.inter(32), W - 2 * ID.M - 180, 1)[0]
            dr.text((ID.M + 170, y), linha, font=ID.inter(32, 600 if forte else 400), fill=ID.LARANJA if forte else ID.BRANCO)
            y += 48

    ID.faixa_site(dr, (ID.M, 1486, W - ID.M, 1626))
    t = 'Cotações com atraso de ~30 min · conteúdo educacional, sem recomendação'
    dr.text(((W - dr.textlength(t, font=ID.inter(24))) / 2, 1648), t, font=ID.inter(24), fill=ID.NEVOA)
    return ID.salvar(im, saida)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    previa = sys.argv[sys.argv.index('--previa') + 1] if '--previa' in sys.argv else None
    if previa in args:
        args.remove(previa)
    r = json.load(open(args[0], encoding='utf-8'))
    saida = args[1] if len(args) > 1 else 'story-fechamento.png'
    gerar(r, saida, previa)
    dia = dt.date.fromisoformat(r['data'])
    legenda = (f'🔔 <b>Story do fechamento pronto</b> · {DIAS[dia.weekday()].lower()} {dia:%d/%m}\n\n'
               + ('<i>Prévia do formato, com o fechamento do último pregão.</i>\n\n' if previa else '')
               + 'No Instagram: vai pelo botão <b>Publicar no Story</b>, no Instagram e no Facebook (o endereço do site já está na imagem).')
    enviar(saida, legenda)


if __name__ == '__main__':
    main()
