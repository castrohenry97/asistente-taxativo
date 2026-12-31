#!/usr/bin/env python3
"""Busca, corrobora, descarga y convierte las normas ambientales del MARN.

    python buscar.py                 revisa el sitio y actualiza ./normas
    python buscar.py --solo-buscar   muestra qué encontró, sin descargar
    python buscar.py --sitio URL     otro servidor (para pruebas)
"""
import argparse, hashlib, json, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

import pdfplumber

from extraer import CATS, NOM, leer_listado, leer_registro, revisar

SITIO = "https://marn.gob.gt"
PAGINAS = ["/material-de-apoyo-v-ambiente/", "/instrumentos-ambientales/"]
AGENTE = "AsistenteTaxativo/0.1 (consulta diaria de normas publicas)"
# clave, nombre, qué debe decir el PDF, cómo buscarlo y cómo leerlo
DOCS = [
    dict(k="listado", n="Listado taxativo", num="402-2021", buscar=["taxativo"], archivo=r"taxativ",
         debe=[r"acuerdo\s+ministerial", r"listado\s+taxativo"], no=r"registro|RA-\d", leer=leer_listado, minimo=700),
    dict(k="registro", n="Actividades de registro", num="RA-10-2021", buscar=["taxativo"], archivo=r"taxativ.*(RA-\d|registro)",
         debe=[r"categor[ií]as?\s+de\s+registro"], no=None, leer=leer_registro, minimo=165),
    dict(k="recsa", n="RECSA", num="137-2016", buscar=["137-2016"], archivo=r"137-2016",
         debe=[r"137\s*-\s*2016", r"evaluaci[oó]n,?\s+control\s+y\s+seguimiento"], no=None, leer=None, minimo=0),
]
# publicaciones que podrían cambiar una norma: se avisan, no se aplican solas
VIGILAR = ["taxativo", "acuerdo ministerial", "acuerdo gubernativo", "RECSA", "reforma"]


LECTOR = 2      # subir al corregir extraer.py: vuelve a convertir sin anunciar un cambio legal


def pedir(url, intentos=3):
    for i in range(intentos):
        try:
            q = urllib.request.Request(url, headers={"User-Agent": AGENTE})
            with urllib.request.urlopen(q, timeout=90) as r:
                return r.read(), r.headers, r.url
        except Exception as e:
            if i == intentos - 1 or getattr(e, "code", 0) in (401, 403, 404):
                raise
            time.sleep(3 * (i + 1))


def media(sitio, termino):
    q = urllib.parse.urlencode({"search": termino, "mime_type": "application/pdf", "per_page": 50,
                                "orderby": "date", "order": "desc", "_fields": "id,date,source_url"})
    return [{"fecha": m["date"][:10], "url": m["source_url"]} for m in json.loads(pedir(f"{sitio}/wp-json/wp/v2/media?{q}")[0])]


def buscar(sitio):
    """Candidatos por documento: primero lo que el MARN enlaza hoy en sus páginas, luego lo más reciente."""
    enlazados = []
    for p in PAGINAS:
        try:
            enlazados += re.findall(r'href="([^"]+\.pdf)"', pedir(sitio + p)[0].decode("utf-8", "ignore"))
        except Exception as e:
            print(f"  aviso: no abrió {p}: {e}", file=sys.stderr)
    cache, res = {}, {}
    for d in DOCS:
        c = {}
        for t in d["buscar"]:
            for m in cache.setdefault(t, media(sitio, t)):
                nom = m["url"].rsplit("/", 1)[-1]
                if re.search(d["archivo"], nom, re.I) and not (d["no"] and re.search(d["no"], nom, re.I)):
                    c[m["url"]] = dict(m, enlazado=m["url"] in enlazados)
        res[d["k"]] = sorted(c.values(), key=lambda m: (m["enlazado"], m["fecha"], m["url"]), reverse=True)
    vistos = {}
    for t in VIGILAR:
        for m in cache.setdefault(t, media(sitio, t)):
            vistos[m["url"]] = m["fecha"]
    return res, vistos


def corroborar(datos, url, final, sitio, d):
    """Devuelve (motivos de rechazo, número de acuerdo)."""
    mal = []
    if urllib.parse.urlparse(final).netloc != urllib.parse.urlparse(sitio).netloc:
        mal.append("el archivo no viene del sitio oficial")
    if not datos.startswith(b"%PDF"):
        return mal + ["no es un PDF"], None
    tmp = Path(".tmp.pdf")
    tmp.write_bytes(datos)
    with pdfplumber.open(tmp) as p:
        t = " ".join((x.extract_text() or "") for x in p.pages[:4])
    for r in d["debe"]:
        if not re.search(r, t, re.I):
            mal.append(f"el texto no contiene «{r}»")
    m = re.search(r"ACUERDO\s+(?:MINISTERIAL|GUBERNATIVO)\s+N\S*\s*(\d+\s*-\s*\d{4})", t, re.I)
    n = re.sub(r"\s", "", m[1]) if m else None
    if not n:
        m = re.search(r"(RA-\d+-\d{4})", urllib.parse.unquote(url))
        n = m[1] if m else None
    return mal, n


