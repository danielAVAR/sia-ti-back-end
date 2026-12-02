# Base de datos

MySQL 8.0.16 o superior (las restricciones `CHECK` no funcionan antes), `utf8mb4` / `utf8mb4_unicode_ci`, todas las tablas en InnoDB.

- **Esquema completo:** `sql/schema.sql` — crea la base `sai_ti` y las 8 tablas. Usa `IF NOT EXISTS`, así que volver a ejecutarlo **no borra datos**.
- **Migraciones:** `sql/migrations/` — para bases ya creadas con una versión anterior. Si creas desde cero con el `schema.sql` actual, no hace falta correrlas.
- **Datos de prueba:** `sql/seed/` — ver [su README](../sql/seed/README.md).

```bash
mysql -u root -p < sql/schema.sql
```

## Modelo

```
usuario ──┐
          ├──< incidente ──< consulta_ia ──1:1── respuesta_ia ──┬──< fuente_respuesta >── articulo_conocimiento
categoria ┘                                                     └──1:1── calificacion
```

Leído en palabras:

- Un **incidente** pertenece a una **categoría** y a un **usuario** (quien lo reporta).
- Un incidente puede tener muchas **consultas IA**.
- Cada **consulta** tiene como máximo una **respuesta**.
- Una **respuesta** cita varios **artículos** a través de `fuente_respuesta`, y recibe como máximo una **calificación**.

## Tablas

### `usuario`

Quien reporta incidentes.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK, autoincremental |
| `nombre` | `VARCHAR(120)` | obligatorio |
| `correo` | `VARCHAR(150)` | obligatorio, **único** |
| `area` | `VARCHAR(100)` | obligatorio. Indexado |

### `categoria`

Clasificación de los incidentes.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `nombre` | `VARCHAR(100)` | obligatorio, **único** |
| `descripcion` | `VARCHAR(500)` | opcional |

### `incidente`

Tabla central (RF01).

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `titulo` | `VARCHAR(200)` | obligatorio, no puede ser solo espacios |
| `descripcion` | `TEXT` | obligatoria, no puede ser solo espacios |
| `categoria_id` | `INT UNSIGNED` | FK → `categoria.id` |
| `prioridad` | `ENUM` | `BAJA` · `MEDIA` · `ALTA` · `CRITICA`. Por defecto `MEDIA` |
| `estado` | `ENUM` | `ABIERTO` · `EN_PROGRESO` · `RESUELTO` · `CERRADO`. Por defecto `ABIERTO` |
| `fecha_creacion` | `DATETIME` | Por defecto la hora actual |
| `fecha_actualizacion` | `DATETIME` | Se actualiza sola en cada `UPDATE` |
| `fecha_resolucion` | `DATETIME` | `NULL` mientras no se resuelva |
| `usuario_id` | `INT UNSIGNED` | FK → `usuario.id` |

**Restricciones**

| Nombre | Regla |
|---|---|
| `chk_incidente_resolucion` | `fecha_resolucion` nunca es anterior a `fecha_creacion` |
| `chk_incidente_titulo` | `titulo` no queda vacío al quitarle los espacios |
| `chk_incidente_descripcion` | `descripcion` no queda vacía al quitarle los espacios |
| `fk_incidente_categoria` | `ON DELETE RESTRICT` — no se borra una categoría en uso |
| `fk_incidente_usuario` | `ON DELETE RESTRICT` — no se borra un usuario con incidentes |

**Índices**

| Índice | Para qué |
|---|---|
| `idx_incidente_categoria`, `idx_incidente_usuario` | Las claves foráneas y sus filtros |
| `idx_incidente_estado_prioridad` | Filtrar por estado y prioridad juntos |
| `idx_incidente_prioridad` | Filtrar solo por prioridad (el compuesto no sirve: la prioridad no es su primera columna) |
| `idx_incidente_fecha_creacion` | Rangos de fechas y la tendencia de `/analytics` |

