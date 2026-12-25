"""Teste do coletor de cotações sem internet: Yahoo simulado, sem token da brapi.

Confere que: (1) a brapi nunca é chamada sem o Secret BRAPI_TOKEN; (2) faixa de 52 semanas e volume entram no arquivo;
(3) as ações do catálogo do Raio-X fora do mapa entram em 'outras'; (4) o valor de mercado vem dos fundamentos.
Uso: python3 tests/coletor_cotacoes.py  (não altera data/cotacoes.json)
"""
import io, json, os, shutil, sys, tempfile

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(R, 'coletor'))
os.environ.pop('BRAPI_TOKEN', None)
os.environ['FORCAR_MAPA'] = '1'
import cotacoes as c  # noqa: E402

chamadas = []


class Resp(io.BytesIO):
    def __enter__(self): return self
    def __exit__(self, *a): return False


def falso_urlopen(req, timeout=None):
    url = req.full_url if hasattr(req, 'full_url') else req
    chamadas.append(url)
    if 'brapi.dev' in url:
        raise AssertionError('brapi chamada sem token: ' + url)
    meta = {'regularMarketPrice': 10.0, 'previousClose': 9.5, 'regularMarketTime': 1766250000,
            'fiftyTwoWeekHigh': 12.34, 'fiftyTwoWeekLow': 8.76, 'regularMarketVolume': 1234567, 'shortName': 'X'}
    return Resp(json.dumps({'chart': {'result': [{'meta': meta}]}}).encode())


tmp = tempfile.mkdtemp()
try:
    saida = os.path.join(tmp, 'cotacoes.json')
    shutil.copy(c.SAIDA, saida)
    c.SAIDA = saida
    c.TOKEN = ''
    c.urllib.request.urlopen = falso_urlopen
    c.time.sleep = lambda s: None
    c.main()
    d = json.load(open(saida, encoding='utf-8'))
    erros = []
    if any('brapi.dev' in u for u in chamadas):
        erros.append('chamou a brapi sem token')
    pet = next(i for i in d['itens'] if i['ticker'] == 'PETR4')
    if (pet.get('max52'), pet.get('min52'), pet.get('vol')) != (12.34, 8.76, 1234567):
        erros.append(f'faixa/volume fora da faixa B3: {pet}')
    m = d['mapa'][0]
    if m.get('max52') != 12.34 or not m.get('mcap'):
        erros.append(f'mapa sem extras ou sem valor de mercado: {m}')
    ja = {i['ticker'] for i in d['itens']} | {x['ticker'] for x in d['mapa']}
    faltam = [t for t in dict.fromkeys(c.catalogo_raio_x() + c.cinco_maiores()) if t not in ja]
    tem = {o['ticker'] for o in d.get('outras') or []}
    if not faltam or set(faltam) != tem:
        erros.append(f'outras ({sorted(tem)}) diferente do que falta no catálogo ({sorted(faltam)})')
    for e in erros:
        print('::error::' + e)
    print(f'Coletor de cotações: {len(chamadas)} pedidos (0 à brapi), {len(tem)} ações a mais do Raio-X' if not erros else 'FALHOU')
    sys.exit(1 if erros else 0)
finally:
    shutil.rmtree(tmp, ignore_errors=True)
