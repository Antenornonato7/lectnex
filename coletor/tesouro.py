"""Preços oficiais do Tesouro Direto → data/tesouro.json (usado pelo Lectnex PRO para avaliar títulos do Tesouro).

Fonte: Tesouro Transparente (dados abertos do Tesouro Nacional), conjunto "Taxas dos Títulos Ofertados pelo Tesouro Direto",
arquivo PrecoTaxaTesouroDireto.csv. Publicado uma vez por dia útil (preços da manhã). Não há fonte aberta em tempo real.
Saída: o último dia disponível de cada título (tipo + vencimento) com taxas e preços unitários (PU) de compra, de venda e base.
O PRO usa o PU de venda (o valor de resgate antecipado) para avaliar a posição.
"""
import csv
import datetime as dt
import io
import json
import sys
import time
import urllib.request
from pathlib import Path

CKAN = "https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=taxas-dos-titulos-ofertados-pelo-tesouro-direto"
UA = "Lectnex-coletor/1.0 (dados abertos do Tesouro Nacional)"
SAIDA = Path("data/tesouro.json")


def log(*a):
    print("[tesouro]", *a, file=sys.stderr, flush=True)


def baixar(url, tentativas=6):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=180) as r:
                return r.read()
        except Exception as e:  # rede instável
            log(f"falha em {url}: {e} (tentativa {i + 1})")
            time.sleep(10 * (i + 1))   # o servidor do Tesouro às vezes derruba a conexão; tenta de novo
    return None


def url_csv():
    j = baixar(CKAN)
    if j:
        try:
            for res in json.loads(j)["result"]["resources"]:
                u = res.get("url") or ""
                if "PrecoTaxaTesouroDireto" in u and u.lower().endswith(".csv"):
                    return u
        except Exception as e:
            log("CKAN sem o recurso esperado:", e)
    # endereço conhecido do arquivo, caso a API mude
    return "https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/PrecoTaxaTesouroDireto.csv"


def num(v):
    try:
        return float(str(v).strip().replace(".", "").replace(",", ".")) if "," in str(v) else float(v)
    except (TypeError, ValueError):
        return None


def data_iso(s):
    try:
        return dt.datetime.strptime(s.strip(), "%d/%m/%Y").date().isoformat()
    except ValueError:
        return None


def montar(texto):
    linhas = list(csv.DictReader(io.StringIO(texto), delimiter=";"))
    if not linhas:
        return None
    k = {c.strip().lower(): c for c in linhas[0].keys()}
    pega = lambda *nomes: next((k[n] for n in nomes if n in k), None)
    c_tipo, c_venc, c_base = pega("tipo titulo", "tipo título"), pega("data vencimento"), pega("data base")
    c_tc, c_tv = pega("taxa compra manha", "taxa compra manhã"), pega("taxa venda manha", "taxa venda manhã")
    c_pc, c_pv, c_pb = pega("pu compra manha", "pu compra manhã"), pega("pu venda manha", "pu venda manhã"), pega("pu base manha", "pu base manhã")
    if not all([c_tipo, c_venc, c_base, c_pv]):
        log("colunas inesperadas:", list(linhas[0].keys()))
        return None
    ultimo = {}
    for r in linhas:
        base, venc = data_iso(r[c_base]), data_iso(r[c_venc])
        if not base or not venc:
            continue
        chave = (r[c_tipo].strip(), venc)
        if chave not in ultimo or base > ultimo[chave]["data_base"]:
            ultimo[chave] = {"tipo": r[c_tipo].strip(), "vencimento": venc, "data_base": base,
                             "taxa_compra": num(r.get(c_tc)), "taxa_venda": num(r.get(c_tv)),
                             "pu_compra": num(r.get(c_pc)), "pu_venda": num(r.get(c_pv)), "pu_base": num(r.get(c_pb))}
    if not ultimo:
        return None
    data_max = max(v["data_base"] for v in ultimo.values())
    # títulos vencidos ou sem preço recente saem (último preço há mais de 10 dias do arquivo)
    corte = (dt.date.fromisoformat(data_max) - dt.timedelta(days=10)).isoformat()
    titulos = sorted((v for v in ultimo.values() if v["data_base"] >= corte and v["vencimento"] >= data_max and v["pu_venda"]), key=lambda v: (v["tipo"], v["vencimento"]))
    return {
        "atualizado_em": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "data_base": data_max,
        "fonte": "Tesouro Transparente (Tesouro Nacional) · PrecoTaxaTesouroDireto.csv · preços da manhã, 1x por dia útil",
        "titulos": titulos,
    }


def main():
    url = url_csv()
    log("baixando", url)
    b = baixar(url)
    if not b:
        log("sem arquivo; mantém o anterior")
        return 1
    texto = b.decode("latin-1") if b[:3] != b"\xef\xbb\xbf" else b.decode("utf-8-sig")
    out = montar(texto)
    if not out or len(out["titulos"]) < 5:
        log("arquivo sem títulos suficientes; mantém o anterior")
        return 1
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"{len(out['titulos'])} títulos · data-base {out['data_base']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
