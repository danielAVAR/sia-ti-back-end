# Datos iniciales (semilla)

| Archivo | Contenido | Dueño |
|---|---|---|
| `01_usuarios.sql` | 15 usuarios solicitantes de 7 áreas (ids 1–15) | D |
| `02_categorias.sql` | 7 categorías de incidentes (ids 1–7) | D |
| `03_*.sql` | Artículos de la base de conocimiento | L |
| `04_incidentes.sql` | 160 incidentes sintéticos (**generado**) | D |

## Orden de carga

```bash
mysql -u root -p < sql/schema.sql
mysql -u root -p < sql/seed/01_usuarios.sql
mysql -u root -p < sql/seed/02_categorias.sql
mysql -u root -p < sql/seed/04_incidentes.sql
```

Todos usan `INSERT IGNORE` con ids fijos, así que pueden ejecutarse más de una vez sin duplicar datos.

## Generador de incidentes

`04_incidentes.sql` no se edita a mano. Se regenera con:

```bash
npm run seed:generate
# o con parámetros
node scripts/generate-incidents-seed.js --count 200 --seed 7 --start 2026-01-01 --end 2026-06-30
```

| Parámetro | Por defecto | Descripción |
|---|---|---|
| `--count` | 160 | Cantidad de incidentes (mínimo 150) |
| `--seed` | 2026 | Semilla del generador pseudoaleatorio |
| `--start` | 2026-06-01 | Primer día del periodo |
| `--end` | 2026-11-30 | "Hoy" de la simulación: nada se resuelve después |
| `--out` | sql/seed/04_incidentes.sql | Archivo de salida |

El generador es **reproducible**: usa un PRNG con semilla (mulberry32) y no lee el reloj, así que la misma semilla y los mismos parámetros producen siempre el mismo archivo. Eso permite comparar los resultados de `/api/analytics` contra el SQL directo (pruebas 4 y 5).

## Cómo se generan los datos

- **Fechas de creación:** se reparten en el periodo con una densidad que crece de forma lineal (el final del periodo tiene el doble de incidentes que el inicio), así la tendencia semanal muestra un alza. El 85 % cae en días hábiles, en horario de 07:00 a 18:59.
- **Categorías:** con pesos distintos. Conectividad es la más frecuente, para que la consulta de "categoría más recurrente" tenga un resultado claro.
- **Pico:** se agregan 12 incidentes de Conectividad (ALTA/CRÍTICA) en la semana del **14-sep-2026**, que simulan una caída de red. Este pico debe verse en la tendencia semanal.
- **Prioridad:** BAJA 25 %, MEDIA 40 %, ALTA 25 %, CRÍTICA 10 %.
- **Tiempo de resolución:** depende de la prioridad (CRÍTICA 0,5–8 h · ALTA 2–24 h · MEDIA 6–72 h · BAJA 24–168 h) multiplicado por un factor de categoría (Hardware ×1,6, Servicios ×1,4, Aplicaciones ×1,2, Accesos ×0,4…).
- **Estado:** cuanto más antiguo es el incidente, más probable es que esté resuelto. Los resueltos hace más de 7 días pueden estar CERRADO. Los no resueltos quedan ABIERTO o EN_PROGRESO.
- **Coherencia (se verifica al generar):** solo RESUELTO/CERRADO tienen `fecha_resolucion`. Siempre se cumple `fecha_resolucion >= fecha_creacion`, ninguna fecha pasa de `--end` y `fecha_actualizacion` nunca es anterior a la creación.

El encabezado de `04_incidentes.sql` incluye el resumen de la distribución generada (por categoría, prioridad y estado).
