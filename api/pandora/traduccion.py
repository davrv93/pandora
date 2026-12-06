"""Traduccion espanol -> ingles con Apertium (`apertium spa-eng`), como Paisajes. Sin Apertium: deja el texto y lo marca."""
import re
import shutil
import subprocess

# Apertium traduce «cielo» como «heaven» y «al fondo» como «at the end»: estas frases ya van en ingles. (Mismo glosario que Paisajes.)
GLOSARIO = {"al fondo": "in the background", "de fondo": "in the background", "cielo": "sky", "cielos": "skies",
            "al atardecer": "at sunset", "atardecer": "sunset", "al amanecer": "at sunrise", "amanecer": "sunrise",
            "al anochecer": "at dusk", "anochecer": "dusk", "puesta de sol": "sunset", "nubes de tormenta": "storm clouds",
            "vistas desde el aire": "aerial view", "vista desde el aire": "aerial view", "visto desde el aire": "aerial view",
            "vistos desde el aire": "aerial view", "desde el aire": "aerial view", "aurora boreal": "aurora borealis",
            "arroyo": "stream", "poza": "pool", "cumbres": "peaks", "cumbre": "peak", "al pie de": "at the foot of",
            "neblina": "mist", "piedras": "rocks",
            # Pandora: palabras de las otras categorias que Apertium suele fallar
            "dibujos animados": "cartoon", "personaje animado": "cartoon character", "boceto": "pencil sketch",
            "garabato": "doodle", "garabatos": "doodles"}

_PERSONAS = set("persona personas gente mujer mujeres hombre hombres nina nino ninos ninas chica chico chicas chicos joven "
                "senora senor abuela abuelo bebe familia retrato rostro cara personaje personajes anime".split())


def hay_apertium():
    return shutil.which("apertium") is not None


def traducir(es):
    """Devuelve el texto en ingles, o None si no hay traductor (o fallo)."""
    if not hay_apertium():
        return None
    for k, v in sorted(GLOSARIO.items(), key=lambda kv: -len(kv[0])):
        es = re.sub(r"(?<!\w)%s(?!\w)" % re.escape(k), v, es, flags=re.I)
    try:
        r = subprocess.run(["apertium", "spa-eng"], input=es, capture_output=True, text=True, timeout=30)
    except (subprocess.TimeoutExpired, OSError):
        return None
    en = re.sub(r"[*#@]", "", r.stdout).strip()
    return en or None


def prompt_ingles(texto, categoria):
    """(prompt_en, traducido). Para personas agrega «no earrings» (regla de contenido de Pandora)."""
    en = traducir(texto)
    traducido = en is not None
    if en is None:
        en = texto
    plano = re.sub(r"[^a-z ]", "", _sin_tildes(texto.lower()))
    if categoria in ("personas", "personajes", "anime") or _PERSONAS & set(plano.split()):
        if "earring" not in en.lower():
            en = en.rstrip(" .,") + ", no earrings"
    return en, traducido


def _sin_tildes(s):
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
