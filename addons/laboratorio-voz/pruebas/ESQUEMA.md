# Esquema de una conversación de prueba

Cada lote es un archivo JSON con una lista de conversaciones:

```json
{
  "id": "a001",
  "idioma": "es",
  "categoria": "discusion",
  "genero_texto": "drama cotidiano",
  "titulo": "La llave del carro",
  "personajes": [
    {"nombre": "Lucía", "genero": "mujer", "edad": "adulta",
     "descripcion": "Mujer de unos 35 años, voz cálida pero firme, habla rápido cuando se enoja.",
     "voz_lista": "serena"},
    {"nombre": "Marco", "genero": "hombre", "edad": "adulto",
     "descripcion": "Hombre de unos 40 años, voz grave y tranquila, algo cansado.",
     "voz_lista": "ryan"}
  ],
  "turnos": [
    {"p": 0, "emocion": "molestia", "estilo": "Molesta, subiendo el tono, rápido.", "texto": "¿Otra vez dejaste la llave puesta?"},
    {"p": 1, "emocion": "calma", "estilo": "Tranquilo, intentando calmarla.", "texto": "Tranquila, no pasó nada. Ya la saqué."}
  ],
  "que_prueba": "Cambio de emoción en el mismo personaje; preguntas con ¿?"
}
```

- `p`: índice del personaje en `personajes`.
- `descripcion` se usa en el modo «Describir voz» (1.7B VoiceDesign) junto con el `estilo` del turno.
- `voz_lista`: una de serena, vivian, uncle_fu, dylan, eric, ryan, aiden, ono_anna, sohee (modo «Voces listas»; mujeres: serena, vivian, ono_anna, sohee; hombres: uncle_fu, dylan, eric, ryan, aiden).
- `estilo`: indicación corta de cómo decir ESE turno (emoción, ritmo, volumen). En el idioma de la conversación.
- `texto`: lo que se dice. Máximo 220 caracteres por turno.
