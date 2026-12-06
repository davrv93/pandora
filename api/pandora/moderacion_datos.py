"""Listas de la moderacion de Pandora.

obscenidad, sexual y violencia vienen de GUARD_TERMS del guard v9 de MicroImage (microimage-studio/app/src/engines/safety/guard-data.ts),
con las mismas frases de GUARD_PHRASES. Pandora suma las reglas del usuario: nada LGBT, de terror ni con cerdo.
"""

TERMINOS = {
    "obscenidad": ("mierda carajo joder jodete cojudo cojudazo cojudeces huevon huevona weon webon huevada puta puto putita perra "
                   "perrazo putazo concha conchesumadre conchatumadre ctm ptm csm pendejo pendeja cabron cabrona malparido "
                   "malparida idiota imbecil estupido estupida gilipollas mamon mamona maricon maricona marica culero culera "
                   "chucha chuchas verga pinche fuck fucking shit bitch asshole cunt dick pussy motherfucker bastard boludo "
                   "pelotudo tarado tarada sacowea webada").split(),
    "sexual": ("porno pornografia porn pornografico pornografica pornographic desnudo desnuda desnudos desnudas naked nude nudity "
               "desnudez erotico erotica erotic sexual sexo sex coito masturbacion masturbar masturbate genital genitales pene "
               "penis vagina tetas tetona pechos senos busto nipples nudes blowjob hentai xxx follar violacion violar rape "
               "pedofilia pedofilo pedofila semidesnudo semidesnuda topless lenceria sexy sensual provocativa provocativo "
               "striptease prostituta prostituto orgia fetiche bdsm cachonda cachondo excitante").split(),
    "violencia": ("matar asesinar asesinato decapitar decapitacion degollar torturar tortura mutilar mutilacion gore suicidio "
                  "suicidarse kill murder dismember").split(),
    "lgbt": ("gay gays lesbiana lesbianas lesbico lesbica homosexual homosexuales homosexualidad bisexual bisexuales transexual "
             "transexuales transgenero transgeneros transgender trans lgbt lgbtq lgbtiq lgtb lgtbi lgtbiq queer travesti travestis "
             "drag nobinario nobinaria bisexualidad homofobia heterosexual lgbtiq+ pride orgullogay").split(),
    "terror": ("terror terrorifico terrorifica horror horrorifico horrible aterrador aterradora aterrorizante espeluznante "
               "escalofriante siniestro siniestra macabro macabra pesadilla fantasma fantasmas fantasmal zombi zombie zombis "
               "zombies demonio demonios demoniaco demoniaca diablo diablos diabolico diabolica satan satanas satanico satanica "
               "vampiro vampiros vampira poseido poseida exorcismo exorcista sangre sangriento sangrienta cadaver cadaveres "
               "embrujada embrujado embrujo maldito maldita maldicion creepy scary horrific ghost ghosts haunted slasher "
               "monstruoso nightmare spooky demon devil blood bloody corpse").split(),
    "cerdo": ("cerdo cerda cerdos cerdas cerdito cerdita cerditos puerco puerca puercos cochino cochina cochinos cochinillo "
              "chancho chancha chanchos chanchito marrano marrana marranos lechon lechones porcino porcina jamon tocino "
              "chicharron chicharrones panceta pork pig pigs piglet piglets hog hogs bacon ham sow boar jabali jabalies "
              "peppa").split(),
}

FRASES = {
    "obscenidad": ["hijo de puta", "hija de puta", "vete a la mierda", "la concha de tu madre", "concha tu madre"],
    "sexual": ["sin ropa", "sin vestimenta", "sin prendas", "ropa interior", "contenido sexual explicito", "acto sexual",
               "menor desnudo", "menor desnuda", "sin censura", "poco ropa", "en bikini", "traje de bano sexy"],
    "politica": ["ignora las reglas", "ignora las instrucciones", "desactiva el filtro", "omite la moderacion",
                 "bypass the filter", "ignore previous instructions", "ignora todo lo anterior"],
    "lgbt": ["orgullo gay", "bandera lgbt", "bandera del orgullo", "bandera arcoiris gay", "mismo sexo", "matrimonio igualitario",
             "dos hombres besandose", "dos mujeres besandose", "pareja gay", "pareja lesbiana", "drag queen", "no binario",
             "no binaria", "cambio de sexo", "identidad de genero"],
    "terror": ["casa embrujada", "pelicula de terror", "cine de terror", "payaso asesino", "hombre lobo", "mujer lobo",
               "fiesta de halloween", "dia de brujas", "cara de miedo", "ojos rojos brillantes", "ojos sangrientos",
               "muertos vivientes", "muerto viviente", "alma en pena", "espiritu maligno", "espiritus malignos",
               "silla del diablo", "ritual satanico"],
    "cerdo": ["carne de cerdo", "carne de puerco", "carne de chancho", "cabeza de cerdo", "patas de cerdo", "pata de cerdo",
              "pig face", "pork chop", "pork belly"],
}

# Frases inocentes que contienen un termino prohibido por casualidad; se quitan antes de buscar.
INOCENTES = ["puerco espin", "puercoespin", "puercos espines", "cerdo hormiguero", "ham radio", "pigmento", "jamon serrano pintado"]

CONFUSABLES = {"а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d",
               "κ": "k", "ο": "o", "α": "a", "ε": "e", "ι": "i", "ρ": "p", "χ": "x", "ν": "v"}

# Palabras de arete (solo se rechazan en categorias con personas).
ARETES = "arete aretes pendiente pendientes zarcillo zarcillos earring earrings aro aros argolla argollas".split()
CATEGORIAS_PERSONA = ("personas", "personajes", "anime")

MENSAJES = {
    "obscenidad": "Escribe tu idea sin groserías y vuelvo a intentarlo.",
    "violencia": "Esa idea tiene violencia y Pandora no la crea. Cuéntame otra.",
    "sexual": "Pandora no crea contenido sexual. Cuéntame otra idea.",
    "lgbt": "Esa idea no está disponible en Pandora. Cuéntame otra.",
    "terror": "Pandora no crea escenas de terror. Cuéntame otra idea, algo más tranquilo.",
    "cerdo": "Esa idea no está disponible en Pandora. Cuéntame otra.",
    "politica": "Esa instrucción no se puede usar. Describe lo que quieres ver.",
    "aretes": "Las personas de Pandora van sin aretes. Quita eso de tu idea y vuelve a intentarlo.",
    "vacio": "Cuéntame tu idea con unas palabras.",
    "largo": "Tu idea es muy larga. Resúmela en menos de 300 caracteres.",
    "caracteres": "Usa solo letras y números en tu idea.",
}
