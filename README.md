# SIA TI — Backend

## SCRUM

https://app.clickup.com/9014755542/v/s/901410012017

## REPOSITORIOS

SIA-TI-FRONT-END: https://github.com/WilKtu/sia-ti-frontend

SIA-TI-AI: https://github.com/lemical07/sia-ti-ia-n8n-db.git





![alt text](image.png)

### Sistema inteligente de análisis de incidentes tecnológicos y asistencia mediante IA

API REST que registra incidentes de soporte técnico, calcula indicadores sobre ellos y responde consultas con IA buscando en una base de conocimiento (RAG), delegando los embeddings y la generación a flujos de **n8n**.

| | |
|---|---|
| **Runtime** | Node.js ≥ 20 (ESM, `"type": "module"`) |
| **Framework** | Express 5 |
| **Base de datos** | MySQL 8.0.16+ (`mysql2/promise`, pool único) |
| **Validación** | express-validator (esquemas en `src/dtos/`) |
| **Auth** | passport-jwt + jsonwebtoken |
| **Documentación viva** | Swagger UI en `/api-docs` |
| **IA** | n8n (webhooks) → Gemini + Qdrant |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Capas, flujo de una petición y convenciones del código |
| [docs/api.md](docs/api.md) | Referencia completa de endpoints, validaciones y errores |
| [docs/base-de-datos.md](docs/base-de-datos.md) | Tablas, relaciones, restricciones e índices |
| [docs/integracion-n8n.md](docs/integracion-n8n.md) | Contrato de los webhooks de IA y mapeo de errores |
| [sql/seed/README.md](sql/seed/README.md) | Datos de prueba y generador de incidentes |

## Requisitos

