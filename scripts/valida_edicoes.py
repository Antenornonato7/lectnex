"""Confere data/edicoes.json antes do commit (Meio do pregão e Fechamento). Sai com 1 e diz o que corrigir.
Uso: python3 scripts/valida_edicoes.py meio|fechamento [arquivo] [--data AAAA-MM-DD]"""
import datetime as dt
import json
import os
import re
import sys

R = os.path.join(os.path.dirname(__file__), '..')
sys.path.insert(0, os.path.join(R, 'coletor'))
import edicoes  # noqa: E402

PROIBIDO = re.compile(r'\b(compre|venda agora|comprar agora|preço-alvo|stop em|alvo em|entrada em|recomendamos|acertou|errou|acertamos|erramos)\b', re.I)
JANELA = {'meio': (12 * 60, 15 * 60), 'fechamento': (18 * 60 + 30, 24 * 60)}


def num(s):
    return float(s.replace('.', '').replace(',', '.'))


def erros(d, campo, dia, sessao=None):
    """sessao: data/dias/<dia>.json, para o Fechamento não contradizer os números do quadro ao lado."""
    f = []
    if not isinstance(d, dict) or d.get('data') != dia:
        return [f'"data" precisa ser {dia}']
    extras = set(d) - {'data', 'meio', 'fechamento'}
    if extras:
        f.append(f'campos que não existem no manual: {", ".join(sorted(extras))}')
    x = d.get(campo)
    if not isinstance(x, dict):
        return f + [f'falta a edição "{campo}"']
    try:
        g = dt.datetime.fromisoformat(x.get('gerado_em') or '')
        a, b = JANELA[campo]
        if g.utcoffset() != dt.timedelta(hours=-3) or g.date().isoformat() != dia or not a <= g.hour * 60 + g.minute < b:
            f.append(f'"gerado_em" fora do horário da edição, ou sem -03:00 ({x.get("gerado_em")})')
    except ValueError:
        f.append('"gerado_em" precisa ser data e hora com -03:00')
    t = x.get('titulo') or ''
    if not 15 <= len(t) <= 80:
        f.append(f'"titulo" com {len(t)} letras (de 15 a 80)')
    pts = x.get('pontos') or []
    if len(pts) != 3:
        f.append(f'são exatamente 3 pontos (há {len(pts)})')
    for i, p in enumerate(pts, 1):
        if not 5 <= len(p.get('titulo') or '') <= 45:
            f.append(f'ponto {i}: "titulo" com {len(p.get("titulo") or "")} letras (até 45)')
        if not 10 <= len(p.get('texto') or '') <= 110:
            f.append(f'ponto {i}: "texto" com {len(p.get("texto") or "")} letras (até 110)')
    fontes = x.get('fontes') or []
    if not 2 <= len(fontes) <= 6 or any(not str(k.get('url')).startswith('https://') or not k.get('titulo') for k in fontes):
        f.append('de 2 a 6 fontes, com título e link https')
    tudo = ' '.join([t] + [f'{p.get("titulo")}. {p.get("texto")}' for p in pts])
    if PROIBIDO.search(tudo):
        f.append(f'texto com recomendação ou placar: "{PROIBIDO.search(tudo).group(0)}"')
    if campo == 'fechamento' and sessao:
        ib, us = sessao.get('ibov') or {}, sessao.get('dolar') or {}
        m = re.search(r'Ibovespa (sobe|cai|avança|recua|sobe só|cai só) (\d+,\d+)%', tudo)
        if m and ib.get('pontos') and ib.get('anterior'):
            v, real = num(m.group(2)) * (-1 if m.group(1).startswith(('cai', 'recua')) else 1), (ib['pontos'][-1][1] / ib['anterior'] - 1) * 100
            if abs(v - real) > 0.02:
                f.append(f'Ibovespa {v:+.2f}% no texto e {real:+.2f}% no quadro da home')
        m = re.search(r'[Dd]ólar[^.;]*?R\$ ?(\d+,\d{2,4})', tudo)
        if m and us.get('pontos') and abs(num(m.group(1)) - us['pontos'][-1][1]) > 0.0051:
            f.append(f'dólar R$ {m.group(1)} no texto e R$ {us["pontos"][-1][1]:.4f} no quadro da home')
    return f


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--data' in sys.argv:
        dia = sys.argv[sys.argv.index('--data') + 1]
        args.remove(dia)
    else:
        dia = dt.datetime.now(edicoes.BRT).date().isoformat()
    if not args or args[0] not in JANELA:
        sys.exit('Uso: python3 scripts/valida_edicoes.py meio|fechamento [arquivo]')
    try:
        d = json.load(open(args[1] if len(args) > 1 else os.path.join(R, 'data/edicoes.json'), encoding='utf-8'))
    except Exception as err:
        sys.exit(f'JSON inválido: {err}')
    f = erros(d, args[0], dia, edicoes._json(os.path.join(R, f'data/dias/{dia}.json')))
    if f:
        sys.exit('Corrija antes de publicar:\n- ' + '\n- '.join(f))
    print(f'ok: {args[0]} de {dia}')


if __name__ == '__main__':
    main()
