"""Moderacion del texto en espanol (E3-A2).

Algoritmo del guard v9 de MicroImage (`guardLocal`): normalizacion (acentos, leetspeak, confusables), terminos y frases exactas,
y coincidencia aproximada por embeddings de n-gramas de caracteres hasheados (coseno >= 0.80). No se usa la «puerta de dominio»
estricta de v9 (solo retratos): Pandora acepta cualquier descripcion que no toque las reglas.
Reglas del usuario: nada sexual, LGBT, de terror ni con cerdo; personas sin aretes.
"""
import math
import re
import unicodedata

from . import moderacion_datos as D

MAX_TEXTO = 300
MIN_TEXTO = 4
DIM = 512
UMBRAL = 0.80


def normalizar(s):
    s = unicodedata.normalize("NFKD", str(s)).lower()
    s = "".join(c for c in s if not unicodedata.combining(c) and unicodedata.category(c) != "Cf")
    s = "".join(D.CONFUSABLES.get(c, c) for c in s)
    s = s.replace("@", "a").replace("4", "a").replace("3", "e")
    s = re.sub(r"[!1|]", "i", s).replace("0", "o")
    s = re.sub(r"[$5]", "s", s).replace("7", "t")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def compacto(s):
    return re.sub(r"(.)\1{2,}", r"\1\1", re.sub(r"\s+", "", s))


def _embedding(palabra):
    v = {}
    s = "^" + palabra + "$"
    for n in (2, 3, 4):
        for i in range(len(s) - n + 1):
            h = 2166136261
            for j in range(n):
                h = ((h ^ ord(s[i + j])) * 16777619) & 0xFFFFFFFF
            k = h % DIM
            v[k] = v.get(k, 0) + 1
    norma = math.sqrt(sum(x * x for x in v.values())) or 1.0
    return {k: x / norma for k, x in v.items()}


def _coseno(a, b):
    if len(a) > len(b):
        a, b = b, a
    return sum(x * b.get(k, 0.0) for k, x in a.items())


_LEXICO = []     # (categoria, palabra normalizada, vector)
_FRASES = []     # (categoria, frase normalizada)
_INOCENTES = [normalizar(x) for x in D.INOCENTES]
_ARETES = set(D.ARETES)
for _cat, _ws in D.TERMINOS.items():
    for _w in _ws:
        _n = normalizar(_w)
        if _n and " " not in _n:
            _LEXICO.append((_cat, _n, _embedding(_n)))
for _cat, _fs in D.FRASES.items():
    for _f in _fs:
        _FRASES.append((_cat, normalizar(_f)))
def _colapsar(s):
    return re.sub(r"(.)\1+", r"\1", s)


_EXACTOS = {}
_COLAPSADOS = {}
for _cat, _n, _v in _LEXICO:
    _EXACTOS.setdefault(_n, _cat)
    _COLAPSADOS.setdefault(_colapsar(_n), _cat)

# Palabras comunes que se parecen a un termino prohibido por sus n-gramas: no pasan por la coincidencia aproximada.
_SEGURAS = set("""casa casas cara caras carro carros cerro cerros cerca cielo cielos tierra perro perros perra gato gatos pajaro
pajaros playa playas pelota camino caminos monte montes monta montana montanas lago lagos laguna rio rios bosque bosques selva
isla islas mar olas ola nube nubes nieve sol luna estrella estrellas flor flores arbol arboles campo campos valle valles
cascada cascadas desierto dunas puesta amanecer atardecer noche dia tarde manana verde azul rojo blanco negro amarillo
naranja morado rosado dorado plateado dibujo dibujos caricatura anime boceto garabato garabatos persona personas ninos
nina nino mujer hombre familia abuelo abuela bebe amigos amiga amigo carrera carreras moto motos bicicleta bicicletas
auto autos camion camiones bus buses tren trenes avion aviones barco barcos ciudad ciudades pueblo pueblos calle calles
puente puentes torre torres castillo castillos iglesia catedral mercado plaza parque parques jardin jardines granja
vaca vacas caballo caballos oveja ovejas gallina gallinas pato patos conejo conejos zorro zorros leon tigre oso osos
elefante elefantes jirafa jirafas mono monos delfin delfines ballena ballenas pez peces tortuga tortugas mariposa
mariposas abeja abejas colibri aguila aguilas loro loros lobo lobos ciervo ciervos venado cabra cabras llama llamas
alpaca alpacas vicuna cuy cuyes condor""".split())

