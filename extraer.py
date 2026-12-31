"""Convierte el listado taxativo del MARN (PDF) en filas verificables."""
import re
from collections import defaultdict
import pdfplumber

CATS = ["C", "PGA", "B2", "B1", "A"]
NOM = {"CR": "CR", "C": "C", "PGA": "C con PGA", "B2": "B2", "B1": "B1", "A": "A"}
XLIM = [291, 318, 349, 377, 405, 433, 464, 497, 528, 556]          # inicio de cada Min/Max
XTXT = {"no": 41, "act": 58, "desc": 115, "factor": 176, "unidad": 214, "ciiu": 260}
LIM = re.compile(r"\*{0,2}(<=|>=|<|>|=)?\*?-?(\d[\d.,]*)\*?$")


def numero(s):
    s = s.rstrip(".,")
    if re.fullmatch(r"\d{1,3}(,\d{3})+", s):
        s = s.replace(",", "")
    return float(s.replace(",", "."))


def lineas(ws, tol=3.0):
    """Agrupa palabras en renglones y conserva el centro vertical."""
    out = []
    for w in sorted(ws, key=lambda w: (w["top"], w["x0"])):
        y = (w["top"] + w["bottom"]) / 2
        if out and abs(out[-1][0] - y) < tol:
            out[-1][1].append(w)
        else:
            out.append([y, [w]])
    return [(y, " ".join(w["text"] for w in sorted(g, key=lambda w: w["x0"]))) for y, g in out]


def repartir(ls, ys, inicio_pagina, prosa=False):
    """Asigna renglones a filas: en el PDF cada celda está centrada respecto a su número.
    Devuelve (grupo inicial sin número, grupos por fila) con el menor error de centrado."""
    n, m = len(ls), len(ys)
    INF = float("inf")
    pre = [0]
    for y, _ in ls:
        pre.append(pre[-1] + y)
    best = [[INF] * (n + 1) for _ in range(m + 1)]
    prev = [[0] * (n + 1) for _ in range(m + 1)]
    for j in range(n + 1):                                   # j renglones de continuación
        best[0][j] = 0 if j == 0 else (4 + j if inicio_pagina else INF)
    for i in range(1, m + 1):
        for j in range(n + 1):
            for k in range(j + 1):
                if best[i - 1][k] == INF:
                    continue
                c = 400 if j == k else ((pre[j] - pre[k]) / (j - k) - ys[i - 1]) ** 2
                if prosa and j > k:
                    t = ls[k][1].lstrip("*")
                    c += 45 * (t[:1].islower() or t[:1] == "(")            # una fila no empieza en minúscula
                    c += 12 * (not ls[j - 1][1].rstrip("* ").endswith((".", ")")))
                if best[i - 1][k] + c < best[i][j]:
                    best[i][j], prev[i][j] = best[i - 1][k] + c, k
    gr, j = [], n
    for i in range(m, 0, -1):
        k = prev[i][j]
        gr.append(ls[k:j])
        j = k
    return ls[:j], gr[::-1]


def reparar(ws, x0):
    """Límites que el PDF trae partidos ('< =10', '<= 120') o pegados a otro texto ('>5/negrita]')."""
    out = []
    for w in ws:
        a = out[-1] if out else None
        if a and a["x0"] >= x0 and re.fullmatch(r"\*?[<>]=?", a["text"]) and abs(a["top"] - w["top"]) < 2 \
                and re.match(r"=?\d", w["text"]) and 0 <= w["x0"] - a["x1"] < 12:
            a.update(text=a["text"] + w["text"], x1=w["x1"])
            continue
        m = re.fullmatch(r"(\*?[<>]=?[\d.,]*\d)([^\d.,*].*)", w["text"])
        out.append(dict(w, text=m[1]) if m and w["x0"] >= x0 else dict(w))
    return out


