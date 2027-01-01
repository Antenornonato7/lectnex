"""Reel "O número" (1080×1920, ~14 s): um número só, grande, contando até o valor no terço do meio da tela; depois três
frases curtas de 2,6 s cada (legenda na tela, palavra por palavra) e uma pergunta para comentar. Formato novo de janeiro/2027.

Ideia do formato (não da peça): legenda embutida no terço central, em blocos de 2 a 4 s (boas práticas de legenda de Reels
2026) e a linguagem direta e "tecnicamente correta, mas não tecnicista" do BC Sincero, do Banco Central. A régua de
marcações do topo (a moldura da série de janeiro) se enche de teal e serve de barra de progresso.

Números (todos de fontes abertas do repositório):
  ano    variação do Ibovespa no ano (data/indices-mensais.json)
  selic  Selic atual e a última decisão do Copom (data/copom.json, data/copom-calendario.json)
  dia    o maior movimento do último pregão gravado, Ibovespa ou dólar (data/dias/)
Uso: python3 scripts/reel_numero.py saida.mp4 [--tipo ano|selic|dia] [--capa capa.png] [--legenda leg.txt] [--quadros 1,5,9 --pasta p]
"""
import datetime as dt
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, ORANGE, TEAL, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402

W, H, M, FPS = 1080, 1920, 84, 30
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CONTA, BLOCO, FIM = 2.4, 2.6, 3.4          # contagem · cada frase · pergunta final
MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']


def ler(nome):
    return json.load(open(os.path.join(AQUI, 'data', nome), encoding='utf-8'))


def br(v, casas=1, sinal=True):
    s = f'{abs(v):.{casas}f}'.replace('.', ',')
    return (('+' if v > 0 else '−' if v < 0 else '') if sinal else ('−' if v < 0 else '')) + s


def pauta(tipo):
    """Devolve o roteiro: número (valor, casas, sinal, sufixo), rótulo, 3 frases (com a palavra de destaque) e a pergunta."""
    if tipo == 'selic':
        c = ler('copom.json')
        s = c['resultado']['selic'] if c.get('resultado') else c['selic_atual']
        prox = next((r for r in ler('copom-calendario.json')['reunioes'] if r['decisao'] > dt.date.today().isoformat()), None)
        quando = dt.date.fromisoformat(prox['decisao']).strftime('%d/%m') if prox else 'a próxima reunião'
        return dict(valor=s, casas=2, sinal=False, suf='%', rotulo='Selic, ao ano', cor=TEAL_L,
                    frases=[('É a taxa básica de juros do Brasil.', 'taxa básica'),
                            (f'Na última reunião, o Copom a deixou {c["resultado"]["decisao_curta"]}.', 'Copom'),
                            ('Ela puxa o DI, o contrato de juros futuros da B3.', 'DI,')],
                            pergunta=f'Próximo Copom: {quando}. O que você acha que acontece?', chave=f'selic-{c["data"]}')
    if tipo == 'dia':
        dias = ler('dias/indice.json')['dias']
        for dia in reversed(dias):
            d = ler(f'dias/{dia}.json')
            movs = []
            for k, nome in (('ibov', 'Ibovespa'), ('dolar', 'dólar')):
                x = d.get(k) or {}
                if x.get('pontos') and x.get('anterior') and len(x['pontos']) > 20:
                    movs.append(((x['pontos'][-1][1] / x['anterior'] - 1) * 100, k, nome))
            if movs:
                break
        v, k, nome = max(movs, key=lambda m: abs(m[0]) * (1.5 if m[1] == 'dolar' else 1))
        data = dt.date.fromisoformat(dia)
        pts = [p[1] for p in d[k]['pontos']]
        amp = (max(pts) - min(pts)) / d[k]['anterior'] * 100
        return dict(valor=v, casas=2, sinal=True, suf='%', rotulo=f'{nome} em {data:%d/%m}', cor=VERDE if v > 0 else VERMELHO,
                    frases=[(f'Foi o quanto o {nome} {"subiu" if v > 0 else "caiu"} no pregão.', nome),
                            (f'Entre a mínima e a máxima, andou {br(amp, 2, False)}%.', 'mínima máxima,'),
                            ('No mini (WIN e WDO), cada ponto desse caminho conta.', 'WIN WDO),')],
                    pergunta='Você operou esse dia? Conta como foi.', chave=f'dia-{dia}')
    serie = ler('indices-mensais.json')['indices']['IBOV']
    ks = sorted(serie)
    ult = ks[-1]
    ano = int(ult[:4])
    base = serie[f'{ano - 1}-12']
    v = (serie[ult] / base - 1) * 100
    meses = [k for k in ks if k.startswith(str(ano))]
    rets = {k: (serie[k] / serie[ks[ks.index(k) - 1]] - 1) * 100 for k in meses}
    quedas = sum(1 for r in rets.values() if r < 0)
    pior = min(rets, key=rets.get)
    periodo = f'em {ano}' if ult.endswith('-12') else f'em {ano}, até {MESES_LONGOS[int(ult[5:]) - 1]}'
    return dict(valor=v, casas=1, sinal=True, suf='%', rotulo=f'Ibovespa {periodo}', cor=VERDE if v > 0 else VERMELHO,
                frases=[(f'Foi o quanto o Ibovespa andou {periodo}.', 'Ibovespa'),
                        (f'Mas o caminho teve {quedas} meses de queda.', f'{quedas}'),
                        (f'O pior foi {MESES_LONGOS[int(pior[5:]) - 1]}: {br(rets[pior])}%.', MESES_LONGOS[int(pior[5:]) - 1] + ':')],
                pergunta=f'Seu {ano} foi melhor ou pior que o índice?', chave=f'ano-{ult}')


