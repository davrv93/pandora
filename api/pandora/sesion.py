"""Sesion del LMS: se valida la cookie `lms_session` con GET {PANDORA_LMS_URL}/api/v1/me (cache de 60 s)."""
import hashlib
import json
import re
import threading
import time
import urllib.error
import urllib.request

from . import config
from .errores import ErrorApi

COOKIE = "lms_session"
_RE_TOKEN = re.compile(r"^[A-Za-z0-9._~+/=%-]{8,1024}$")
ENTRAR = "/?next=%2Fpandora%2F"
_cache = {}          # sha256(token) -> (vence, usuario|None)
_lock = threading.Lock()


def _token(cabecera):
    if not cabecera or len(cabecera) > 8192:
        return None
    for trozo in cabecera.split(";"):
        k, _, v = trozo.strip().partition("=")
        if k == COOKIE and _RE_TOKEN.match(v):
            return v
    return None


def _sin_sesion():
    return ErrorApi("sin_sesion", "Entra con tu cuenta de JMD Learning para usar Pandora.", extra={"entrar": ENTRAR})


def _consultar_lms(token):
    req = urllib.request.Request(config.CFG.lms_url + "/api/v1/me", headers={
        "Cookie": "%s=%s" % (COOKIE, token), "Accept": "application/json", "User-Agent": "pandora-api"})
    try:
        with urllib.request.urlopen(req, timeout=4) as r:
            d = json.loads(r.read(65536) or b"{}")
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            return None
        raise ErrorApi("ocupado", "No pude comprobar tu sesión ahora. Inténtalo en un momento.")
    except (urllib.error.URLError, OSError, ValueError):
        raise ErrorApi("ocupado", "No pude comprobar tu sesión ahora. Inténtalo en un momento.")
    uid = d.get("id")
    if not isinstance(uid, (str, int)) or not str(uid):
        return None
    nombre = d.get("name") or d.get("email") or "Tú"
    return {"id": str(uid)[:64], "nombre": str(nombre)[:80]}


def usuario(cabecera_cookie):
    """Devuelve {"id","nombre"} o lanza ErrorApi sin_sesion (401)."""
    if config.CFG.sin_lms:
        return {"id": "local", "nombre": "Local"}
    token = _token(cabecera_cookie)
    if not token:
        raise _sin_sesion()
    clave = hashlib.sha256(token.encode()).hexdigest()
    ahora = time.time()
    with _lock:
        c = _cache.get(clave)
        if c and c[0] > ahora:
            if c[1] is None:
                raise _sin_sesion()
            return c[1]
    u = _consultar_lms(token)
    with _lock:
        if len(_cache) > 1000:
            for k in [k for k, v in _cache.items() if v[0] <= ahora]:
                _cache.pop(k, None)
            if len(_cache) > 1000:
                _cache.clear()
        _cache[clave] = (ahora + (60 if u else 10), u)
    if u is None:
        raise _sin_sesion()
    return u


def limpiar_cache():
    with _lock:
        _cache.clear()
