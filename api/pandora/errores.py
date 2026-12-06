"""Errores de la API: siempre JSON {"error": codigo, "mensaje": texto en espanol} (ver docs/CONTRATO_API.md)."""

CODIGOS = {"sin_sesion": 401, "cupo": 429, "moderacion": 422, "no_disponible": 501, "invalido": 400,
           "no_existe": 404, "ocupado": 503, "falla": 500, "demasiado_grande": 413,
           "bloqueada": 403}


class ErrorApi(Exception):
    def __init__(self, codigo, mensaje, http=None, extra=None):
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
        self.http = http or CODIGOS.get(codigo, 400)
        self.extra = extra or {}

    def cuerpo(self):
        d = {"error": self.codigo, "mensaje": self.mensaje}
        d.update(self.extra)
        return d


class NoDisponible(ErrorApi):
    def __init__(self, mensaje="Esta opción todavía no está disponible. Pronto."):
        super().__init__("no_disponible", mensaje)


class ErrorMotor(Exception):
    """Fallo de un motor durante un trabajo. `codigo` es el que se le muestra a la persona."""

    def __init__(self, mensaje, codigo="falla", reembolsa=True):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo
        self.reembolsa = reembolsa