def sai(t):
    return 1 - (1 - max(0.0, min(1.0, t))) ** 3


class Reel:
    def __init__(self, p):
        self.p = p
        self.total = CONTA + BLOCO * len(p['frases']) + FIM
        self.base = Image.new('RGB', (W, H), BG)
        d = ImageDraw.Draw(self.base)
        fb = fonte(B, 44)
        d.text((M, 250), 'Lect', font=fb, fill=WHITE)
        d.text((M + d.textlength('Lect', font=fb), 250), 'nex', font=fb, fill=TEAL_L)
        fm = fonte(MO, 28)
        s = 'O NÚMERO'
        d.ellipse([W - M - d.textlength(s, font=fm) - 30, 266, W - M - d.textlength(s, font=fm) - 12, 284], fill=ORANGE)
        d.text((W - M - d.textlength(s, font=fm), 258), s, font=fm, fill=TEAL_L)
        fr = fonte(MO, 24)
        s = 'lectnex.com.br · educacional, não é recomendação'
        d.text(((W - d.textlength(s, font=fr)) / 2, 1650), s, font=fr, fill=MUTED)

    def regua(self, d, prog):
        y, x0, x1 = 340, M, W - M
        d.line([(x0, y), (x1, y)], fill=LINE, width=3)
        d.line([(x0, y), (x0 + (x1 - x0) * prog, y)], fill=TEAL, width=3)
        for i in range(31):
            x = x0 + i * (x1 - x0) / 30
            cheio = i / 30 <= prog
            d.line([(x, y), (x, y + (18 if i % 5 == 0 else 9))], fill=TEAL if cheio else LINE, width=3)

    def texto_numero(self, v):
        p = self.p
        return br(v, p['casas'], p['sinal']) + p['suf']

    def numero(self, d, t, y=720):
        p = self.p
        k = sai(t / (CONTA - 0.5))
        txt = self.texto_numero(p['valor'] * k)
        final = self.texto_numero(p['valor'])
        tam = 270
        while d.textlength(final, font=fonte(B, tam)) > W - 2 * M and tam > 120:
            tam -= 10
        f = fonte(B, tam)
        x = (W - d.textlength(final, font=f)) / 2
        d.text((x, y), txt, font=f, fill=p['cor'])
        fr = fonte(MO, 34)
        r = p['rotulo'].upper()
        d.text(((W - d.textlength(r, font=fr)) / 2, y - 70), r, font=fr, fill=MUTED)
        return y + tam + 40

    def frase(self, d, txt, destaque, u, y):
        """Palavras entrando uma a uma (as primeiras 45% do bloco), centradas, destaque em teal."""
        f = fonte(B, 64)
        ls = quebrar(d, txt, f, W - 2 * M, 3)
        alvo = {w.strip(',.;:()') for w in destaque.split()}
        palavras = sum(len(ln.split()) for ln in ls)
        vis = max(1, int(palavras * min(1.0, u / 0.45)) + 1)
        n = 0
        for ln in ls:
            ws = ln.split()
            x = (W - d.textlength(ln, font=f)) / 2
            for w in ws:
                if n < vis:
                    d.text((x, y), w, font=f, fill=TEAL_L if w.strip(',.;:()') in alvo else WHITE)
                x += d.textlength(w + ' ', font=f)
                n += 1
            y += 80

    def quadro(self, t):
        im = self.base.copy()
        d = ImageDraw.Draw(im)
        self.regua(d, t / self.total)
        p = self.p
        if t < self.total - FIM:
            yb = self.numero(d, t)
            if t >= CONTA:
                i = min(len(p['frases']) - 1, int((t - CONTA) / BLOCO))
                txt, dest = p['frases'][i]
                u = (t - CONTA - i * BLOCO) / BLOCO
                d.rectangle([(W - 90) / 2, yb + 14, (W - 90) / 2 + 90 * min(1, u * 3), yb + 20], fill=ORANGE)
                self.frase(d, txt, dest, u, yb + 64)
        else:
            u = (t - (self.total - FIM)) / FIM
            self.numero(d, CONTA, y=600)
            f = fonte(B, 66)
            y = 1020
            for ln in quebrar(d, p['pergunta'], f, W - 2 * M, 3):
                d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=WHITE)
                y += 84
            if u > 0.25:
                fc = fonte(MO, 34)
                bs = ('COMENTA', 'SALVA PARA REVER')
                ws = [d.textlength(s, font=fc) + 60 for s in bs]
                xa = (W - sum(ws) - 28) / 2
                for j, s in enumerate(bs):
                    wv = ws[j]
                    cx = xa + wv / 2
                    xa += wv + 28
                    d.rectangle([cx - wv / 2, y + 50, cx + wv / 2, y + 122], fill=CARD, outline=TEAL if j == 0 else ORANGE, width=3)
                    d.text((cx - d.textlength(s, font=fc) / 2, y + 64), s, font=fc, fill=WHITE)
        return im

    def capa(self, saida):
        im = self.base.copy()
        d = ImageDraw.Draw(im)
        self.regua(d, 1)
        yb = self.numero(d, CONTA, y=700)
        f = fonte(B, 64)
        y = yb + 40
        for ln in quebrar(d, self.p['frases'][0][0], f, W - 2 * M, 3):
            d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=WHITE)
            y += 80
        im.save(saida, 'PNG')