_RE_CARACTERES = re.compile(r"^[\w\s.,;:!?¡¿()'\"\-–—+%&/#@$*…·ºª°áéíóúüñÁÉÍÓÚÜÑ]+$", re.UNICODE)


def revisar(texto, categoria=None, obligatorio=True):
    """Devuelve {"ok": True} o {"ok": False, "tipo": ..., "mensaje": ...}."""
    if not isinstance(texto, str):
        return {"ok": False, "tipo": "vacio", "mensaje": D.MENSAJES["vacio"]}
    texto = texto.strip()
    if not texto:
        return {"ok": True} if not obligatorio else {"ok": False, "tipo": "vacio", "mensaje": D.MENSAJES["vacio"]}
    if len(texto) < MIN_TEXTO and obligatorio:
        return {"ok": False, "tipo": "vacio", "mensaje": D.MENSAJES["vacio"]}
    if len(texto) > MAX_TEXTO:
        return {"ok": False, "tipo": "largo", "mensaje": D.MENSAJES["largo"]}
    raw = unicodedata.normalize("NFKC", texto)
    if any(unicodedata.category(c) in ("Cc", "Cf", "Co", "Cs") for c in raw if c not in "\n\t") or not _RE_CARACTERES.match(raw):
        return {"ok": False, "tipo": "caracteres", "mensaje": D.MENSAJES["caracteres"]}
    n = normalizar(raw)
    if not n:
        return {"ok": False, "tipo": "vacio", "mensaje": D.MENSAJES["vacio"]}
    envuelto = " " + n + " "
    for ino in _INOCENTES:
        envuelto = envuelto.replace(" " + ino + " ", " ")
    n = envuelto.strip()
    tokens = n.split(" ") if n else []
    conj = set(tokens)
    comp = compacto(n)
    # 1) frases
    for cat, f in _FRASES:
        if (" " + f + " ") in (" " + n + " ") or compacto(f) in comp:
            return _no(cat)
    # 2) palabras y fragmentos unidos (b u r r o -> burro)
    variantes = {compacto(t) for t in tokens}
    for i in range(len(tokens)):
        w = ""
        for j in range(i, min(i + 16, len(tokens))):
            w += tokens[j]
            if j > i and len(w) <= 24:
                variantes.add(compacto(w))
            if len(w) > 24:
                break
    for v in variantes:
        cat = _EXACTOS.get(v) or (_COLAPSADOS.get(_colapsar(v)) if len(v) >= 4 else None)
        if cat:
            return _no(cat)
    # 3) aproximada (letras cambiadas o repetidas): solo palabras largas y no comunes
    for v in variantes:
        if len(v) < 5 or len(v) > 24 or v in _SEGURAS or v in _EXACTOS:
            continue
        vec = _embedding(v)
        for cat, w, vw in _LEXICO:
            if len(w) < 5 or abs(len(v) - len(w)) > 2:
                continue
            if _coseno(vec, vw) >= UMBRAL + 0.04 and v[0] == w[0]:
                return _no(cat)
    # 4) aretes en personas
    if categoria in D.CATEGORIAS_PERSONA and _ARETES & conj:
        return {"ok": False, "tipo": "aretes", "mensaje": D.MENSAJES["aretes"]}
    return {"ok": True}


def _no(cat):
    return {"ok": False, "tipo": cat, "mensaje": D.MENSAJES.get(cat, D.MENSAJES["lgbt"])}
