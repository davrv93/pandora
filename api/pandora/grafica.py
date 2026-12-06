"""Rasteriza texto y stickers a PNG con Pillow para que ffmpeg los superponga (sin drawtext: un solo camino y sin escapes).

- Texto: fuente libre DejaVu Sans (api/fuentes). Tres estilos: limpio, globo, titulo. Los caracteres que la fuente no tiene se omiten.
- Stickers: los SVG simples del editor (api/stickers/stickers.json) con un mini rasterizador de trazos (M L H V C S Q T A Z).
"""
import functools
import json
import math
import re
import xml.etree.ElementTree as ET

from . import config

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
    HAY_PIL = True
except ImportError:   # pragma: no cover
    HAY_PIL = False


# ------------------------------------------------------------------ texto
@functools.lru_cache(maxsize=32)
def _fuente(negrita, tam):
    nombre = "DejaVuSans-Bold.ttf" if negrita else "DejaVuSans.ttf"
    return ImageFont.truetype(str(config.CFG.fuentes / nombre), int(tam))


@functools.lru_cache(maxsize=4)
def _mascara_ausente(negrita):
    f = _fuente(negrita, 40)
    return bytes(f.getmask("￿"))


def _limpiar(texto, negrita):
    f = _fuente(negrita, 40)
    ausente = _mascara_ausente(negrita)
    salida = []
    for c in texto:
        if c in "\n ":
            salida.append(c)
        elif c.isprintable() and bytes(f.getmask(c)) != ausente:
            salida.append(c)
    return "".join(salida)


def _envolver(texto, fuente, ancho_max):
    lineas = []
    for parrafo in texto.split("\n"):
        actual = ""
        for palabra in parrafo.split(" "):
            prueba = (actual + " " + palabra).strip()
            if fuente.getlength(prueba) <= ancho_max or not actual:
                actual = prueba
            else:
                lineas.append(actual)
                actual = palabra
        lineas.append(actual)
    return lineas[:8]


ESTILOS = ("limpio", "globo", "titulo")