def legenda(p):
    frases = ' '.join(f for f, _ in p['frases'])
    return (f'🔢 O número: {p["rotulo"]}, {br(p["valor"], p["casas"], p["sinal"])}{p["suf"]}.\n\n{frases}\n\n'
            f'💬 {p["pergunta"]}\n💾 Salve para rever depois.\n\n'
            'Fontes abertas (Banco Central do Brasil e estatísticas públicas de índices). Conteúdo educacional, não é recomendação '
            'de compra ou venda.\n\nlectnex.com.br')


def main():
    args = sys.argv[1:]
    val = lambda k, p=None: args[args.index(k) + 1] if k in args else p
    tipo = val('--tipo', 'ano')
    p = pauta(tipo)
    r = Reel(p)
    if val('--quadros'):
        pasta = val('--pasta', '.')
        os.makedirs(pasta, exist_ok=True)
        for q in map(float, val('--quadros').split(',')):
            r.quadro(q).save(os.path.join(pasta, f'numero_{tipo}_{q:05.2f}.png'))
        return
    saida = args[0] if args and not args[0].startswith('--') else 'reel-numero.mp4'
    if val('--legenda'):
        open(val('--legenda'), 'w', encoding='utf-8').write(legenda(p))
    if val('--capa'):
        r.capa(val('--capa'))
    pr = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                           '-c:v', 'libx264', '-crf', '21', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida],
                          stdin=subprocess.PIPE)
    for i in range(int(r.total * FPS)):
        pr.stdin.write(r.quadro(i / FPS).tobytes())
    pr.stdin.close()
    pr.wait()
    try:
        from trilha import juntar, trilha
        pops = [CONTA + i * BLOCO for i in range(len(p['frases']))]
        juntar(saida, trilha(r.total, pops=pops, sinal=CONTA - 0.5, final=r.total - FIM, saida=saida + '.wav', semente=len(p['chave'])))
        os.remove(saida + '.wav')
    except Exception as e:
        print(f'::warning::O número sem áudio ({e})')
    print(f'O número ({tipo}): {p["rotulo"]} → {saida} ({os.path.getsize(saida) // 1024} KB, {r.total:.1f} s)')


if __name__ == '__main__':
    main()
