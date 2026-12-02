# Integración con n8n

El backend no calcula embeddings ni genera texto: delega las dos cosas en flujos de **n8n**, que a su vez hablan con **Gemini** (embeddings y generación) y **Qdrant** (base vectorial).

```
Frontend ──► Backend ──► n8n ──┬──► Gemini  (embeddings / generación)
             │                 └──► Qdrant  (búsqueda vectorial)
             └──► MySQL (historial y verificación de fuentes)
```

El frontend **nunca** habla con n8n, Gemini o Qdrant directamente: solo con este backend. Por eso el CORS está cerrado al frontend y el secreto del webhook no sale del servidor.

## Configuración

Todo pasa por `src/config/ai.config.js`, que valida al importarse y **congela** el resultado.

| Variable | Obligatoria | Por defecto | Rango |
|---|---|---|---|
| `N8N_WEBHOOK_URL` | sí | — | Se le quitan las `/` finales |
| `N8N_WEBHOOK_SECRET` | sí | — | |
| `N8N_TIMEOUT_MS` | no | `30000` | 1000 – 300000 |
| `SIMILARITY_THRESHOLD` | no | `0.75` | 0 – 1 |
| `TOP_K` | no | `5` | 3 – 5 |

> Como la validación ocurre al importar el módulo, y las rutas importan los servicios de IA, **el proceso no arranca sin las dos variables obligatorias**, aunque solo quieras usar los endpoints de incidentes. Ver la nota en el [README](../README.md#obligatorias).

`SIMILARITY_THRESHOLD` está en `0.75` de forma provisional, pendiente de calibrar con un set de evaluación.

## Los tres webhooks

El cliente (`src/integrations/n8n.client.js`) construye la URL como `N8N_WEBHOOK_URL` + la ruta del flujo:

| Método del cliente | Ruta | Para qué |
|---|---|---|
| `indexarArticulo()` | `POST /index-article` | Calcular el embedding de un artículo y guardarlo en Qdrant |
| `buscarSemanticamente()` | `POST /semantic-search` | Buscar artículos parecidos a una consulta |
| `solicitarAsistenciaRag()` | `POST /rag-assist` | Buscar y además generar una respuesta con esas fuentes |

Todas las llamadas llevan:

```http
Content-Type: application/json
X-Webhook-Secret: <N8N_WEBHOOK_SECRET>
```

Los flujos de n8n deben **rechazar toda petición que no traiga el secreto correcto**: el webhook es público y el secreto es lo único que lo protege.

El tiempo de espera se aplica con `AbortController`. Al vencer, el backend responde `504 N8N_TIMEOUT`.

## Contratos

El contrato con n8n está en **inglés**, a diferencia del resto del dominio. La traducción entre el español de MySQL y el inglés del webhook ocurre en un solo sitio: `mapearArticuloAWebhook()`.

### `POST /index-article`

Petición:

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

| Campo del webhook | Sale de | Si falta |
|---|---|---|
| `articleId` | `id` | Error: debe ser un entero positivo |
| `title` | `titulo` | Cadena vacía |
| `category` | la categoría del artículo | `"General"` |
| `problem` · `solution` | `problema` · `solucion` | Cadena vacía |
| `symptoms` · `cause` | `sintomas` · `causa` | `"No especificado"` |
| `status` | `estado === 'PUBLICADO'` → `active` | `inactive` |
| `verified` | `estado === 'PUBLICADO'` | `false` |

Respuesta esperada: `{ "status": "indexed" | "unchanged" | "removed" }`. `POST /knowledge/reindex` usa esos tres valores para armar su resumen.

Un artículo `inactive` es una **orden de retirarlo** del índice vectorial, no un error. Por eso `POST /knowledge/:id/index` con `{"status":"inactive"}` funciona incluso si el artículo ya se borró de MySQL.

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

Qdrant puede tener embeddings de artículos que después se borraron, se archivaron o se pasaron a borrador. Así que antes de responder, toda fuente se comprueba contra MySQL y se descarta si:

- el artículo ya no existe, o
- no está activo **y** verificado (en la práctica: no está `PUBLICADO`).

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

`n8n.client.js` traduce lo que devuelve n8n a los errores de `src/utils/ai.errors.js`, y `errorHandler` los convierte en el JSON uniforme de la API.

| Lo que ocurre | Error interno | HTTP | `code` |
|---|---|---|---|
| n8n responde 400, o `code: INVALID_REQUEST` | `ErrorSolicitudInvalida` | 400 | `INVALID_REQUEST` |
| Se agota `N8N_TIMEOUT_MS` | `ErrorTiempoAgotadoN8n` | 504 | `N8N_TIMEOUT` |
| No se puede conectar con n8n | `ErrorBaseIA` | 502 | `N8N_UNAVAILABLE` |
| n8n responde 502, o `EMBEDDING_FAILED` / `GENERATION_FAILED` | `ErrorServicioEmbeddings` | 502 | el que venga |
| n8n responde 503, o `VECTOR_DB_UNAVAILABLE` | `ErrorBaseVectorial` | 503 | `VECTOR_DB_UNAVAILABLE` |
| `N8N_WEBHOOK_URL` sin configurar | `ErrorBaseIA` | 500 | `INTERNAL_ERROR` |
| Cualquier otra respuesta de error | `ErrorBaseIA` | el que venga | el que venga |

Un cuerpo de error que no sea JSON válido no rompe nada: `#leerJsonSeguro()` devuelve `{}` y se usa el código HTTP para decidir.

## Pruebas

```bash
node --test tests/
```

`tests/n8n.integration.test.js` cubre la configuración, el cliente y el mapeo con el runner nativo de Node, simulando `fetch` para no necesitar un n8n real.

> **Estado actual: las 5 pruebas del cliente fallan.** No es un fallo del código en producción, sino que las pruebas apuntan a una versión anterior de la integración. Hay que actualizarlas (ver [Código duplicado](#código-duplicado)):
>
> | La prueba usa | El código real expone |
> |---|---|
> | `cliente.buscarSemantico()` | `cliente.buscarSemanticamente()` |
> | `cliente.consultarAsistenteRag()` | `cliente.solicitarAsistenciaRag()` |
> | `integrations/n8n.errors.js` | `utils/ai.errors.js` |
> | `integrations/n8n.mapper.js` → `mapearArticuloAContrato()` | `articleIndexing.service.js` → `mapearArticuloAWebhook()` |

Para probar a mano sin n8n, pon valores de relleno en las variables obligatorias: los endpoints de IA fallarán con `502 N8N_UNAVAILABLE` y el resto de la API funcionará con normalidad.

## Código duplicado

En `dev` conviven **dos implementaciones** de esta integración. Conviene saberlo antes de tocar nada aquí:

| Módulo | ¿Lo usa la API? |
|---|---|
| `src/utils/ai.errors.js` | **Sí.** Lo importan el cliente y los dos servicios de IA |
| `src/services/articleIndexing.service.js` → `mapearArticuloAWebhook()` | **Sí.** Es el mapeo que corre en producción |
| `src/integrations/n8n.errors.js` | **No.** Ningún módulo de `src/` lo importa |
| `src/integrations/n8n.mapper.js` | **No.** Ningún módulo de `src/` lo importa |

Los dos últimos solo los importa el archivo de pruebas, y es la razón por la que fallan. Este documento describe **la ruta que corre de verdad**.

La diferencia de fondo entre las dos jerarquías de error: `ErrorIntegracionN8n` (en `n8n.errors.js`) extiende `AppError`, mientras que `ErrorBaseIA` (en `ai.errors.js`) extiende `Error` directamente y expone `statusCode`. `errorHandler` sabe tratar las dos, así que ambas producen la misma respuesta JSON.

Queda pendiente decidir cuál se queda y borrar la otra, actualizando las pruebas a la que sobreviva.
