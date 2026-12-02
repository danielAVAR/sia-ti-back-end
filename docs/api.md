# Referencia de la API

Base: `http://localhost:3000/api` (alias: `/api/v1`). Swagger UI interactivo en `/api-docs`.

Todas las peticiones con cuerpo usan `Content-Type: application/json`, con un tope de **100 kB**.

## Índice

- [Convenciones](#convenciones)
- [Sistema](#sistema)
- [Incidentes](#incidentes-rf01)
- [Análisis de datos](#análisis-de-datos-rf06-rf07)
- [Historial de consultas IA](#historial-de-consultas-ia-rf08)
- [Asistencia IA y búsqueda semántica](#asistencia-ia-y-búsqueda-semántica-rf04-rf05)
- [Indexación de artículos](#indexación-de-artículos)
- [Errores](#errores)

## Convenciones

**Respuesta correcta.** Un recurso o una lista van siempre dentro de `data`:

```json
{ "data": { "id": 1, "titulo": "..." } }
```

Las listas paginadas añaden `pagination`, y algunos endpoints añaden un campo propio (`total`, `granularidad`, `message`).

**Respuesta con error.** Siempre la misma forma:

```json
{
  "error": "ValidationError",
  "code": "VALIDATION_ERROR",
  "message": "Los datos enviados no son validos",
  "details": [
    { "campo": "prioridad", "ubicacion": "body", "mensaje": "prioridad debe ser uno de: BAJA, MEDIA, ALTA, CRITICA" }
  ]
}
```

`details` solo aparece en los errores de validación: un objeto por campo rechazado, con el primer error de cada uno.

**Valores de dominio.** Definidos en `src/utils/constantes.js` y reflejados en los `ENUM` de MySQL:

| Concepto | Valores |
|---|---|
| Prioridad | `BAJA` · `MEDIA` · `ALTA` · `CRITICA` |
| Estado de incidente | `ABIERTO` · `EN_PROGRESO` · `RESUELTO` · `CERRADO` |
| Estado de consulta IA | `PENDIENTE` · `RESPONDIDA` · `SIN_RESULTADOS` · `ERROR` |
| Estado de artículo | `BORRADOR` · `PUBLICADO` · `ARCHIVADO` |

Las prioridades y los estados se **normalizan a mayúsculas** antes de validarse: `?prioridad=alta` es válido.

**Fechas.** Los filtros usan `YYYY-MM-DD`. `fecha_hasta` es **inclusiva** (internamente se traduce a `< fecha_hasta + 1 día`). Las respuestas devuelven `DATETIME` como texto `YYYY-MM-DD HH:MM:SS`, sin desplazamiento de zona horaria.

**Paginación.** `page` empieza en 1 (por defecto 1), `limit` va de 1 a 100 (por defecto 20).

## Sistema

### `GET /version`

Versión de `package.json`. No toca la base de datos, así que sirve como health check del proceso.

```json
{ "version": "1.0.0" }
```

## Incidentes (RF01)

### `POST /incidents`

Crea un incidente. Responde `201` con la cabecera `Location: /api/incidents/{id}`.

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `titulo` | string | sí | No vacío tras `trim`, máximo 200 caracteres |
| `descripcion` | string | sí | No vacía tras `trim`, máximo 20000 caracteres |
| `categoria_id` | entero | sí | ≥ 1 y **debe existir** en `categoria` |
| `usuario_id` | entero | sí | ≥ 1 y **debe existir** en `usuario` |
| `prioridad` | enum | no | Por defecto `MEDIA` |

El estado inicial siempre es `ABIERTO`: no se puede fijar al crear.

```bash
curl -X POST http://localhost:3000/api/incidents \
  -H 'Content-Type: application/json' \
  -d '{"titulo":"No hay internet en el piso 3","descripcion":"Desde las 9:00 ningun equipo del piso 3 navega.","categoria_id":1,"usuario_id":4,"prioridad":"ALTA"}'
```

```json
{
  "data": {
    "id": 161,
    "titulo": "No hay internet en el piso 3",
    "descripcion": "Desde las 9:00 ningun equipo del piso 3 navega.",
    "prioridad": "ALTA",
    "estado": "ABIERTO",
    "fecha_creacion": "2026-12-01 10:15:00",
    "fecha_actualizacion": "2026-12-01 10:15:00",
    "fecha_resolucion": null,
    "categoria": { "id": 1, "nombre": "Conectividad" },
    "usuario": { "id": 4, "nombre": "Ana Ramirez", "area": "Contabilidad" },
    "total_consultas_ia": 0
  }
}
```

| Error | Cuándo |
|---|---|
| `400 VALIDATION_ERROR` | Falta un campo o no cumple las reglas |
| `400 INVALID_REFERENCE` | La categoría o el usuario no existen |

### `GET /incidents`

Lista paginada con filtros. Todos los parámetros son opcionales y se combinan con `AND`.

| Parámetro | Tipo | Reglas |
|---|---|---|
| `categoria_id` | entero | ≥ 1 |
| `usuario_id` | entero | ≥ 1 |
| `prioridad` | enum | |
| `estado` | enum | |
| `fecha_desde` | fecha | `YYYY-MM-DD` |
| `fecha_hasta` | fecha | `YYYY-MM-DD`, no anterior a `fecha_desde` |
| `q` | string | 1–100 caracteres. Busca en `titulo` y `descripcion` |
| `orden` | enum | `recientes` (por defecto) · `antiguos` · `prioridad` |
| `page` | entero | ≥ 1, por defecto 1 |
| `limit` | entero | 1–100, por defecto 20 |

`orden=prioridad` ordena `CRITICA → ALTA → MEDIA → BAJA` y, dentro de cada una, por fecha descendente.

```bash
curl 'http://localhost:3000/api/incidents?estado=ABIERTO&prioridad=CRITICA&orden=prioridad&limit=5'
```

```json
{
  "data": [ { "id": 142, "titulo": "...", "categoria": {}, "usuario": {} } ],
  "pagination": { "page": 1, "limit": 5, "total": 23, "totalPages": 5 }
}
```

A diferencia del detalle, los elementos de la lista **no** incluyen `total_consultas_ia`.

### `GET /incidents/:id`

Detalle de un incidente, con `total_consultas_ia` (cuántas consultas IA se le han hecho).

| Error | Cuándo |
|---|---|
| `400 VALIDATION_ERROR` | `id` no es un entero positivo |
| `404 NOT_FOUND` | El incidente no existe |

### `PATCH /incidents/:id/estado`

Cambia el estado respetando la máquina de estados. Alias: `PATCH /incidents/:id` con el mismo cuerpo.

```json
{ "estado": "RESUELTO" }
```

Transiciones permitidas (`TRANSICIONES_ESTADO` en `constantes.js`):

| Desde | Hacia |
|---|---|
| `ABIERTO` | `EN_PROGRESO`, `RESUELTO`, `CERRADO` |
| `EN_PROGRESO` | `ABIERTO`, `RESUELTO`, `CERRADO` |
| `RESUELTO` | `CERRADO`, `ABIERTO`, `EN_PROGRESO` (reapertura) |
| `CERRADO` | — (estado final) |

Repetir el estado actual también se rechaza.

`fecha_resolucion` se ajusta sola:

| Nuevo estado | Efecto |
|---|---|
| `RESUELTO` | Se fija a la hora actual |
| `CERRADO` | Conserva la que haya; si se cierra sin resolver, usa la hora actual |
| `ABIERTO` / `EN_PROGRESO` | Se limpia a `NULL` |

El cambio ocurre dentro de una transacción con la fila bloqueada, así que dos peticiones simultáneas no pueden aplicar transiciones contradictorias.

| Error | Cuándo |
|---|---|
| `404 NOT_FOUND` | El incidente no existe |
| `409 INVALID_TRANSITION` | Transición no permitida. `details` trae `{ actual, solicitado }` |

## Análisis de datos (RF06, RF07)

Ocho endpoints `GET` que comparten los mismos cuatro filtros opcionales:

| Parámetro | Tipo |
|---|---|
| `fecha_desde` | `YYYY-MM-DD` |
| `fecha_hasta` | `YYYY-MM-DD`, no anterior a `fecha_desde` |
| `categoria_id` | entero ≥ 1 |
| `prioridad` | enum |

Los filtros de fecha se aplican sobre `fecha_creacion`. Todo se calcula en MySQL; el SQL documentado está en `sql/analytics/queries.sql`.

| Endpoint | Devuelve |
|---|---|
| `GET /analytics/summary` | Los siete indicadores en una sola petición (para el dashboard) |
| `GET /analytics/total` | Total del periodo + primer y último incidente |
| `GET /analytics/by-category` | Total y porcentaje por categoría, incluyendo las que están en 0 |
| `GET /analytics/trend` | Serie temporal diaria o semanal |
| `GET /analytics/resolution-rate` | Resueltos, pendientes y tasa |
| `GET /analytics/avg-resolution-time` | Promedio de horas, global y por categoría |
| `GET /analytics/top-category` | La categoría más recurrente |
| `GET /analytics/by-priority` | Total y porcentaje por prioridad |

«Resuelto» significa `estado IN ('RESUELTO','CERRADO')`.

### `GET /analytics/trend`

Acepta además `granularidad`: `semana` (por defecto) o `dia`.

```json
{
  "data": [
    { "periodo": "2026-09-14", "semana_iso": 202638, "total": 19, "resueltos": 17 },
    { "periodo": "2026-09-21", "semana_iso": 202639, "total": 7, "resueltos": 7 }
  ],
  "granularidad": "semana"
}
```

`periodo` es el **lunes** de la semana ISO. Los periodos sin incidentes se devuelven con `total: 0` para que el eje del gráfico no tenga huecos; eso requiere que mandes `fecha_desde` y `fecha_hasta`, porque sin rango no hay nada que rellenar. Con `granularidad=dia` el campo `semana_iso` no aparece.

### `GET /analytics/avg-resolution-time`

Solo cuenta incidentes resueltos con `fecha_resolucion`. Si no hay ninguno, `global.promedio_horas` es `null` (no `0`).

```json
{
  "data": {
    "global": { "resueltos": 118, "promedio_horas": 27.4 },
    "por_categoria": [
      { "categoria_id": 3, "categoria": "Hardware", "resueltos": 21, "promedio_horas": 61.2, "minimo_horas": 3.1, "maximo_horas": 154.8 }
    ]
  }
}
```

### `GET /analytics/by-priority`

Siempre devuelve las cuatro prioridades, de mayor a menor urgencia, con `0` en las que no tengan incidentes.

### `GET /analytics/top-category`

Devuelve `data: null` si no hay incidentes en el periodo. Los empates se resuelven alfabéticamente.

## Historial de consultas IA (RF08)

### `GET /incidents/:id/assists`

Consultas IA de un incidente, más recientes primero. Acepta `?estado=` para filtrar por estado de consulta.

```json
{
  "data": [
    {
      "id": 12,
      "incidente_id": 161,
      "pregunta": "como reinicio el switch del piso 3",
      "estado": "RESPONDIDA",
      "mensaje_error": null,
      "fecha": "2026-12-01 10:20:00",
      "fecha_actualizacion": "2026-12-01 10:20:04",
      "respuesta": {
        "id": 9,
        "texto": "{\"answer\":\"...\",\"steps\":[\"...\"]}",
        "fecha": "2026-12-01 10:20:04",
        "fuentes": [ { "articulo_id": 5, "titulo": "Reinicio de switches de acceso", "similitud": 0.89 } ],
        "calificacion": null
      }
    }
  ],
  "incidente_id": 161,
  "total": 1
}
```

`respuesta` es `null` mientras la consulta esté `PENDIENTE`, y también cuando terminó en `SIN_RESULTADOS` o `ERROR`. En `ERROR`, el motivo está en `mensaje_error`. El campo `texto` guarda el JSON de n8n (`answer` + `steps`) tal cual.

| Error | Cuándo |
|---|---|
| `404 NOT_FOUND` | El incidente no existe |

### `GET /assists/:id`

Una consulta concreta, con la misma forma que los elementos de la lista.

## Asistencia IA y búsqueda semántica (RF04, RF05)

Los dos endpoints comparten el mismo cuerpo:

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `query` | string | sí | No vacía tras `trim`, máximo 2000 caracteres |
| `topK` | entero | no | 3–5. Por defecto, `TOP_K` del entorno |
| `threshold` | número | no | 0–1. Por defecto, `SIMILARITY_THRESHOLD` del entorno |

Si omites `topK` o `threshold` se aplican los valores de `ai.config.js`: por eso son opcionales y no tienen default en el DTO.

### `POST /search/semantic`

Busca artículos parecidos a la consulta, sin generar respuesta ni guardar nada en el historial.

```json
{ "status": "ok", "results": [ { "articleId": 5, "title": "...", "similarity": 0.89 } ] }
```

Cuando no hay nada por encima del umbral: `{ "status": "no_results", "results": [] }`.

Las fuentes que devuelve n8n se **verifican contra MySQL** antes de responder: un artículo que ya no existe, o que no está activo y verificado, se descarta. Si no sobrevive ninguna, el resultado es `no_results`.

### `POST /incidents/:id/assist`

Asistencia RAG sobre un incidente. Alias: `POST /incidents/:id/assists`.

A diferencia de la búsqueda, **deja rastro en el historial**: registra la consulta como `PENDIENTE`, llama a n8n y la cierra como `RESPONDIDA`, `SIN_RESULTADOS` o `ERROR`. El `id` de la consulta viene en la respuesta, así que puedes consultarla luego en `GET /assists/:id`.

```bash
curl -X POST http://localhost:3000/api/incidents/161/assist \
  -H 'Content-Type: application/json' \
  -d '{"query":"como reinicio el switch del piso 3","topK":5}'
```

| Error | Cuándo |
|---|---|
| `400 VALIDATION_ERROR` | `id` o cuerpo inválidos |
| `404 NOT_FOUND` | El incidente no existe |
| `502` / `503` / `504` | Fallo de n8n, Qdrant o Gemini (ver [integracion-n8n.md](integracion-n8n.md)) |

## Indexación de artículos

Empujan artículos de la base de conocimiento a n8n para que calcule sus embeddings.

### `POST /knowledge/:id/index`

Indexa un artículo. El cuerpo es opcional: son sobreescrituras que se aplican sobre los datos del artículo antes de mandarlo al webhook, útiles para reindexar sin tocar la base. Lo que no mandes se toma de la fila de MySQL.

| Campo | Tipo | Reglas |
|---|---|---|
| `title` | string | máximo 200 |
| `category` | string | máximo 100 |
| `problem` · `symptoms` · `cause` · `solution` | string | máximo 20000 |
| `status` | enum | `active` · `inactive` (se normaliza a minúsculas) |
| `verified` | booleano | |

`status` aquí es el del **contrato del webhook**, no el `ENUM` de la tabla. La traducción por defecto es: `estado = 'PUBLICADO'` → `active` y `verified: true`; cualquier otro estado → `inactive`.

Caso especial: si el artículo **ya no existe** en MySQL y mandas `{"status":"inactive"}`, se envía igualmente la orden de retirarlo del índice vectorial. Sin esa sobreescritura, responde `404 ARTICLE_NOT_FOUND`.

### `POST /knowledge/reindex`

Reindexa todos los artículos. No recibe entrada. Es una operación larga y secuencial: recorre la tabla entera artículo por artículo.

```json
{
  "data": { "total": 40, "indexed": 38, "unchanged": 1, "removed": 0, "failed": 1, "detalles": [] },
  "message": "Reindexacion completada: 38 indexados, 1 sin cambios, 0 retirados, 1 errores."
}
```

Un artículo que falle **no aborta** el resto: se cuenta en `failed` y queda registrado en `detalles`.

## Errores

### Validación y negocio

| Código HTTP | `code` | Significado |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Un campo no cumple su DTO. Trae `details` |
| 400 | `BAD_REQUEST` | Petición inválida por una regla de negocio |
| 400 | `INVALID_REFERENCE` | Se referencia una categoría, usuario o incidente que no existe |
| 400 | `INVALID_JSON` | El cuerpo no es JSON válido |
| 404 | `NOT_FOUND` | El recurso no existe |
| 409 | `CONFLICT` | Choca con el estado actual del recurso |
| 409 | `INVALID_TRANSITION` | Transición de estado no permitida |
| 409 | `CONSULTA_FINALIZADA` | Se intentó cerrar una consulta IA que ya tenía un estado final |
| 413 | `PAYLOAD_TOO_LARGE` | El cuerpo pasa de 100 kB |
| 429 | `RATE_LIMIT` | Se agotó el cupo de peticiones de la IP |
| 500 | `INTERNAL_ERROR` | Error inesperado. En desarrollo añade `debug` |

### Base de datos

Traducidos desde los códigos de `mysql2`, para que un dato malo no se reporte como fallo del servidor:

| Código HTTP | `code` | Error de MySQL |
|---|---|---|
| 400 | `INVALID_REFERENCE` | `ER_NO_REFERENCED_ROW_2` |
| 400 | `CONSTRAINT_VIOLATION` | `ER_CHECK_CONSTRAINT_VIOLATED` |
| 400 | `DATA_TOO_LONG` | `ER_DATA_TOO_LONG` |
| 400 | `INVALID_VALUE` | `ER_TRUNCATED_WRONG_VALUE_FOR_FIELD`, `WARN_DATA_TRUNCATED` |
| 409 | `DUPLICATE` | `ER_DUP_ENTRY` |
| 409 | `IN_USE` | `ER_ROW_IS_REFERENCED_2` |
| 503 | `DB_UNAVAILABLE` | `ECONNREFUSED`, `ER_ACCESS_DENIED_ERROR`, `ETIMEDOUT`, … |

### IA y n8n

| Código HTTP | `code` | Significado |
|---|---|---|
| 400 | `INVALID_REQUEST` | n8n rechazó la solicitud, o no se cumplió una precondición antes de llamarlo |
| 404 | `ARTICLE_NOT_FOUND` | El artículo a indexar no existe |
| 502 | `EMBEDDING_FAILED` | Falló el embedding en Gemini |
| 502 | `GENERATION_FAILED` | Falló la generación de la respuesta en Gemini |
| 502 | `INVALID_N8N_RESPONSE` | n8n respondió algo que no cumple el contrato |
| 503 | `VECTOR_DB_UNAVAILABLE` | Qdrant no está disponible |
| 502 | `N8N_UNAVAILABLE` | No se pudo conectar con n8n (apagado, URL mal, red caída) |
| 504 | `N8N_TIMEOUT` | n8n recibió la petición pero pasó de `N8N_TIMEOUT_MS` |
