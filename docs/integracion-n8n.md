# Integración con n8n

El backend no calcula embeddings ni genera texto: delega las dos cosas en flujos de **n8n**, que a su vez hablan con **Gemini** (embeddings y generación) y **Qdrant** (base vectorial).

```
Frontend ──► Backend ──► n8n ──┬──► Gemini  (embeddings / generación)
             │                 └──► Qdrant  (búsqueda vectorial)
             └──► MySQL (historial y verificación de fuentes)
```

El frontend **nunca** habla con n8n, Gemini o Qdrant directamente: solo con este backend. Por eso el CORS está cerrado al frontend y el secreto del webhook no sale del servidor.

## Módulos

| Archivo | Responsabilidad |
|---|---|
| `src/config/ai.config.js` | Lee y valida las variables de entorno; expone `configuracionIA` congelado |
| `src/integrations/n8n.client.js` | `ClienteN8n` + la fábrica `crearClienteN8n(config)` |
| `src/integrations/n8n.mapper.js` | `mapearArticuloAContrato()`: fila de MySQL → cuerpo del webhook |
| `src/integrations/n8n.errors.js` | Jerarquía de errores de la integración, sobre `AppError` |
| `src/services/aiAssist.service.js` | Búsqueda semántica y asistencia RAG |
| `src/services/articleIndexing.service.js` | Indexación y reindexación de artículos |

Los errores de la integración viven **solo** en `n8n.errors.js`. El antiguo `src/utils/ai.errors.js` se borró al quedarse sin usar.

## Configuración

| Variable | Obligatoria | Por defecto | Rango |
|---|---|---|---|
| `N8N_WEBHOOK_URL` | sí | — | Se le quitan las `/` finales |
| `N8N_WEBHOOK_SECRET` | sí | — | |
| `N8N_TIMEOUT_MS` | no | `30000` | 1000 – 300000 |
| `SIMILARITY_THRESHOLD` | no | `0.75` | 0 – 1 |
| `TOP_K` | no | `5` | 3 – 5 |

