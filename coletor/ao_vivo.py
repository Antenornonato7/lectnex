"""Publica arquivos no branch 'ao-vivo', que o site lê direto (raw.githubusercontent.com), sem esperar a publicação do site inteiro.

Uso: python3 coletor/ao_vivo.py data/cotacoes.json data/acoes-dia.json
O arquivo vai para a raiz do branch com o mesmo nome. A cópia em data/ na main continua sendo a reserva: o site usa a mais nova das duas
(LX.dados em assets/lectnex-core.js).

Trava dos 15 minutos: a B3 trata como tempo real qualquer preço com menos de 15 min, e tempo real em página aberta tem outra licença.
O Yahoo entrega as ações da B3 com 15 min de atraso; se um dia vier mais novo, este robô espera completar (até 5 min) ou não publica.
"""
import base64
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.request

ATRASO_MIN = 15 * 60
ESPERA_MAX = 5 * 60


def mais_nova(d):
    """Época (s) da cotação mais nova do arquivo; None se ele não traz horário de cotação."""
    horas = [x.get('hora') for k in ('itens', 'mapa', 'outras') for x in (d.get(k) or []) if x.get('hora')]
    return max((dt.datetime.fromisoformat(h.replace('Z', '+00:00')).timestamp() for h in horas), default=None)


def falta(d, agora):
    """Segundos que faltam para a cotação mais nova completar 15 min (0 = pode publicar)."""
    t = mais_nova(d)
    return 0 if t is None else max(0, ATRASO_MIN - (agora - t))


def chamar(metodo, url, dados=None):
    h = {'Authorization': f"Bearer {os.environ['GITHUB_TOKEN']}", 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
         'User-Agent': 'lectnex-bot'}
    req = urllib.request.Request(url, method=metodo, headers=h, data=json.dumps(dados).encode() if dados is not None else None)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read() or b'{}')


def publicar(arq, tentativas=4):
    """Grava o arquivo no branch. Outro robô (notícias) grava no mesmo branch a cada 2,5 min: conflito tenta de novo."""
    nome = os.path.basename(arq)
    url = f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/contents/{nome}"
    conteudo = base64.b64encode(open(arq, 'rb').read()).decode()
    for i in range(tentativas):
        try:
            corpo = {'message': 'ao vivo: ' + nome, 'branch': 'ao-vivo', 'content': conteudo}
            try:
                corpo['sha'] = chamar('GET', url + '?ref=ao-vivo')['sha']
            except urllib.error.HTTPError as e:
                if e.code != 404:
                    raise
            chamar('PUT', url, corpo)
            return True
        except urllib.error.HTTPError as e:
            if e.code not in (409, 422, 500, 502, 503) or i == tentativas - 1:
                raise
            time.sleep(2 * (i + 1))
    return False


def main(arqs):
    if not os.environ.get('GITHUB_TOKEN') or not os.environ.get('GITHUB_REPOSITORY'):
        print('Sem GITHUB_TOKEN: nada publicado.')
        return 0
    # a trava olha todos os arquivos juntos: acoes-dia.json não traz horário próprio e vem da mesma leitura de cotacoes.json
    espera = max([falta(json.load(open(a, encoding='utf-8')), time.time()) for a in arqs] or [0])
    if espera > ESPERA_MAX:
        print(f'::warning title=Ao vivo::a fonte mandou cotação com menos de 15 min (faltam {espera / 60:.0f} min): não publiquei')
        return 0
    time.sleep(espera)
    for a in arqs:
        publicar(a)
        print(f'{os.path.basename(a)} publicado no branch ao-vivo')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