def disposicion(ws):
    """Posición de las columnas según el encabezado de la página; si no hay, la habitual."""
    filas = defaultdict(list)
    for w in ws:
        if w["text"] in ("Min", "Max"):
            filas[round(w["top"] / 3)].append(w)
    for g in filas.values():
        g.sort(key=lambda w: w["x0"])
        xs = [w["x0"] for w in g]
        if len(g) >= 8 and [w["text"] for w in g[:4]] == ["Min", "Max", "Min", "Max"]:
            if abs(xs[0] - XLIM[0]) < 6 and len(xs) == 10:
                return XTXT, xs, True
            y = g[0]["top"]
            cab = [w for w in ws if y - 45 < w["top"] < y + 6]
            x = dict(XTXT)
            for k, t in (("factor", "FACTOR"), ("unidad", "UNIDAD"), ("ciiu", "CIIU-")):
                h = [w["x0"] for w in cab if w["text"] == t]
                if h:
                    x[k] = min(h)
            return x, xs, len(xs) == 10
    return XTXT, XLIM, True


def leer_listado(ruta):
    filas, avisos, sector, sub = [], [], "", ""
    with pdfplumber.open(ruta) as d:
        for np, p in enumerate(d.pages, 1):
            ws = p.extract_words(x_tolerance=1.5, y_tolerance=2)
            xt, xl, completa = disposicion(ws)
            ws = reparar(ws, xl[0] - 4)
            if not completa:
                avisos.append({"pag": np, "tipo": "columnas_cortadas",
                               "texto": f"La página solo muestra {len(xl)} de 10 columnas de límites: la categoría A no es visible."})
            bordes = [xt[k] - 3 for k in ("act", "desc", "factor", "unidad", "ciiu")] + [xl[0] - 4]
            col = lambda w: max(sum(w["x0"] >= b for b in bordes),
                                1 if w["x0"] > 46 and re.search(r"[A-Za-zÁÉÍÓÚÑáéíóúñ(]", w["text"]) else 0)
            # separadores: títulos de sector y encabezados
            seps = []
            ren = lineas(ws)
            for i, (y, t) in enumerate(ren):
                if re.match(r"\*?SECTOR\s*\d", t):
                    for _, t2 in ren[i + 1:i + 3]:
                        if re.search(r"\bNo\.|ACTIVIDAD|FACTOR|Categor|UNIDAD|SECTOR\s*\d|\d", t2) or t2 != t2.upper():
                            break
                        t += " " + t2
                    seps.append((y, "sector", t))
            pie = [w["top"] for w in ws if w["text"] == "PBX:2423-0500" or (w["text"] == "avenida" and w["top"] > 650)]
            pie += [y - 5 for y, t in ren if filas and re.match(r"\W*ART[IÍ]CULO\s+\d", t)]      # termina la tabla
            fin = min(pie, default=p.height) - 2
            cabs = []
            for w in ws:
                if w["text"] == "Min":
                    cabs.append(w["bottom"])
            cabs = sorted({round(c) for c in cabs})
            cortes = [(0, None)] + [(y, t) for y, _, t in seps] + [(fin, None)]
            for (y0, tit), (y1, _) in zip(cortes, cortes[1:]):
                if tit:
                    m = re.match(r"\*?SECTOR\s*(\d+)[.,]?\s*(.*?)(?:;\s*SUBSECTOR\s*(\w)\.?\s*(.*))?$", tit)
                    ns = f"{m[1]}. {m[2].strip().rstrip('.').replace(';', ',')}"
                    if sector.startswith(m[1]):
                        ns = sector                          # el documento varía tildes y comas
                    if m[3]:
                        sector, sub = ns, f"{m[3]}. {m[4].strip().rstrip('.')}"
                    elif not sector.startswith(m[1]):
                        sector, sub = ns, ""
                c = [c for c in cabs if y0 < c < y1]
                ini = max(c) if c else y0
                if not c and tit:                            # encabezado partido entre páginas
                    if not any(w["text"] == "No." and y0 < w["top"] < y1 for w in ws):
                        ini = y0 + 4
                    else:
                        continue
                b = [w for w in ws if ini < (w["top"] + w["bottom"]) / 2 < y1 - 3 or
                     (ini < (w["top"] + w["bottom"]) / 2 < y1 - 1 and y1 == fin)]
                nums = [w for w in b if w["x0"] < xt["act"] - 3 and w["x0"] > xt["no"] - 6
                        and re.fullmatch(r"\*?\d{1,3}", w["text"])]
                nums.sort(key=lambda w: w["top"])
                ys = [(w["top"] + w["bottom"]) / 2 for w in nums]
                grupos, cont, ext = {}, {}, []
                for i, k in enumerate(("act", "desc", "factor", "unidad"), 1):
                    cl = lineas([w for w in b if col(w) == i])
                    cont[k], grupos[k] = repartir(cl, ys, tit is None, k in ("act", "desc"))
                if filas and tit is None and filas[-1]["pag"] == np - 1 and not c or (filas and tit is None and any(cont.values())):
                    u = filas[-1]
                    for k in ("act", "desc", "factor", "unidad"):
                        x = " ".join(t for _, t in cont[k])
                        if x:
                            u[k] = (u[k] + " " + x).strip()
                nuevas = []
                for i, w in enumerate(nums):
                    yy = [y for k in ("act", "desc") for y, _ in grupos[k][i]] + [ys[i]]
                    ext.append((min(yy) - 6, max(yy) + 6))
                    nuevas.append({"pag": np, "sector": sector, "sub": sub, "no": int(w["text"].strip("*")),
                                   **{k: " ".join(t for _, t in grupos[k][i]) for k in ("act", "desc", "factor", "unidad")},
                                   "ciiu": "", "lim": {}, "nota": "", "corte": not completa})
                # renglones de límites: si una fila recibe dos, el segundo pertenece a la siguiente
                # (ocurre cuando el límite va escrito encima de una nota)
                ylim = []
                for y in sorted((w["top"] + w["bottom"]) / 2 for w in b if col(w) == 6 and LIM.fullmatch(w["text"])
                                and re.match(r"\*?[<>=]", w["text"])):
                    if not ylim or y - ylim[-1] > 4:
                        ylim.append(y)
                dueno, usados = {}, set()
                for y in ylim:
                    q = [i for i, (a, z) in enumerate(ext) if a <= y <= z] or list(range(len(ext)))
                    if not q:
                        continue
                    i = min(q, key=lambda i: abs(ys[i] - y))
                    if i in usados and i + 1 < len(ys):
                        i += 1
                    usados.add(i)
                    dueno[y] = i
                for w in b:                                   # CIIU, límites y notas
                    cw = col(w)
                    if cw < 5:
                        continue
                    y = (w["top"] + w["bottom"]) / 2
                    q = [i for i, (a, z) in enumerate(ext) if a <= y <= z] or list(range(len(ext)))
                    if not q:
                        if cw == 6 and filas and not LIM.fullmatch(w["text"]):
                            filas[-1]["nota"] += " " + w["text"]
                        continue
                    i = min(q, key=lambda i: abs(ys[i] - y))
                    if cw == 6 and LIM.fullmatch(w["text"]):
                        i = next((d for v, d in dueno.items() if abs(v - y) < 4), i)
                    f = nuevas[i]
                    if cw == 5:
                        f["ciiu"] += w["text"]
                        continue
                    t = w["text"]
                    m = LIM.fullmatch(t)
                    j = min(range(len(xl)), key=lambda j: abs(xl[j] - w["x0"]))
                    vecino = any(v is not w and abs(v["top"] - w["top"]) < 2 and re.search(r"[A-Za-z]{2}", v["text"])
                                 and -1 < min(abs(v["x0"] - w["x1"]), abs(w["x0"] - v["x1"])) < 6 for v in b)
                    if m and (m[1] or not vecino):
                        cat = CATS[j // 2]
                        r = f["lim"].setdefault(cat, {})
                        lado = "min" if j % 2 == 0 else "max"
                        if lado in r:
                            avisos.append({"pag": np, "tipo": "doble_valor", "fila": f["no"], "texto": f"{cat} {lado}: {r[lado]['t']} y {t}"})
                        r[lado] = {"v": numero(m[2]), "s": m[1] or "", "t": t.strip("*")}
                    elif t not in ("*", "-", "**"):
                        f["nota"] += " " + t
                filas += nuevas
    for f in filas:
        for k in ("act", "desc", "factor", "unidad", "nota"):
            f[k] = re.sub(r"\s+", " ", f[k]).replace("*", "").replace("\\'", "'").removeprefix("(CIIU) ").strip()
        f["desc"] = re.sub(r"\s*Ratificación\. Vigencia\..*$", "", f["desc"])
        f["ciiu"] = f["ciiu"].strip("*")
        if re.fullmatch(r"\d{3,4}", f["unidad"]):              # fila corrida una columna en el propio PDF
            f["ciiu"], f["unidad"], f["factor"] = f["unidad"], f["factor"], ""
            m = re.fullmatch(r"Área de (Hect\w+) agrícola", f["unidad"])
            if m:
                f["unidad"], f["factor"] = m[1], "Área de producción agrícola"
                f["desc"] = f["desc"].replace("producción y producción Cosecha", "producción y cosecha")
        f["id"] = f"{f['sector'][:2]}{f['sub'][:1]}-{f['no']}"
        f["rango"] = {c: interpretar(r) for c, r in f["lim"].items()}
    return filas, avisos


def leer_registro(ruta):
    """Listado de actividades de registro (CR): tabla con bordes, salvo donde la página la corta."""
    filas, notas, xs = [], [], None
    with pdfplumber.open(ruta) as d:
        for p in d.pages:                                    # posición de las 7 columnas
            for t in p.find_tables():
                r = t.rows[0].cells
                if len(r) == 7 and all(r):
                    xs = [c[0] for c in r] + [r[-1][2]]
        for np, p in enumerate(d.pages, 1):
            ws = [w for w in p.extract_words() if xs and xs[0] - 2 < w["x0"] < xs[-1]]
            if not ws:
                continue
            tb = p.find_table({"vertical_strategy": "explicit", "explicit_vertical_lines": xs, "horizontal_strategy": "lines",
                                 "explicit_horizontal_lines": [min(w["top"] for w in ws) - 3, max(w["bottom"] for w in ws) + 3]})
            if not tb:
                continue
            for i, (r, fila) in enumerate(zip(tb.extract(), tb.rows)):
                c = [re.sub(r"\s+", " ", x or "").strip() for x in r]
                todo = " ".join(filter(None, c))
                if not todo:
                    continue
                x0, y0, x1, y1 = fila.bbox
                banda = " ".join(t for _, t in lineas([w for w in ws if y0 <= (w["top"] + w["bottom"]) / 2 <= y1]))
                if i and filas and c[6] and not any(c[:6]) and not re.search(r"Min|Categor", c[6]):
                    filas[-1]["_l"] += " " + c[6]            # celda de límites dividida: nota de esa misma fila
                    continue
                if i and not c[0].isdigit():                 # a media página no hay filas partidas: es encabezado o nota
                    if filas and re.search(r"[a-z]{4}", banda) and not re.search(r"Min\b|SECTOR|Categor", banda):
                        notas.append((np, y0, banda))
                    continue
                if re.search(r"SECTOR|CATEGOR[IÍ]A|DESCRIPCI|ECON[OÓ]MICA|MEDIDA|IMPACTO|\bMin\b", todo) and not c[0].isdigit():
                    continue
                if re.fullmatch(r"\d{1,3}", c[0]):
                    f = {"pag": np, "sector": "", "y": (np, fila.bbox[1]), "sub": "", "no": int(c[0]), "act": c[1], "desc": c[2], "factor": c[3],
                         "unidad": c[4], "ciiu": c[5].replace(" ", ""), "lim": {}, "nota": "", "corte": False, "_l": c[6]}
                    filas.append(f)
                elif filas:                                  # continuación de una fila partida
                    f = filas[-1]
                    for k, x in zip(("act", "desc", "factor", "unidad"), c[1:5]):
                        f[k] = f"{f[k]} {x}".strip()
                    f["ciiu"] += c[5].replace(" ", "")
                    f["_l"] = f"{f['_l']} {c[6]}".strip()
        titulos = []
        for p in d.pages:
            for _, t in lineas(p.extract_words()):
                if re.match(r"SECTOR\s+[A-ZÁÉÍÓÚÑ ]+$", t):
                    titulos.append(t.title())
    ix = -1
    for f in filas:
        if f["no"] == 1:
            ix += 1
        f["sector"] = titulos[ix] if ix < len(titulos) else f"Sector {ix + 1}"
        for x in f.pop("_l").split():
            m = LIM.fullmatch(x)
            if m and not f["nota"]:                          # un número dentro de la nota no es el límite
                f["lim"].setdefault("CR", {})["min" if m[1] in (">", ">=") else "max"] = {"v": numero(m[2]), "s": m[1] or "", "t": x}
            else:
                f["nota"] += x + " "
        f.update(nota=f["nota"].strip(), rango={c: interpretar(z) for c, z in f["lim"].items()})
    for np, y, t in notas:                                   # la nota va bajo el título del sector: rige para sus filas
        sig = next((f for f in filas if f["y"] > (np, y)), None)
        for f in filas:
            if sig and f["sector"] == sig["sector"] and f["y"] > (np, y):
                f["nota"] = f"{f['nota']} {t}".strip()
    n = {}
    for f in filas:
        f.pop("y")
        n.setdefault(f["sector"], len(n) + 1)
        f["id"] = f"CR{n[f['sector']]:02d}-{f['no']}"
    return filas


def interpretar(r):
    """El signo manda: '>' es piso y '<=' es techo, sin importar la casilla. Sin signo, manda la casilla."""
    lo, hi = [], []
    for lado in ("min", "max"):
        x = r.get(lado)
        if x:
            (lo if x["s"].startswith(">") else hi if x["s"].startswith("<") else lo if lado == "min" else hi).append((x, lado))
    out = {"min": lo[0][0]["v"] if lo else None, "max": hi[0][0]["v"] if hi else None}
    if any(x["s"] == "<" for x, _ in hi):
        out["max_excl"] = True
    if any(x["s"] == ">=" for x, _ in lo):
        out["min_incl"] = True
    if len(lo) > 1 or len(hi) > 1 or (lo and hi and lo[0][1] == "max"):
        out["duda"] = " y ".join(r[k]["t"] for k in ("min", "max") if k in r)
    return out


def revisar(filas):
    """Contradicciones del propio documento o de la lectura."""
    out, vistos, ant = [], {}, None
    for f in filas:
        def a(tipo, texto):
            out.append({"id": f["id"], "pag": f["pag"], "tipo": tipo, "texto": texto})
        if f["id"] in vistos:
            a("id_repetido", f"También en la página {vistos[f['id']]}")
        vistos[f["id"]] = f["pag"]
        if ant and ant["sector"] == f["sector"] and ant["sub"] == f["sub"]:
            if f["no"] != ant["no"] + 1:
                a("salto_numeracion", f"De {ant['no']} a {f['no']}")
        elif f["no"] != 1:
            a("salto_numeracion", f"El subsector empieza en {f['no']}")
        ant = f
        if not f["desc"] or not f["act"]:
            a("texto_vacio", "Falta actividad o descripción")
        if not f["unidad"]:
            a("sin_unidad", "")
        if not f["lim"]:
            a("sin_limites", f["nota"][:120])
        rs = []
        for c in CATS:
            r = f["rango"].get(c)
            if not r:
                continue
            if r.get("duda"):
                a("limites_contradictorios", f"{NOM[c]}: {r['duda']}")
                continue
            v0, v1 = r["min"] if r["min"] is not None else 0, r["max"]
            if v1 is not None and v0 >= v1:
                a("rango_imposible", f"{NOM[c]}: más de {v0:g} hasta {v1:g}")
            rs.append((c, v0, v1))
        for (c1, a0, a1), (c2, b0, b1) in zip(rs, rs[1:]):
            if a1 is None:
                a("sin_tope", f"{NOM[c1]} no tiene máximo y luego sigue {NOM[c2]}")
            elif b0 < a1:
                a("traslape", f"{NOM[c1]} llega a {a1:g} y {NOM[c2]} empieza en {b0:g}")
            elif b0 > a1:
                a("vacio", f"Entre {a1:g} y {b0:g} no hay categoría ({NOM[c1]} y {NOM[c2]})")
        if rs and rs[-1][2] is not None and not f["corte"]:
            a("sin_categoria_final", f"{NOM[rs[-1][0]]} termina en {rs[-1][2]:g} y no hay categoría para valores mayores")
    return out