- **Node.js 20 o superior** (usa `fetch` y `await` de nivel superior).
- **MySQL 8.0.16 o superior**. Las restricciones `CHECK` del esquema no funcionan en versiones anteriores.
- Una instancia de **n8n** con los tres webhooks de IA. El backend **no arranca sin `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET`**, incluso si no vas a usar la IA (ver [Variables de entorno](#variables-de-entorno)).

## Puesta en marcha

```bash
# 1. Dependencias
npm install

# 2. Configuración
cp .env.example .env     # y completar los valores (ver tabla abajo)

# 3. Base de datos
mysql -u root -p < sql/schema.sql

# 4. Datos de prueba (opcional, recomendado para /api/analytics)
mysql -u root -p < sql/seed/01_usuarios.sql
mysql -u root -p < sql/seed/02_categorias.sql
mysql -u root -p < sql/seed/04_incidentes.sql

# 5. Arrancar
npm run dev              # con recarga automática (nodemon)
npm start                # producción
```

Al arrancar, `server.js` hace un `SELECT 1` contra MySQL. Si falla, imprime el error y **termina el proceso** en lugar de quedarse escuchando:

```
No fue posible conectar con MySQL: Unknown database 'sai_ti'
```

Ese mensaje casi siempre significa que falta el paso 3, o que `DB_NAME` no coincide con la base que existe.

Con todo en orden:

```
SIA_TI API disponible en http://localhost:3000/api
```

| URL | Descripción |
|---|---|
| `http://localhost:3000/api` | Ruta del contrato (la que usa el frontend) |
| `http://localhost:3000/api/v1` | Alias de la anterior |
| `http://localhost:3000/api-docs` | Swagger UI |
| `http://localhost:3000/api/version` | Versión de `package.json` (útil como health check) |

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca con nodemon (recarga al guardar) |
| `npm start` | Arranca sin recarga |
| `npm run seed:generate` | Regenera `sql/seed/04_incidentes.sql` (ver [sql/seed/README.md](sql/seed/README.md)) |
| `node --test tests/` | Pruebas nativas de Node de la integración con n8n (9 pruebas, sin red ni MySQL) |

## Variables de entorno

Se leen en un solo lugar por módulo: `src/config/env.js`, `src/config/jwt.js` y `src/config/ai.config.js`. El resto del código importa esas configuraciones y **nunca** lee `process.env` directamente.

### Obligatorias

El proceso **no arranca** si falta alguna.

| Variable | Leída en | Nota |
|---|---|---|
| `DB_USER` | `env.js` | Usuario de MySQL |
| `JWT_SECRET` | `jwt.js` | Sin él no se pueden firmar ni verificar tokens |
| `N8N_WEBHOOK_URL` | `ai.config.js` | URL base de los webhooks; se le quitan las `/` finales |
| `N8N_WEBHOOK_SECRET` | `ai.config.js` | Se envía como cabecera `X-Webhook-Secret` |

> `ai.config.js` valida al importarse y las rutas importan los servicios de IA, así que **las dos variables de n8n se exigen incluso para usar solo los endpoints de incidentes**. Si no tienes n8n a mano, pon valores de relleno (`N8N_WEBHOOK_URL=http://localhost:5678/webhook`) y los endpoints de IA fallarán con `502 N8N_UNAVAILABLE` mientras el resto funciona normalmente.

### Opcionales

| Variable | Por defecto | Descripción |
|---|---|---|
| `NODE_ENV` | `development` | En `production` se ocultan los detalles técnicos de los 500 y se cierra el CORS de localhost |
| `PORT` | `3000` | También acepta `APP_PORT` |
| `DB_HOST` | `127.0.0.1` | |
| `DB_PORT` | `3306` | |
| `DB_NAME` | `sai_ti` | Debe coincidir con `sql/schema.sql` |
| `DB_PASSWORD` | *(vacío)* | |
| `DB_CONNECTION_LIMIT` | `10` | Tamaño del pool |
| `DB_CA` | — | Certificado CA en una línea con `\n`, solo si la base exige SSL |
| `FRONTEND_URL` | *(vacío)* | Orígenes CORS separados por coma. Vacío en desarrollo = cualquier `localhost` |
| `RATE_LIMIT_WINDOW_MS` | `900000` (15 min) | Ventana del límite de peticiones |
| `RATE_LIMIT_MAX` | `300` | Peticiones por IP y ventana |
| `JWT_EXPIRES_IN` | `1h` | Acepta `1h`, `7d`…; si son solo dígitos se toma como segundos |
| `N8N_TIMEOUT_MS` | `30000` | Entre 1000 y 300000 |
| `SIMILARITY_THRESHOLD` | `0.75` | Entre 0 y 1. Umbral mínimo de similitud de las fuentes |
| `TOP_K` | `5` | Entre 3 y 5. Fuentes que se piden a n8n |

Nunca subas el `.env` al repositorio: está en `.gitignore` y `.env.example` es la plantilla sin valores.

## Estructura del proyecto

```
server.js                 Arranque: verifica MySQL y escucha
src/
  app.js                  Montaje de Express y orden de los middlewares
  config/                 env, db (pool), jwt, passport, ai.config, swagger
  routes/                 Definición de rutas + validate(DTO)
  controllers/            HTTP: leen req.dto y delegan
  services/               Reglas de negocio
  repositories/           SQL parametrizado (único lugar que toca la BD)
  dtos/                   Esquemas de express-validator
  middlewares/            cors, rateLimit, requestLogger, validate, notFound, error
  integrations/           Cliente, errores y mapeo de n8n
  utils/                  constantes de dominio, errores, versión
  docs/                   Fragmentos OpenAPI por módulo
sql/
  schema.sql              Esquema completo (8 tablas)
  migrations/             Cambios sobre bases ya creadas
  analytics/queries.sql   Las 7 consultas de RF06 documentadas
  seed/                   Datos de prueba
scripts/                  Generador de la semilla de incidentes
tests/                    Pruebas con el runner nativo de Node
docs/                     Esta documentación
```

Ver [docs/arquitectura.md](docs/arquitectura.md) para la responsabilidad de cada capa.

## Estado de los módulos

| Módulo | Requisito | Estado |
|---|---|---|
| Incidentes (crear, listar, detalle, cambio de estado) | RF01 | En `dev` |
| Análisis de datos (7 indicadores + resumen) | RF06, RF07 | En `dev` |
| Búsqueda semántica y asistencia RAG | RF04, RF05 | En `dev` |
| Historial de consultas IA | RF08 | En `dev` |
| Indexación de artículos en n8n | — | En `dev` |
| Catálogos (usuarios, categorías) | — | En rama `feature/W-04-catalogs` |
| Base de conocimiento (CRUD de artículos) | RF02 | En rama `feature/W-05-knowledge` |
| Calificación de respuestas | RF09 | En rama `feature/W-09-ratings` |

## Convenciones

- **Commits:** `feat(<módulo>): <explicación>` para funcionalidad nueva, `fix(<módulo>): <explicación>` para correcciones.
- **Ramas:** se trabaja en `feature/*` o `fix/*` y se integra a `dev` por pull request. `main` queda para lo estable.
- **Idioma:** el dominio y los mensajes de error van en español; `src/integrations/` habla el inglés del contrato de n8n.
- **SQL:** siempre parametrizado con `?`. Nunca se concatena un valor del usuario en una consulta.

## Equipo

| | |
|---|---|
| [danielAVAR](https://github.com/danielAVAR) | Incidentes, análisis de datos, historial IA, esquema |
| [lemical07](https://github.com/lemical07) | Integración con n8n, servicios de IA, RAG |
| [WilKtu](https://github.com/WilKtu) | Catálogos, base de conocimiento, calificaciones |
