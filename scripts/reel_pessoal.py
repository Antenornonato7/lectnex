"""Reel pessoal do mês no Trading Desk (resultado do próprio Antenor), 1080×1920, 13 s, trilha original.
Sem valores em reais: as barras de cada dia são proporcionais (escala 0–100), mais taxa de acerto, nº de operações e dias positivos.

Dados (JSON) na variável REEL_DADOS ou no 1º argumento:
  {"mes": "Dezembro", "ano": 2026, "dias": [["01/12", 94], ["02/12", 51], ...], "acerto": 65, "ops": 198}
  (o valor de cada dia é o resultado do dia na escala 0–100, negativo se o dia foi no vermelho)
Uso: python3 scripts/reel_pessoal.py [dados.json] saida.mp4 [--capa capa.png] [--legenda leg.txt] [--quadros 2,6,12]
"""
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402
from reel_dia import eback, ease, mix  # noqa: E402

W, H, M, FPS = 1080, 1920, 80, 30
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
T_TIT, T_BARRAS, T_CURVA, T_NUM, T_FIM, TOTAL = 1.4, 2.0, 5.6, 8.0, 10.6, 13.0


class Reel:
    def __init__(self, d):
        self.d = d
        self.dias = [(str(r), float(v)) for r, v in d['dias']]
        self.pos = sum(1 for _, v in self.dias if v > 0)
        self.n = len(self.dias)
        self.mes = d.get('mes', '')
        if self.pos == self.n:
            self.titulo = f'{self.pos} de {self.n} dias no positivo em {self.mes.lower()}'
        else:
            self.titulo = f'{self.mes}: {self.pos} de {self.n} dias no positivo'
        acum, s = [], 0.0
        for _, v in self.dias:
            s += v
            acum.append(s)
        self.acum = acum
        self.base = Image.new('RGB', (W, H), BG)
        d0 = ImageDraw.Draw(self.base)
        for x in range(0, W, 60):
            d0.line([(x, 0), (x, H)], fill='#0A1422')
        for y in range(0, H, 60):
            d0.line([(0, y), (W, y)], fill='#0A1422')
        # área do gráfico
        self.gx0, self.gx1, self.gy0, self.gy1 = M + 10, W - M - 10, 700, 1250
        vmax = max([abs(v) for _, v in self.dias] + [1])
        amax = max([abs(a) for a in acum] + [1])
        self.vmax, self.amax = vmax, amax
        self.zero = self.gy1 if min(v for _, v in self.dias) >= 0 else (self.gy0 + self.gy1) / 2

    def bx(self, i):
        larg = (self.gx1 - self.gx0) / self.n
        return self.gx0 + larg * i + larg * 0.18, self.gx0 + larg * (i + 1) - larg * 0.18

    def quadro(self, t):
        im = self.base.copy()
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, W * min(1, t / TOTAL), 10], fill=TEAL_L)
        fb = fonte(B, 44)
        d.text((M, 230), 'Lect', font=fb, fill=WHITE)
        d.text((M + d.textlength('Lect', font=fb), 230), 'nex', font=fb, fill=TEAL_L)
        tag = f'MEU MÊS NO TRADE · {self.mes.upper()}'
        d.text((W - M - d.textlength(tag, font=fonte(MO, 26)), 244), tag, font=fonte(MO, 26), fill=MUTED)
        ft = fonte(B, 92)
        ls = quebrar(d, self.titulo, ft, W - 2 * M, 3)
        tot = sum(len(l.split()) for l in ls)
        prog, k = ease(t / 1.2) * tot, 0
        for i, l in enumerate(ls):
            x = M
            for w in l.split():
                a = max(0, min(1, prog - k))
                cor = VERDE if w.split('/')[0].isdigit() or w in (str(self.pos), str(self.n)) else WHITE
                d.text((x, 330 + i * 104 + (1 - a) * 14), w, font=ft, fill=mix(cor, a))
                x += d.textlength(w + ' ', font=ft)
                k += 1
        if t >= T_BARRAS:
            self._grafico(d, t)
        if t >= T_NUM:
            self._numeros(d, t)
        if t >= T_FIM:
            c = ease((t - T_FIM) / 0.5)
            d.rectangle([M, 1730, W - M, 1830], fill=mix(TEAL_L, c))
            tx = 'Disciplina > sorte · todo dia'
            d.text(((W - d.textlength(tx, font=fonte(B, 46))) / 2, 1752), tx, font=fonte(B, 46), fill=BG)
        d.text((M, 1860), 'Resultado pessoal, registrado no Lectnex PRO · não é recomendação', font=fonte(MO, 22), fill=MUTED)
        return im

    def _grafico(self, d, t):
        a = ease((t - T_BARRAS) / 0.4)
        d.line([(self.gx0, self.zero), (self.gx1, self.zero)], fill=mix(LINE, a), width=3)
        h = self.gy1 - self.gy0 if self.zero == self.gy1 else (self.gy1 - self.gy0) / 2
        fm = fonte(MO, 24)
        for i, (rot, v) in enumerate(self.dias):
            ti = T_BARRAS + i * (T_CURVA - T_BARRAS - 0.6) / max(1, self.n)
            e = eback((t - ti) / 0.45)
            if t < ti:
                continue
            x0, x1 = self.bx(i)
            alt = abs(v) / self.vmax * h * 0.92 * min(1, e)
            cor = VERDE if v > 0 else VERMELHO
            y0, y1 = (self.zero - alt, self.zero) if v > 0 else (self.zero, self.zero + alt)
            d.rounded_rectangle([x0, y0, x1, max(y0 + 1, y1)], radius=8, fill=mix(cor, 0.85 * min(1, e)))
            d.text(((x0 + x1) / 2 - d.textlength(rot[:5], font=fm) / 2, self.gy1 + 18), rot[:5], font=fm, fill=mix(MUTED, min(1, e)))
        if t >= T_CURVA:
            k = ease((t - T_CURVA) / 1.6)
            pts = []
            for i, ac in enumerate(self.acum):
                x0, x1 = self.bx(i)
                pts.append(((x0 + x1) / 2, self.zero - ac / self.amax * h * 0.95))
            # desenha a curva até a fração k
            tot = (len(pts) - 1) * k
            vis = pts[:int(tot) + 1]
            if int(tot) < len(pts) - 1:
                f = tot - int(tot)
                (xa, ya), (xb, yb) = pts[int(tot)], pts[int(tot) + 1]
                vis = vis + [(xa + (xb - xa) * f, ya + (yb - ya) * f)]
            if len(vis) > 1:
                d.line(vis, fill=TEAL_L, width=7, joint='curve')
            if vis:
                x, y = vis[-1]
                d.ellipse([x - 12, y - 12, x + 12, y + 12], fill=TEAL_L)
            if k > 0.95:
                tx = 'curva do mês ↗'
                d.text((self.gx1 - d.textlength(tx, font=fonte(MO, 28)), self.gy0 - 46), tx, font=fonte(MO, 28), fill=TEAL_L)

    def _numeros(self, d, t):
        cards = [(f'{self.pos}/{self.n}', 'dias positivos'), (f'{self.d.get("acerto", 0):.0f}%', 'de acerto'), (f'{self.d.get("ops", 0)}', 'operações')]
        larg = (W - 2 * M - 2 * 24) / 3
        for i, (v, rot) in enumerate(cards):
            e = eback((t - T_NUM - i * 0.25) / 0.45)
            if t < T_NUM + i * 0.25:
                continue
            x0 = M + i * (larg + 24)
            y0 = 1400 + (1 - min(1, e)) * 50
            d.rounded_rectangle([x0, y0, x0 + larg, y0 + 230], radius=18, fill=CARD, outline=mix(TEAL_L if i else VERDE, min(1, e)), width=3)
            fv = fonte(B, 76)
            d.text((x0 + (larg - d.textlength(v, font=fv)) / 2, y0 + 40), v, font=fv, fill=mix(VERDE if i == 0 else WHITE, min(1, e)))
            fr = fonte(R, 32)
            d.text((x0 + (larg - d.textlength(rot, font=fr)) / 2, y0 + 150), rot, font=fr, fill=mix(MUTED, min(1, e)))


