"""Cotas diárias dos fundos de previdência (CVM) → data/cotas/ (usado pelo Lectnex PRO).

Fontes (dados abertos da CVM, licença ODbL):
  * Cadastro de fundos e classes (registro_fundo_classe.zip; cad_fi.csv como reserva) para achar as classes de previdência
    (FIE, PGBL, VGBL, "Previdência" na classificação ANBIMA ou no nome);
  * Informe Diário (inf_diario_fi_AAAAMM.zip), com o valor da cota de cada dia útil (publicado com cerca de 1 dia de atraso).
Saída, dividida pelos 2 primeiros dígitos do CNPJ (o PRO só baixa o arquivo do fundo que precisa; nada da carteira do dono sai do PRO):
  data/cotas/XX.json = {"atualizado_em", "fundos": {cnpj: {"n": nome, "t": "prev", "d": última data, "c": última cota,
                        "dias": {AAAA-MM-DD: cota} (últimos 10 dias úteis), "meses": {AAAA-MM: cota do último dia do mês} (até 36 meses)}}}
  data/cotas/indice.json = [[cnpj, nome, tipo], ...] para a busca por nome no PRO.
Uso: python3 coletor/cvm_cotas.py [--meses N]  (N = meses de informe diário a ler; padrão 2; 36 na primeira carga)
"""
import argparse
import csv
import datetime as dt
import io
import json
import re
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

BASE = "https://dados.cvm.gov.br/dados/FI"
URL_INF = BASE + "/DOC/INF_DIARIO/DADOS/inf_diario_fi_{ym}.zip"
URL_INF_HIST = BASE + "/DOC/INF_DIARIO/DADOS/HIST/inf_diario_fi_{ano}.zip"
URL_CAD_NOVO = BASE + "/CAD/DADOS/registro_fundo_classe.zip"
URL_CAD_LEGADO = BASE + "/CAD/DADOS/cad_fi.csv"
UA = "Lectnex-coletor/1.0 (site educacional; dados abertos CVM)"
SAIDA = Path("data/cotas")
DIAS_GUARDADOS = 10
MESES_GUARDADOS = 36
PREV_RE = re.compile(r"PREVID|\bPREV\b|\bFIE\b|\bFIFE\b|VGBL|PGBL", re.I)
csv.field_size_limit(10_000_000)


def log(*a):
    print("[cotas]", *a, file=sys.stderr, flush=True)


def baixar(url, tentativas=3):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            log(f"HTTP {e.code} em {url} (tentativa {i + 1})")
        except Exception as e:
            log(f"falha em {url}: {e} (tentativa {i + 1})")
        time.sleep(5 * (i + 1))
    return None


def dig(s):
    return re.sub(r"\D", "", s or "")


def num(v):
    try:
        return float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return None


def ler_csv(zf, nome):
    with zf.open(nome) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding="latin-1", newline=""), delimiter=";")


def achar(keys, *cands, contem=None):
    up = {k.upper(): k for k in keys}
    for c in cands:
        if c.upper() in up:
            return up[c.upper()]
    if contem:
        for k in keys:
            if all(p in k.lower() for p in contem):
                return k
    return None


def alvos():
    """{cnpj: (nome, tipo)} das classes em funcionamento que são de previdência."""
    out = {}
    novo = baixar(URL_CAD_NOVO)
    if novo:
        zf = zipfile.ZipFile(io.BytesIO(novo))
        for nome in zf.namelist():
            if "classe" not in nome.lower() or "subclasse" in nome.lower():
                continue
            cols = None
            for r in ler_csv(zf, nome):
                if cols is None:
                    k = list(r.keys())
                    cols = {"cnpj": achar(k, "CNPJ_Classe", contem=("cnpj",)), "nome": achar(k, "Denominacao_Social", contem=("denomina",)),
                            "sit": achar(k, "Situacao", contem=("situa",)), "cls": achar(k, "Classificacao"), "anb": achar(k, "Classificacao_Anbima", contem=("anbima",))}
                    log("cadastro:", nome, cols)
                    if not cols["cnpj"] or not cols["nome"]:
                        break
                sit = (r.get(cols["sit"]) or "").lower() if cols["sit"] else "em funcionamento"
                if "cancel" in sit or "liquida" in sit:
                    continue
                nm, anb, cls = (r.get(cols["nome"]) or "").strip(), (r.get(cols["anb"]) or "") if cols["anb"] else "", (r.get(cols["cls"]) or "") if cols["cls"] else ""
                tipo = "prev" if (PREV_RE.search(nm) or "previd" in anb.lower()) else None
                c = dig(r.get(cols["cnpj"]))
                if tipo and len(c) == 14:
                    out[c] = (nm[:90], tipo)
    if not out:
        leg = baixar(URL_CAD_LEGADO)
        if leg:
            for r in csv.DictReader(io.StringIO(leg.decode("latin-1")), delimiter=";"):
                if not (r.get("SIT") or "").upper().startswith("EM FUNC"):
                    continue
                nm, anb, cls = (r.get("DENOM_SOCIAL") or "").strip(), r.get("CLASSE_ANBIMA") or "", r.get("CLASSE") or ""
                tipo = "prev" if (PREV_RE.search(nm) or "previd" in anb.lower()) else None
                if tipo:
                    out[dig(r.get("CNPJ_FUNDO"))] = (nm[:90], tipo)
    log(f"classes de previdência: {len(out)}")
    return out


