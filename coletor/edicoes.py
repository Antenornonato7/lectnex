"""Edições do dia no topo da home: Leitura do Dia (data/leitura.json), Meio do pregão e Fechamento (data/edicoes.json).

data/edicoes.json guarda só o dia mais novo: {"data": "AAAA-MM-DD", "meio": {...}, "fechamento": {...}}; cada edição tem
gerado_em, titulo, pontos (3, com titulo e texto) e fontes. Os dias anteriores ficam em data/edicoes/AAAA-MM-DD.json.
Quem escreve: as tarefas do Claude "Resultados do calendário" (12h40) e "Resultados da noite" (19h20). Manual: docs/leitura-do-dia.md.
As mesmas regras da tela estão em LX.edicoesDoDia (assets/lectnex-home.js); aqui é a versão escrita no HTML.
"""
import datetime as dt
import json
import os
import re

RAIZ = os.path.join(os.path.dirname(__file__), '..')
BRT = dt.timezone(dt.timedelta(hours=-3))
CAMPOS = (('meio', 'meio', 'Meio do pregão', '13h', 14 * 60), ('fech', 'fechamento', 'Fechamento', '19h40', 20 * 60))


def _json(p):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return None


def ler(raiz=RAIZ):
    return _json(os.path.join(raiz, 'data/edicoes.json')) or {}


def do_arquivo(dia, raiz=RAIZ):
    return _json(os.path.join(raiz, f'data/edicoes/{dia}.json'))


def valida(x):
    return bool(isinstance(x, dict) and x.get('titulo') and x.get('pontos'))


def hora(x):
    g = re.search(r'T(\d{2}):(\d{2})', x.get('gerado_em') or '')
    return f'{int(g.group(1))}h{g.group(2)}' if g else ''


def arquivar(raiz=RAIZ):
    x = ler(raiz)
    if not x.get('data') or not (valida(x.get('meio')) or valida(x.get('fechamento'))):
        return None
    p = os.path.join(raiz, f'data/edicoes/{x["data"]}.json')
    if _json(p) != x:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w', encoding='utf-8') as f:
            json.dump(x, f, ensure_ascii=False, indent=1)
    return p


def do_dia(leitura, ed, agora=None):
    """Edições do dia mais novo, na ordem, com a que abre no topo. None se não houver nenhuma."""
    agora = agora or dt.datetime.now(BRT)
    hoje, minuto = agora.date().isoformat(), agora.hour * 60 + agora.minute
    tem_l = bool(leitura and leitura.get('data') and (leitura.get('titulo') or leitura.get('resumo')))
    tem_e = bool(ed and ed.get('data') and ed['data'] <= hoje and (valida(ed.get('meio')) or valida(ed.get('fechamento'))))
    dias = [d for d in (tem_l and leitura['data'], tem_e and ed['data']) if d]
    if not dias:
        return None
    dia, lista = max(dias), []
    e_l = tem_l and leitura['data'] == dia
    if e_l:
        lista.append({'id': 'manha', 'nome': 'Leitura do Dia', 'hora': hora(leitura), 'titulo': leitura.get('titulo') or leitura['resumo'][0],
                      'pontos': leitura.get('pontos') or [], 'url': f'leitura/{dia}.html', 'botao': 'Ler análise completa'})
    # a Leitura já diz se há pregão; "saindo": alguma edição nova nos últimos 6 dias (senão a home não promete hora)
    if not (e_l and leitura.get('tipo') == 'sem-pregao'):
        saindo = tem_e and (dt.date.fromisoformat(hoje) - dt.date.fromisoformat(ed['data'])).days <= 6
        for ident, campo, nome, promessa, prazo in CAMPOS:
            x = ed.get(campo) if tem_e and ed['data'] == dia else None
            if valida(x):
                lista.append({'id': ident, 'nome': nome, 'hora': hora(x), 'titulo': x['titulo'], 'pontos': x['pontos'],
                              'url': f'leitura/{dia}.html#{campo}', 'botao': 'Ler esta edição'})
            elif saindo and dia == hoje and minuto < prazo:
                lista.append({'id': ident, 'nome': nome, 'espera': True, 'promessa': promessa})
    prontas = [x for x in lista if not x.get('espera')]
    if not prontas:
        return None
    nova = prontas[-1]
    vem = next((x for x in lista[lista.index(nova) + 1:] if x.get('espera')), None)
    prox = f'Próxima edição: {vem["nome"]}, perto das {vem["promessa"]}' if vem else 'Próxima Leitura do Dia: perto das 8h'
    return {'dia': dia, 'lista': lista, 'nova': nova, 'prox': prox}