def texto_png(texto, estilo, tam, ancho_max, letras=None):
    """PNG RGBA (Image) con el bloque de texto. `letras` limita a los primeros n caracteres visibles pero conserva el diseno
    completo (para la animacion maquina el bloque no se mueve). Devuelve (imagen, ancho, alto)."""
    negrita = True
    tam = max(8, min(400, int(tam)))
    fuente = _fuente(negrita, tam)
    limpio = _limpiar(str(texto), negrita)
    lineas = _envolver(limpio, fuente, ancho_max)
    paso = int(tam * 1.22)
    pad = int(tam * 0.5) if estilo == "globo" else int(tam * 0.3)
    borde = {"limpio": 0, "globo": 0, "titulo": max(2, round(tam * 0.09))}[estilo]
    sombra = max(3, tam // 14)
    ancho_txt = max((fuente.getlength(l) for l in lineas), default=1)
    w = int(ancho_txt + 2 * pad + 2 * borde + 2 * sombra)
    h = int(paso * len(lineas) + 2 * pad + 2 * borde + 2 * sombra)
    capa = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    ox, oy = sombra + borde, sombra + borde
    if estilo == "globo":
        sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((ox + 2, oy + sombra, w - ox + 2, h - oy + sombra), radius=int(tam * 0.7),
                                             fill=(0, 0, 0, 60))
        capa.alpha_composite(sh.filter(ImageFilter.GaussianBlur(sombra)))
        # pildora oscura rgba(20,18,43,.78) con texto blanco (convencion del editor, filtros.json)
        d.rounded_rectangle((ox, oy, w - ox, h - oy), radius=int(tam * 0.7), fill=(20, 18, 43, 199))
        relleno, trazo = (255, 255, 255, 255), None
    elif estilo == "titulo":
        relleno, trazo = (255, 255, 255, 255), (20, 18, 43, 255)     # blanco, peso 800, contorno oscuro de 0.09*tam
    else:
        relleno, trazo = (255, 255, 255, 255), None                  # blanco con sombra suave
    restantes = len(re.sub(r"[ \n]", "", limpio)) if letras is None else max(0, int(letras))
    y = oy + pad
    sombras = Image.new("RGBA", (w, h), (0, 0, 0, 0)) if estilo != "globo" else None
    for linea in lineas:
        x = ox + pad + (ancho_txt - fuente.getlength(linea)) / 2     # centrado
        visibles = ""
        cuenta = 0
        for c in linea:
            if c != " ":
                if cuenta >= restantes:
                    break
                cuenta += 1
            visibles += c
        restantes = max(0, restantes - cuenta) if letras is not None else restantes
        if visibles:
            if sombras is not None:
                ImageDraw.Draw(sombras).text((x + sombra * 0.4, y + sombra * 0.8), visibles, font=fuente, fill=(0, 0, 0, 150),
                                             stroke_width=borde, stroke_fill=(0, 0, 0, 150))
            if trazo:
                d.text((x, y), visibles, font=fuente, fill=relleno, stroke_width=borde, stroke_fill=trazo)
            else:
                d.text((x, y), visibles, font=fuente, fill=relleno)
        y += paso
    if sombras is not None:
        sombras = sombras.filter(ImageFilter.GaussianBlur(max(1, sombra // 2)))
        sombras.alpha_composite(capa)
        capa = sombras
    return capa, w, h


# ------------------------------------------------------------------ stickers (mini SVG)
_NUM = re.compile(r"[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?")


def _parse_color(c):
    if not c or c == "none":
        return None
    c = c.strip()
    if c.startswith("#") and len(c) in (4, 7):
        if len(c) == 4:
            c = "#" + "".join(ch * 2 for ch in c[1:])
        return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    return None


def _arco(p0, rx, ry, rot, grande, barrido, p1, pasos=24):
    """Arco SVG (endpoint) -> lista de puntos."""
    x1, y1 = p0
    x2, y2 = p1
    if rx == 0 or ry == 0 or (x1 == x2 and y1 == y2):
        return [p1]
    rx, ry = abs(rx), abs(ry)
    phi = math.radians(rot)
    cp, sp = math.cos(phi), math.sin(phi)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = cp * dx + sp * dy, -sp * dx + cp * dy
    lam = (x1p ** 2) / (rx ** 2) + (y1p ** 2) / (ry ** 2)
    if lam > 1:
        s = math.sqrt(lam)
        rx, ry = rx * s, ry * s
    num = rx ** 2 * ry ** 2 - rx ** 2 * y1p ** 2 - ry ** 2 * x1p ** 2
    den = rx ** 2 * y1p ** 2 + ry ** 2 * x1p ** 2
    co = math.sqrt(max(0.0, num / den)) if den else 0.0
    if grande == barrido:
        co = -co
    cxp, cyp = co * rx * y1p / ry, -co * ry * x1p / rx
    cx = cp * cxp - sp * cyp + (x1 + x2) / 2
    cy = sp * cxp + cp * cyp + (y1 + y2) / 2

    def ang(ux, uy, vx, vy):
        a = math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
        return a
    t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not barrido and dt > 0:
        dt -= 2 * math.pi
    elif barrido and dt < 0:
        dt += 2 * math.pi
    pts = []
    for i in range(1, pasos + 1):
        t = t1 + dt * i / pasos
        x = cx + rx * math.cos(t) * cp - ry * math.sin(t) * sp
        y = cy + rx * math.cos(t) * sp + ry * math.sin(t) * cp
        pts.append((x, y))
    pts[-1] = p1
    return pts


def _bezier(pts, n=18):
    sal = []
    for i in range(1, n + 1):
        t = i / n
        u = 1 - t
        k = len(pts)
        if k == 4:
            x = u**3 * pts[0][0] + 3*u*u*t * pts[1][0] + 3*u*t*t * pts[2][0] + t**3 * pts[3][0]
            y = u**3 * pts[0][1] + 3*u*u*t * pts[1][1] + 3*u*t*t * pts[2][1] + t**3 * pts[3][1]
        else:
            x = u*u * pts[0][0] + 2*u*t * pts[1][0] + t*t * pts[2][0]
            y = u*u * pts[0][1] + 2*u*t * pts[1][1] + t*t * pts[2][1]
        sal.append((x, y))
    return sal


def subtrazos(d):
    """Texto de un atributo `d` -> lista de (puntos, cerrado)."""
    toks = re.findall(r"[MmLlHhVvCcSsQqTtAaZz]|" + _NUM.pattern, d)
    i, cmd = 0, None
    cur, ini = (0.0, 0.0), (0.0, 0.0)
    ult_c, ult_q = None, None
    res, pts, cerrado = [], [], False

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v

    def bandera():
        nonlocal i
        s = toks[i]
        # las banderas de arco pueden venir pegadas ("0 0 1 40 -6") o como 0/1 sueltos
        i += 1
        return int(float(s))

    def cerrar():
        nonlocal pts, cerrado
        if pts:
            res.append((pts, cerrado))
        pts, cerrado = [], False

    while i < len(toks):
        if re.match(r"[A-Za-z]", toks[i]):
            cmd = toks[i]
            i += 1
            if cmd in "Zz":
                cerrado = True
                cerrar()
                cur = ini
                continue
        c, rel = cmd.upper(), cmd.islower()
        ox, oy = cur if rel else (0.0, 0.0)
        if c == "M":
            cerrar()
            cur = (ox + num(), oy + num())
            ini = cur
            pts = [cur]
            cmd = "l" if rel else "L"
            continue
        if not pts:
            pts = [cur]
        if c == "L":
            cur = (ox + num(), oy + num())
            pts.append(cur)
        elif c == "H":
            cur = (ox + num() if rel else num(), cur[1])
            pts.append(cur)
        elif c == "V":
            cur = (cur[0], oy + num() if rel else num())
            pts.append(cur)
        elif c == "C":
            p1 = (ox + num(), oy + num())
            p2 = (ox + num(), oy + num())
            p3 = (ox + num(), oy + num())
            pts += _bezier([cur, p1, p2, p3])
            ult_c, cur = p2, p3
        elif c == "S":
            p1 = (2 * cur[0] - ult_c[0], 2 * cur[1] - ult_c[1]) if ult_c else cur
            p2 = (ox + num(), oy + num())
            p3 = (ox + num(), oy + num())
            pts += _bezier([cur, p1, p2, p3])
            ult_c, cur = p2, p3
        elif c == "Q":
            p1 = (ox + num(), oy + num())
            p2 = (ox + num(), oy + num())
            pts += _bezier([cur, p1, p2])
            ult_q, cur = p1, p2
        elif c == "T":
            p1 = (2 * cur[0] - ult_q[0], 2 * cur[1] - ult_q[1]) if ult_q else cur
            p2 = (ox + num(), oy + num())
            pts += _bezier([cur, p1, p2])
            ult_q, cur = p1, p2
        elif c == "A":
            rx, ry, rot = num(), num(), num()
            g, s = bandera(), bandera()
            fin = (ox + num(), oy + num())
            pts += _arco(cur, rx, ry, rot, g, s, fin)
            cur = fin
        else:
            break
        if c not in "CS":
            ult_c = None
        if c not in "QT":
            ult_q = None
    cerrar()
    return res


@functools.lru_cache(maxsize=1)
def _catalogo():
    with open(config.CFG.stickers, encoding="utf-8") as f:
        return json.load(f)


def sticker_ids():
    try:
        return set(_catalogo()["stickers"])
    except (OSError, ValueError, KeyError):
        return set()


@functools.lru_cache(maxsize=64)
def _sticker_base(id_, lado):
    """Sticker rasterizado a lado x lado (RGBA), con 3x de sobremuestreo."""
    cat = _catalogo()
    trazo = _parse_color(cat.get("trazo", "#24162F"))
    ancho_trazo = float(cat.get("ancho_trazo", 4))
    ss = 3
    N = lado * ss
    k = N / 100.0
    capa = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    raiz = ET.fromstring("<g xmlns='http://www.w3.org/2000/svg'>" + cat["stickers"][id_].replace("xmlns", "x") + "</g>")
    ns = "{http://www.w3.org/2000/svg}"
    for el in raiz:
        tag = el.tag.replace(ns, "")
        relleno = _parse_color(el.get("fill", "none")) if el.get("fill") != "none" else None
        col_trazo = _parse_color(el.get("stroke")) if el.get("stroke") else trazo
        ancho = float(el.get("stroke-width", ancho_trazo))
        if tag == "path":
            figuras = subtrazos(el.get("d", ""))
        elif tag == "circle":
            cx, cy, r = float(el.get("cx")), float(el.get("cy")), float(el.get("r"))
            figuras = [([(cx + r * math.cos(a * math.pi / 32), cy + r * math.sin(a * math.pi / 32)) for a in range(64)], True)]
        else:
            continue
        d = ImageDraw.Draw(capa)
        for pts, cerrado in figuras:
            px = [(x * k, y * k) for x, y in pts]
            if relleno and len(px) >= 3:
                d.polygon(px, fill=relleno)
            if col_trazo and ancho > 0 and len(px) >= 2:
                lin = px + [px[0]] if cerrado else px
                d.line(lin, fill=col_trazo, width=max(1, round(ancho * k)), joint="curve")
                r = ancho * k / 2
                for ex, ey in ([lin[0], lin[-1]] if not cerrado else []):
                    d.ellipse((ex - r, ey - r, ex + r, ey + r), fill=col_trazo)
    return capa.resize((lado, lado), Image.LANCZOS)


def sticker_png(id_, lado, giro=0):
    """Sticker de `lado` px de lado, girado `giro` grados (positivo = horario, como CSS). Devuelve Image RGBA."""
    img = _sticker_base(id_, max(16, min(1600, int(lado))))
    if giro:
        img = img.rotate(-float(giro), resample=Image.BICUBIC, expand=True)
    return img