`fecha_resolucion` la gestiona la aplicación, no la base: ver la tabla de transiciones en [api.md](api.md#patch-incidentsidestado).

### `articulo_conocimiento`

Base de conocimiento que alimenta las respuestas de la IA (RF02).

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `titulo` | `VARCHAR(200)` | obligatorio |
| `problema` | `TEXT` | obligatorio |
| `sintomas` · `causa` | `TEXT` | opcionales |
| `solucion` | `TEXT` | obligatoria |
| `fecha` | `DATETIME` | Por defecto la hora actual |
| `estado` | `ENUM` | `BORRADOR` · `PUBLICADO` · `ARCHIVADO`. Por defecto `BORRADOR` |

Además del índice por `estado`, tiene un **índice FULLTEXT** (`ftx_articulo`) sobre título, problema, síntomas, causa y solución, para búsqueda por texto dentro de MySQL. La búsqueda semántica no lo usa: esa va por embeddings en Qdrant.

Solo los artículos `PUBLICADO` se consideran activos y verificados de cara a la IA. Un artículo que no lo esté se descarta como fuente aunque Qdrant lo devuelva.

### `consulta_ia`

Historial de preguntas a la IA (RF08).

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `incidente_id` | `INT UNSIGNED` | FK → `incidente.id`, **`ON DELETE CASCADE`** |
| `pregunta` | `TEXT` | obligatoria, no puede ser solo espacios |
| `fecha` | `DATETIME` | Por defecto la hora actual |
| `estado` | `ENUM` | `PENDIENTE` · `RESPONDIDA` · `SIN_RESULTADOS` · `ERROR` |
| `mensaje_error` | `VARCHAR(500)` | Solo se llena cuando el estado es `ERROR` |
| `fecha_actualizacion` | `DATETIME` | Se actualiza sola |

Ciclo de vida: nace `PENDIENTE` y la aplicación la cierra en uno de los tres estados finales. El cierre ocurre dentro de una transacción con la fila bloqueada, para que no se cierre dos veces.

Índices: `(incidente_id, fecha)` para el historial ordenado de un incidente, y `estado` para filtrarlo.

### `respuesta_ia`

Respuesta generada. **1:1 con la consulta**, garantizado por `UNIQUE (consulta_id)`.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `consulta_id` | `INT UNSIGNED` | FK → `consulta_ia.id`, **único**, `ON DELETE CASCADE` |
| `respuesta` | `TEXT` | obligatoria. Guarda el JSON de n8n (`answer` + `steps`) |
| `fecha` | `DATETIME` | Por defecto la hora actual |

### `fuente_respuesta`

Qué artículos respaldan una respuesta, y con cuánta similitud. Es la tabla que hace **trazable** cada respuesta de la IA.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `respuesta_id` | `INT UNSIGNED` | FK → `respuesta_ia.id`, `ON DELETE CASCADE` |
| `articulo_id` | `INT UNSIGNED` | FK → `articulo_conocimiento.id`, `ON DELETE RESTRICT` |
| `similitud` | `DECIMAL(5,4)` | Entre 0 y 1 (`chk_fuente_similitud`) |

`UNIQUE (respuesta_id, articulo_id)` impide citar el mismo artículo dos veces en una respuesta. El `RESTRICT` sobre el artículo es deliberado: no se borra un artículo que ya respaldó una respuesta, para no dejar el historial sin sus fuentes.

### `calificacion`

Valoración de una respuesta (RF09). **1:1** por `UNIQUE (respuesta_id)`.

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `INT UNSIGNED` | PK |
| `respuesta_id` | `INT UNSIGNED` | FK → `respuesta_ia.id`, **único**, `ON DELETE CASCADE` |
| `puntuacion` | `TINYINT UNSIGNED` | De 1 a 5 (`chk_calificacion_puntuacion`) |
| `comentario` | `VARCHAR(1000)` | opcional |

## Borrados en cascada y restricciones

Resumen de lo que pasa al borrar:

| Borras | Efecto |
|---|---|
| Un **incidente** | Se borran sus consultas IA, y en cadena sus respuestas, fuentes y calificaciones |
| Una **consulta** | Se borra su respuesta, y con ella sus fuentes y su calificación |
| Una **respuesta** | Se borran sus fuentes y su calificación |
| Una **categoría** o un **usuario** en uso | **Se bloquea** (`RESTRICT`) |
| Un **artículo** citado como fuente | **Se bloquea** (`RESTRICT`) |

La regla detrás: lo que es historial de la IA se va con su incidente, pero los catálogos y los artículos no se pueden borrar mientras algo dependa de ellos.

## Consistencia con el código

Los `ENUM` de MySQL y las constantes de JavaScript tienen que coincidir. La fuente de verdad en el código es `src/utils/constantes.js`:

| Constante | Refleja |
|---|---|
| `PRIORIDADES` | `incidente.prioridad` |
| `ESTADOS_INCIDENTE` / `LISTA_ESTADOS_INCIDENTE` | `incidente.estado` |
| `ESTADOS_CONSULTA` / `LISTA_ESTADOS_CONSULTA` | `consulta_ia.estado` |
| `TRANSICIONES_ESTADO` | Transiciones válidas (regla de aplicación, no de la base) |
| `ESTADOS_RESUELTOS` | Qué cuenta como resuelto en `/analytics` |
| `LIMITES_TEXTO`, `LIMITES_IA` | Longitudes y rangos que validan los DTO |

Si cambias un `ENUM` en el esquema, hay que cambiar su constante y añadir la migración correspondiente.

## Acceso desde la aplicación

- **Un solo pool** (`src/config/db.js`), con `connectionLimit` configurable.
- **`dateStrings: true`**: los `DATETIME` llegan como texto `YYYY-MM-DD HH:MM:SS`, sin convertirse a `Date`, para que no se desplacen por zona horaria.
- **`decimalNumbers: true`**: los `DECIMAL` llegan como número y no como cadena.
- **SSL opcional** con `DB_CA`.
- **Solo los repositorios** ejecutan SQL, y siempre con placeholders `?`.