def rango(r):
    if r.get("duda"):
        return f"⚠ {r['duda']}"
    a = f"{'≥' if r.get('min_incl') else '>'} {r['min']:,g}" if r["min"] is not None else ""
    b = f"{'<' if r.get('max_excl') else '≤'} {r['max']:,g}" if r["max"] is not None else ""
    return f"{a} a {b}" if a and b else a or b


def a_markdown(titulo, num, url, fecha, sha, filas, av):
    cats = ["CR"] if filas and "CR" in filas[0]["lim"] else CATS
    dudas = {}
    for a in av:
        if "id" in a:
            dudas.setdefault(a["id"], []).append(a["texto"] or a["tipo"])
    o = [f"# {titulo}", "", f"- Documento: {num}", f"- Fuente: {url}", f"- Publicado en el sitio: {fecha}",
         f"- Huella SHA-256: `{sha}`", f"- Filas: {len(filas)}", ""]
    o += [f"> Página {a['pag']}: {a['texto']}" for a in av if "id" not in a]
    limpia = lambda s: s.replace("|", "\\|")
    ant = None
    for f in filas:
        if (f["sector"], f["sub"]) != ant:
            if not ant or ant[0] != f["sector"]:
                o += ["", f"## {f['sector']}"]
            if f["sub"]:
                o += ["", f"### {f['sub']}"]
            o += ["", "| No. | Actividad (CIIU) | Descripción | Factor | Unidad | " + " | ".join(NOM[c] for c in cats) + " | Nota | Pág. |",
                  "|---|---|---|---|---|" + "---|" * (len(cats) + 2)]
            ant = (f["sector"], f["sub"])
        nota = "; ".join(filter(None, [f["nota"]] + ["⚠ " + x for x in dudas.get(f["id"], [])]))
        o.append("| " + " | ".join([str(f["no"]), limpia(f"{f['act']} ({f['ciiu']})"), limpia(f["desc"]), f["factor"], f["unidad"]]
                                   + [rango(f["rango"][c]) if c in f["rango"] else "" for c in cats] + [limpia(nota), str(f["pag"])]) + " |")
    return "\n".join(o) + "\n"


def texto_a_markdown(titulo, num, url, fecha, sha, ruta):
    with pdfplumber.open(ruta) as p:
        t = "\n".join((x.extract_text() or "") for x in p.pages)
    t = re.sub(r"\n(T[IÍ]TULO\s*[IVXL]+)", r"\n\n## \1", t)
    t = re.sub(r"\n(ART[IÍ]CULO\s+\d+(?:\s+(?:BIS|TER|QU[AÁ]TER|QUINQUIES))?\s*\.-?)", r"\n\n### \1\n\n", t, flags=re.I)
    return f"# {titulo}\n\n- Documento: {num}\n- Fuente: {url}\n- Publicado en el sitio: {fecha}\n- Huella SHA-256: `{sha}`\n\n{t}\n"