def capa(r, saida):
    r.quadro(TOTAL - 0.01).save(saida)


def legenda(r):
    return (f'{r.titulo.capitalize() if r.titulo[0].isdigit() else r.titulo} ✅\n\n'
            f'{r.d.get("ops", 0)} operações no mini índice, {r.d.get("acerto", 0):.0f}% de acerto e a curva do mês subindo. '
            'Sem milagre: plano antes do pregão, stop respeitado e diário de cada operação.\n\n'
            'Tudo registrado no meu terminal, o Lectnex PRO.\n\n'
            'Resultado pessoal, não é recomendação de investimento.\n\n'
            '#daytrade #miniindice #WIN #trader #B3 #disciplina #lectnex')


def main():
    opc = {sys.argv[i + 1] for i, a in enumerate(sys.argv[:-1]) if a in ('--capa', '--legenda', '--quadros')}
    args = [a for a in sys.argv[1:] if not a.startswith('--') and a not in opc]
    if os.environ.get('REEL_DADOS'):
        dados, saida = json.loads(os.environ['REEL_DADOS']), (args[0] if args else 'reel-pessoal.mp4')
    else:
        dados, saida = json.load(open(args[0], encoding='utf-8')), (args[1] if len(args) > 1 else 'reel-pessoal.mp4')
    r = Reel(dados)
    val = lambda o: sys.argv[sys.argv.index(o) + 1] if o in sys.argv else None
    if val('--quadros'):
        for t in map(float, val('--quadros').split(',')):
            r.quadro(t).save(f'{os.path.splitext(saida)[0]}-q{t}.png')
        return
    if val('--capa'):
        capa(r, val('--capa'))
    if val('--legenda'):
        open(val('--legenda'), 'w', encoding='utf-8').write(legenda(r))
    tmp = saida + '.tmp.mp4'
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-crf', '21', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
    for i in range(int(TOTAL * FPS)):
        p.stdin.write(r.quadro(i / FPS).tobytes())
    p.stdin.close()
    p.wait()
    if p.returncode != 0:
        raise SystemExit('ffmpeg falhou')
    os.replace(tmp, saida)
    try:
        from trilha import juntar, trilha
        wav = trilha(TOTAL, pops=[0.2, T_BARRAS, T_NUM], sinal=T_CURVA, final=T_FIM, saida=saida + '.wav')
        juntar(saida, wav)
        os.remove(wav)
    except Exception as e:
        print(f'::warning::Reel sem áudio ({e.__class__.__name__}: {e})')
    print(f'Reel pessoal: {saida} ({os.path.getsize(saida) // 1024} KB)')


if __name__ == '__main__':
    main()
