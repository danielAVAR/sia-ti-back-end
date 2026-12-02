# Arquitectura

Backend en capas. Cada capa solo habla con la de abajo, y la frontera entre ellas es lo que mantiene el SQL fuera de los controladores y las reglas de negocio fuera de las rutas.

```
Cliente (frontend)
      │  HTTP/JSON
      ▼
┌─────────────────────────────────────────────────────────┐
│ app.js — middlewares globales, en este orden            │
│   requestLogger → cors → express.json(100kb)            │
│   → passport → rateLimit → /api-docs → rutas            │
│   → notFound → errorHandler                             │
└─────────────────────────────────────────────────────────┘
      ▼
routes/        define la ruta y le pone validate(DTO) delante
      ▼
dtos/          express-validator: valida, limpia y convierte → req.dto
      ▼
controllers/   leen req.dto, llaman al servicio, arman la respuesta HTTP
      ▼
services/      reglas de negocio (transiciones, umbrales, orquestación)
      ▼
repositories/  SQL parametrizado — la única capa que toca MySQL
      ▼
MySQL                        integrations/ ──► n8n ──► Gemini + Qdrant
```

## Responsabilidad de cada capa

| Capa | Sí hace | No hace |
|---|---|---|
| `routes/` | Declara método, ruta y middlewares | Lógica de negocio |
| `dtos/` | Tipos, rangos, enums, obligatoriedad, saneado | Consultas a la BD |
| `controllers/` | Leer `req.dto`, elegir código HTTP, dar forma al JSON | Validar, escribir SQL |
| `services/` | Reglas del dominio, orquestar repositorios y n8n | Leer `req` o `res` |
| `repositories/` | SQL con `?`, mapear filas a objetos | Decidir reglas de negocio |
| `integrations/` | Hablar con n8n y traducir sus errores | Tocar la BD |
| `middlewares/` | Preocupaciones transversales | Conocer módulos concretos |

Un controlador nunca recibe `req.body` crudo y un servicio nunca ve el objeto `req`. Eso permite probar los servicios sin levantar Express.

## Flujo de una petición

`POST /api/incidents` sirve de ejemplo completo:

1. **`requestLogger`** registra método, ruta, código y duración.
2. **`corsMiddleware`** decide si el `Origin` puede responder.
3. **`express.json`** parsea el cuerpo, con tope de 100 kB.
4. **`rateLimit`** descuenta una petición del cupo de esa IP.
5. **`validate(createIncidentDto)`** valida contra el esquema. Si algo falla, lanza `ValidationError` y la petición no llega al controlador. Si pasa, deja en `req.dto` **solo** los campos declarados en el DTO, ya convertidos (`toInt`, `trim`…).
6. **`controller.create`** llama a `service.createIncident(req.dto)`.
7. **`services/incidents.service.js`** comprueba que la categoría y el usuario existen y delega la inserción.
8. **`repositories/incidents.repository.js`** ejecuta el `INSERT` parametrizado y vuelve a leer la fila.
9. El controlador responde `201` con la cabecera `Location` y `{ data: … }`.
10. Si algo lanzó un error, **`errorHandler`** lo traduce a un JSON uniforme.

## El contrato `req.dto`

`validate(schema)` (en `src/middlewares/validate.middleware.js`) es el único punto donde entra el dato del cliente:

```js
req.dto = matchedData(req, { onlyValidData: true, includeOptionals: false });
```

Tres consecuencias que conviene tener presentes:

- **Es una lista blanca.** Una clave que el DTO no declara no llega al servicio, aunque el cliente la envíe. No hace falta limpiar el cuerpo a mano.
- **Los opcionales ausentes no aparecen.** `includeOptionals: false` significa que `req.dto.topK` es `undefined` si el cliente no lo mandó, y el servicio aplica su valor por defecto. Por eso los defaults viven en los servicios y en `ai.config.js`, no en los DTO.
- **Mezcla ubicaciones.** `matchedData` aplana `params`, `query` y `body` en un solo objeto. Cuando un endpoint valida parámetro y cuerpo a la vez, el controlador los separa desestructurando:

  ```js
  const { id, ...consulta } = req.dto;
  ```