> `ai.config.js` valida al importarse, y las rutas importan los servicios de IA, así que **el proceso no arranca sin las dos variables obligatorias**, aunque solo quieras usar los endpoints de incidentes. Ver la nota en el [README](../README.md#obligatorias).

`SIMILARITY_THRESHOLD` está en `0.75` de forma provisional, pendiente de calibrar con un set de evaluación.

El cliente recibe `{ urlBase, secreto, tiempoEsperaMs, fetchImpl }`. `fetchImpl` por defecto es el `fetch` global y existe para que las pruebas lo sustituyan sin tocar la red.

## Los tres webhooks

La URL se forma con `N8N_WEBHOOK_URL` + la ruta del flujo:

| Método del cliente | Ruta | Para qué |
|---|---|---|
| `indexarArticulo(articulo)` | `POST /index-article` | Calcular el embedding de un artículo y guardarlo en Qdrant |
| `buscarSemantico({ query, topK, threshold })` | `POST /semantic-search` | Buscar artículos parecidos a una consulta |
| `consultarAsistenteRag({ query, topK, threshold })` | `POST /rag-assist` | Buscar y además generar una respuesta con esas fuentes |

Todas las llamadas llevan:

```http
Content-Type: application/json
X-Webhook-Secret: <N8N_WEBHOOK_SECRET>
```

Los flujos de n8n deben **rechazar toda petición que no traiga el secreto correcto**: el webhook es público y el secreto es lo único que lo protege.

## Validación en los dos extremos

El cliente no se fía ni de lo que le mandan ni de lo que le responden.

**Antes de llamar** (si falla, no se hace la petición):

| Método | Exige |
|---|---|
| `indexarArticulo` | Un objeto con `status` igual a `active` o `inactive` |
| `buscarSemantico` · `consultarAsistenteRag` | `query` no vacía; `topK` entero entre 3 y 5; `threshold` número entre 0 y 1 |

**Al recibir**, la respuesta tiene que ser un objeto JSON con un `status` del conjunto esperado:

| Método | `status` aceptados |
|---|---|
| `indexarArticulo` | `indexed` · `unchanged` · `removed` |
| `buscarSemantico` · `consultarAsistenteRag` | `ok` · `no_results` |

Cualquier otra cosa —un JSON que no sea objeto, un array, texto que no parsea, o un `status` fuera del contrato— se rechaza con `502 INVALID_N8N_RESPONSE`. Un `status: "error"` en el cuerpo se trata como error aunque el HTTP sea 200.

## Contratos

El contrato con n8n está en **inglés**, a diferencia del resto del dominio. La traducción ocurre en un solo sitio: `mapearArticuloAContrato()`.

### `POST /index-article`

```json
{
  "articleId": 5,
  "title": "Reinicio de switches de acceso",
  "category": "Conectividad",
  "problem": "...",
  "symptoms": "...",
  "cause": "...",
  "solution": "...",
  "status": "active",
  "verified": true
}
```

Cómo se arma desde la fila de `articulo_conocimiento`:

| Campo del webhook | Sale de | Si falta o está vacío |
|---|---|---|
| `articleId` | `id` | — |
| `title` | `titulo` | Cadena vacía |
| `category` | `categoria_nombre` (del JOIN) o `categoria` | `"General"` |
| `problem` · `symptoms` · `cause` · `solution` | `problema` · `sintomas` · `causa` · `solucion` | Cadena vacía |
| `status` | `estado` ∈ {`PUBLICADO`, `ACTIVE`, `ACTIVO`} → `active` | `inactive` |
| `verified` | `verificado` (acepta `true`, `1`, `"1"`, `"true"`) | `false` |

Respuesta esperada: `{ "status": "indexed" | "unchanged" | "removed" }`. `POST /knowledge/reindex` usa esos tres valores para armar su resumen.

Un artículo `inactive` es una **orden de retirarlo** del índice vectorial, no un error. Por eso `POST /knowledge/:id/index` con `{"status":"inactive"}` funciona incluso si el artículo ya se borró de MySQL: en ese caso se envía un cuerpo de relleno con `status: "inactive"`.

### `POST /semantic-search`

```json
{ "query": "no hay internet en el piso 3", "topK": 5, "threshold": 0.75 }
```

Respuesta esperada:

```json
{
  "status": "ok",
  "results": [ { "articleId": 5, "title": "...", "similarity": 0.89 } ]
}
```

Con `{ "status": "no_results" }`, o con `results` vacío o ausente, el backend responde `no_results` sin más trámite.

### `POST /rag-assist`

Misma petición que la búsqueda. Respuesta esperada:

```json
{
  "status": "ok",
  "answer": "Para reiniciar el switch del piso 3...",
  "steps": ["Verificar el led de enlace", "..."],
  "sources": [ { "articleId": 5, "similarity": 0.89 } ]
}
```

`answer` y `steps` se guardan juntos como JSON en `respuesta_ia.respuesta`. Las `sources` se guardan en `fuente_respuesta`, una fila por artículo con su similitud.

## Verificación de fuentes en MySQL

Esto es lo que más conviene entender de la integración: **el backend no se cree las fuentes que devuelve n8n**.

Qdrant puede tener embeddings de artículos que después se borraron, se archivaron o se pasaron a borrador. Así que antes de responder, toda fuente se busca en MySQL y se descarta si:

- el artículo ya no existe,
- su `estado` no se traduce a `active` (en la práctica: no está `PUBLICADO`), o
- la tabla tiene columna `verificado` y el artículo no está verificado.

Consecuencias:

- Si **ninguna** fuente sobrevive, la respuesta es `no_results` — aunque n8n haya generado un texto perfectamente válido. Se prefiere no responder antes que responder citando algo que no se puede mostrar.
- En `/incidents/:id/assist` ese caso cierra la consulta como `SIN_RESULTADOS`, no como `ERROR`: no falló nada, simplemente no había material con el que respaldar la respuesta.

Esa es la razón de ser de `fuente_respuesta`: cada respuesta guardada queda trazable hasta artículos que existen y están publicados.

## Ciclo de vida de una consulta

`POST /incidents/:id/assist` mantiene el historial al día en todos los caminos:

```
1. Validar id y cuerpo (DTO)
2. Comprobar que el incidente existe
3. registerConsulta()  → consulta_ia PENDIENTE
4. Llamar a n8n (/rag-assist)
   ├─ Respuesta con fuentes que sobreviven a MySQL
   │     → respuesta_ia + fuente_respuesta, consulta RESPONDIDA
   ├─ no_results, o ninguna fuente sobrevive
   │     → consulta SIN_RESULTADOS (sin respuesta_ia)
   └─ Error o timeout
         → consulta ERROR + mensaje_error, y se propaga el error HTTP
```

El cierre de la consulta se hace con la fila bloqueada dentro de una transacción, así que una consulta solo pasa de `PENDIENTE` a un estado final una vez.

`POST /search/semantic` no toca el historial: es una búsqueda sin efectos.

## Errores

Las clases de `n8n.errors.js` extienden `AppError`, así que `errorHandler` las convierte en el JSON uniforme de la API sin tratamiento especial.

| Lo que ocurre | Clase | HTTP | `code` |
|---|---|---|---|
| Precondición inválida, o n8n responde 400 / `INVALID_REQUEST` | `ErrorSolicitudInvalidaN8n` | 400 | `INVALID_REQUEST` |
| Se agotó `N8N_TIMEOUT_MS` (lo abortamos nosotros) | `ErrorTiempoAgotadoN8n` | 504 | `N8N_TIMEOUT` |
| n8n no está accesible: conexión rechazada, DNS, red caída | `ErrorConexionN8n` | 502 | `N8N_UNAVAILABLE` |
| n8n responde `EMBEDDING_FAILED`, o un 502 sin código | `ErrorServicioEmbeddings` | 502 | `EMBEDDING_FAILED` |
| n8n responde `GENERATION_FAILED` | `ErrorGeneracionRespuesta` | 502 | `GENERATION_FAILED` |
| n8n responde 503 o `VECTOR_DB_UNAVAILABLE` | `ErrorBaseVectorial` | 503 | `VECTOR_DB_UNAVAILABLE` |
| La respuesta no es un objeto JSON, o su `status` no está en el contrato | `ErrorRespuestaInvalidaN8n` | 502 | `INVALID_N8N_RESPONSE` |
| El artículo a indexar no existe | `ErrorIntegracionN8n` | 404 | `ARTICLE_NOT_FOUND` |
| Cualquier otra respuesta de error | `ErrorIntegracionN8n` | el que venga | el que venga, o `INTERNAL_ERROR` |

La diferencia entre las dos primeras filas importa al depurar: `504` significa que n8n **recibió** la petición y tardó demasiado, mientras que `502 N8N_UNAVAILABLE` significa que no se pudo ni abrir la conexión (n8n apagado, URL mal, red caída). El cliente solo reporta timeout si fue él quien abortó la petición.

## Pruebas

```bash
node --test tests/
```

`tests/n8n.integration.test.js` cubre la configuración, los tres métodos del cliente, el mapeo de errores, la diferencia entre timeout y fallo de conexión, el JSON malformado, el estado fuera de contrato, las precondiciones, el mapper y las sobreescrituras del servicio de indexación.

Sustituye `fetchImpl` por una función simulada y usa una base de datos de mentira, así que **no necesita n8n ni MySQL**. Tampoco hace falta exportar variables: el propio archivo pone valores de relleno con `??=`.

Estado actual: **9 pruebas, 9 pasan.**

Para probar la API a mano sin n8n, pon valores de relleno en las variables obligatorias: los endpoints de IA fallarán con `502 N8N_UNAVAILABLE` y el resto de la API funcionará con normalidad.