def meses(n):
    d = dt.date.today().replace(day=1)
    for _ in range(n):
        yield d.strftime("%Y%m")
        d = (d - dt.timedelta(days=1)).replace(day=1)


def ler_informes(n, alvo):
    """{cnpj: {data: cota}} dos últimos n meses do Informe Diário."""
    cotas = {}
    anos_hist = set()
    for ym in list(meses(n))[::-1]:
        z = baixar(URL_INF.format(ym=ym))
        if not z:
            anos_hist.add(ym[:4])
            continue
        lidos = 0
        zf = zipfile.ZipFile(io.BytesIO(z))
        for nome in zf.namelist():
            cols = None
            for r in ler_csv(zf, nome):
                if cols is None:
                    k = r.keys()
                    cols = {"cnpj": achar(k, "CNPJ_FUNDO_CLASSE", "CNPJ_FUNDO"), "dt": achar(k, "DT_COMPTC"), "q": achar(k, "VL_QUOTA"), "sub": achar(k, "ID_SUBCLASSE")}
                if cols["sub"] and (r.get(cols["sub"]) or "").strip():
                    continue
                c = dig(r.get(cols["cnpj"]))
                if c not in alvo:
                    continue
                q = num(r.get(cols["q"]))
                if q and q > 0:
                    cotas.setdefault(c, {})[r[cols["dt"]]] = float(f"{q:.9g}")
                    lidos += 1
        log(f"informe {ym}: {lidos} cotas")
    # meses antigos ficam em arquivos anuais (HIST)
    for ano in sorted(anos_hist):
        z = baixar(URL_INF_HIST.format(ano=ano))
        if not z:
            continue
        zf = zipfile.ZipFile(io.BytesIO(z))
        for nome in zf.namelist():
            cols = None
            for r in ler_csv(zf, nome):
                if cols is None:
                    k = r.keys()
                    cols = {"cnpj": achar(k, "CNPJ_FUNDO_CLASSE", "CNPJ_FUNDO"), "dt": achar(k, "DT_COMPTC"), "q": achar(k, "VL_QUOTA"), "sub": achar(k, "ID_SUBCLASSE")}
                if cols["sub"] and (r.get(cols["sub"]) or "").strip():
                    continue
                c = dig(r.get(cols["cnpj"]))
                if c in alvo:
                    q = num(r.get(cols["q"]))
                    if q and q > 0:
                        cotas.setdefault(c, {})[r[cols["dt"]]] = float(f"{q:.9g}")
        log(f"histórico {ano} lido")
    return cotas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meses", type=int, default=2)
    a = ap.parse_args()
    alvo = alvos()
    if not alvo:
        log("cadastro indisponível; mantém os arquivos anteriores")
        return 1
    novas = ler_informes(a.meses, alvo)
    if not novas:
        log("informe diário indisponível; mantém os arquivos anteriores")
        return 1
    SAIDA.mkdir(parents=True, exist_ok=True)
    shards = {}
    for p in SAIDA.glob("[0-9][0-9].json"):
        try:
            shards[p.stem] = json.loads(p.read_text(encoding="utf-8")).get("fundos", {})
        except Exception:
            shards[p.stem] = {}
    for c, (nm, tipo) in alvo.items():
        sh = shards.setdefault(c[:2], {})
        f = sh.get(c) or {"dias": {}, "meses": {}}
        f["n"], f["t"] = nm, tipo
        dias = dict(f.get("dias") or {})
        dias.update(novas.get(c, {}))
        if not dias:
            sh.pop(c, None)
            continue
        ms = dict(f.get("meses") or {})
        for d in sorted(dias):
            ms[d[:7]] = dias[d]          # o último dia de cada mês prevalece
        ult = max(dias)
        f["d"], f["c"] = ult, dias[ult]
        f["dias"] = {d: dias[d] for d in sorted(dias)[-DIAS_GUARDADOS:]}
        f["meses"] = {m: ms[m] for m in sorted(ms)[-MESES_GUARDADOS:]}
        sh[c] = f
    agora = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    indice = []
    for k, fundos in sorted(shards.items()):
        fundos = {c: f for c, f in fundos.items() if c in alvo}
        (SAIDA / f"{k}.json").write_text(json.dumps({"atualizado_em": agora, "fonte": "CVM · Informe Diário e Cadastro de fundos (ODbL)", "fundos": fundos}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        indice += [[c, f["n"], f["t"]] for c, f in fundos.items()]
    (SAIDA / "indice.json").write_text(json.dumps({"atualizado_em": agora, "fundos": sorted(indice, key=lambda x: x[1])}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"{len(indice)} fundos publicados em {len(shards)} arquivos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