En Express 5 `req.query` es de solo lectura, así que **los controladores deben leer siempre de `req.dto`**, nunca de `req.query`.

## Errores

Todo error termina en `errorHandler` (`src/middlewares/error.middleware.js`), que normaliza la respuesta:

```json
{ "error": "ValidationError", "code": "VALIDATION_ERROR", "message": "…", "details": [] }
```

Hay tres familias de errores y el middleware las unifica:

| Familia | Definida en | Cómo llega al cliente |
|---|---|---|
| Aplicación | `utils/errors.js` (`AppError` y derivados) | Usa su propio `status` y `code` |
| IA / n8n | `integrations/n8n.errors.js` (`ErrorIntegracionN8n` y derivados, también sobre `AppError`) | Igual |
| MySQL | errores de `mysql2` | Se traducen por `error.code` (ver tabla en [api.md](api.md#errores)) |

Dos detalles del comportamiento:

- Los **500 se registran en consola** con el error completo, pero al cliente solo le llega `"Ocurrió un error inesperado"`. En desarrollo se añade un campo `debug` con el mensaje real; en producción no.
- Un error de MySQL por dato inválido (clave foránea inexistente, duplicado, `CHECK` violado) se devuelve como **400 o 409**, no como 500: es culpa del dato enviado, no del servidor.

## Seguridad

- **SQL parametrizado siempre.** Los repositorios usan `?` y pasan los valores por separado. En `filters.js` incluso el `LIKE` de la búsqueda libre escapa `\`, `%` y `_` antes de interpolar los comodines.
- **CORS cerrado al frontend.** El navegador solo habla con este backend; nunca con n8n, Qdrant o Gemini directamente. Con `FRONTEND_URL` definido solo pasan esos orígenes; vacío en desarrollo pasa cualquier `localhost`; sin `Origin` (curl, Postman, servidor a servidor) siempre pasa.
- **Secreto compartido con n8n.** Cada llamada lleva la cabecera `X-Webhook-Secret`, y los flujos de n8n deben rechazar lo que no la traiga.
- **Límite de cuerpo** de 100 kB y **límite de peticiones** por IP.
- **Nada de credenciales en el repositorio.** `.env` está ignorado; `.env.example` lleva las claves sin valores.

## Transacciones

Dos operaciones necesitan que nadie se cuele entre la lectura y la escritura, y las dos usan `SELECT … FOR UPDATE` dentro de una transacción con `rollback` en el `catch` y `release()` en el `finally`:

| Operación | Dónde | Por qué |
|---|---|---|
| Cambio de estado de un incidente | `incidents.repository.js` → `updateEstado` | La transición se valida contra el estado actual: hay que bloquear la fila para que dos peticiones simultáneas no la cambien a la vez |
| Cierre de una consulta IA | `history.repository.js` → `completeConsulta` | Una consulta solo pasa de `PENDIENTE` a un estado final una vez |

## Cálculo de indicadores

Los indicadores de `/api/analytics` **se calculan en MySQL**, no en JavaScript. `analytics.service.js` solo hace dos cosas que el SQL no puede dar bien:

- **Rellenar huecos** en la tendencia: los periodos sin incidentes se emiten con `total: 0` para que el eje del gráfico quede continuo.
- **Completar prioridades** que no tienen ningún incidente, también con `0`.

El SQL equivalente, documentado consulta por consulta, está en `sql/analytics/queries.sql`. Sirve para verificar los resultados de la API contra la base directamente.

## Añadir un módulo nuevo

El orden que siguen los módulos existentes:

1. `sql/schema.sql` — tablas, y una migración en `sql/migrations/` si la base ya existe.
2. `src/utils/constantes.js` — enums y límites del dominio. **Una sola fuente de verdad:** los DTO y los servicios importan de aquí para no desincronizarse.
3. `src/repositories/` — SQL parametrizado y mapeo de filas.
4. `src/services/` — reglas de negocio.
5. `src/dtos/` — esquema de validación.
6. `src/controllers/` + `src/routes/` — con `validate(DTO)` en **todas** las rutas que reciban datos.
7. `src/docs/` — fragmento OpenAPI, y registrarlo en `src/config/swagger.js`.
8. `docs/api.md` — documentar el endpoint.