def comparar(a, b):
    k = lambda f: (f["sector"][:2], f["sub"][:1], f["no"]) if f["sub"] else (f["sector"], "", f["no"])
    A, B = {k(f): f for f in a}, {k(f): f for f in b}
    c = [dict(tipo="fila nueva", id=B[x]["id"], desc=B[x]["desc"]) for x in B if x not in A]
    c += [dict(tipo="fila eliminada", id=A[x]["id"], desc=A[x]["desc"]) for x in A if x not in B]
    for x in B:
        if x in A:
            for cat in ["CR"] + CATS:
                r0, r1 = A[x]["rango"].get(cat), B[x]["rango"].get(cat)
                if r0 != r1:
                    c.append(dict(tipo="límite", id=B[x]["id"], desc=B[x]["desc"], cat=NOM[cat],
                                  antes=rango(r0) if r0 else "sin límite", ahora=rango(r1) if r1 else "sin límite"))
            if any(A[x][z] != B[x][z] for z in ("desc", "unidad")):
                c.append(dict(tipo="texto", id=B[x]["id"], desc=B[x]["desc"], antes=f"{A[x]['desc']} [{A[x]['unidad']}]"))
    return c


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sitio", default=SITIO)
    ap.add_argument("--salida", default="normas")
    ap.add_argument("--solo-buscar", action="store_true")
    a = ap.parse_args()
    raiz = Path(a.salida)
    ahora = datetime.now(timezone.utc).isoformat(timespec="seconds")
    f_est = raiz / "estado.json"
    est = json.loads(f_est.read_text("utf-8")) if f_est.exists() else {"docs": {}, "vistos": {}, "historial": []}
    try:
        cand, vistos = buscar(a.sitio)
    except Exception as e:
        print(f"No se pudo consultar el sitio: {e}. Se conserva lo que había.")
        return 2
    if a.solo_buscar:
        print(json.dumps(cand, ensure_ascii=False, indent=1))
        return 0
    for s in ("pdf", "markdown", "datos"):
        (raiz / s).mkdir(parents=True, exist_ok=True)
    for d in DOCS:
        e = est["docs"].setdefault(d["k"], {"nombre": d["n"], "estado": "sin datos"})
        e["revisado"] = ahora
        if not cand[d["k"]]:
            e["alerta"] = "No apareció en el sitio"
            print(f"{d['n']}: no apareció; se conserva la versión anterior")
            continue
        c = cand[d["k"]][0]
        datos, _, final = pedir(c["url"])
        sha = hashlib.sha256(datos).hexdigest()
        mismo = sha == e.get("sha")
        if e.get("lector") == LECTOR and (mismo or sha == e.get("pendiente", {}).get("sha")):
            e.pop("alerta", None)
            print(f"{d['n']}: sin cambios")
            continue
        mal, num = corroborar(datos, c["url"], final, a.sitio, d)
        num = num or d["num"]
        filas, av = [], []
        if not mal and d["leer"]:
            r = d["leer"](".tmp.pdf")
            filas, av = r if isinstance(r, tuple) else (r, [])
            if d["k"] == "listado":
                av = av + revisar(filas)
            if len(filas) < d["minimo"]:
                mal.append(f"solo se leyeron {len(filas)} filas; se esperaban al menos {d['minimo']}")
            vac = sum(not f["desc"] or not f["unidad"] for f in filas)
            if vac > len(filas) * 0.02:
                mal.append(f"{vac} filas sin descripción o unidad")
        viejo = raiz / "datos" / f"{d['k']}.json"
        cam = []
        if filas and viejo.exists():
            cam = comparar(json.loads(viejo.read_text("utf-8"))["filas"], filas)
            if not mismo and len(cam) > len(filas) * 0.4:
                mal.append(f"{len(cam)} diferencias: demasiadas para aplicarlas sin revisión")
        if mal:
            e["pendiente"] = {"sha": sha, "url": c["url"], "fecha": c["fecha"], "motivos": mal}
            e["lector"] = LECTOR
            e["estado"] = "por verificar" if e.get("sha") else "sin datos"
            print(f"{d['n']}: POR VERIFICAR, no se aplicó: {'; '.join(mal)}")
            continue
        base = f"{d['k']}_{num}_{sha[:8]}"
        (raiz / "pdf" / f"{base}.pdf").write_bytes(datos)
        md = a_markdown(d["n"], num, c["url"], c["fecha"], sha, filas, av) if filas else texto_a_markdown(d["n"], num, c["url"], c["fecha"], sha, ".tmp.pdf")
        (raiz / "markdown" / f"{d['k']}.md").write_text(md, "utf-8")
        if filas:
            viejo.write_text(json.dumps({"num": num, "url": c["url"], "sha": sha, "filas": filas, "avisos": av}, ensure_ascii=False), "utf-8")
        nuevo = not e.get("sha")
        e.update(sha=sha, num=num, url=c["url"], fecha=c["fecha"], filas=len(filas), avisos=len(av), estado="vigente", aplicado=ahora, lector=LECTOR)
        e.pop("pendiente", None), e.pop("alerta", None)
        if mismo:
            print(f"{d['n']}: mismo documento, reconvertido con el lector {LECTOR}; {len(cam)} lecturas corregidas")
            continue
        est["historial"].insert(0, {"cuando": ahora, "doc": d["n"], "num": num, "url": c["url"], "primera": nuevo, "cambios": cam})
        print(f"{d['n']}: {'primera carga' if nuevo else 'ACTUALIZADO'} ({num}), {len(filas)} filas, {len(av)} avisos, {len(cam)} cambios")
    if est["vistos"]:
        est["novedades"] = [{"url": u, "fecha": f} for u, f in vistos.items() if u not in est["vistos"]] + est.get("novedades", [])
        for n in est["novedades"]:
            if n["url"] not in est["vistos"]:
                print("Publicación nueva para revisar:", n["url"])
    est["vistos"].update(vistos)
    est["revisado"] = ahora
    f_est.write_text(json.dumps(est, ensure_ascii=False, indent=1), "utf-8")
    Path(".tmp.pdf").unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
