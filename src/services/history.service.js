// Historial de consultas IA (RF08) - parte servidor.
//
// Flujo previsto para el endpoint de asistencia (routes/assist.*, con L):
//
//   const consulta = await history.registerConsulta(incidenteId, pregunta);   // PENDIENTE
//   try {
//     const r = await llamarWebhookN8n(...);                                   // contrato D-09
//     await history.completeConsulta(consulta.id, { respuesta: r.respuesta, fuentes: r.fuentes });
//     // -> RESPONDIDA, o SIN_RESULTADOS si no hay fuentes
//   } catch (e) {
//     await history.failConsulta(consulta.id, e);                             // ERROR
//   }
//
import * as repo from '../repositories/history.repository.js';
import { ESTADOS_CONSULTA, LIMITES_TEXTO } from '../utils/constantes.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

async function assertIncidente(incidenteId) {
  if (!(await repo.incidenteExists(incidenteId))) {
    throw new NotFoundError(`El incidente ${incidenteId} no existe`);
  }
}

function assertFinished(result, consultaId) {
  if (!result.found) throw new NotFoundError(`La consulta ${consultaId} no existe`);
  if (!result.ok) {
    throw new ConflictError(`La consulta ${consultaId} ya fue procesada (estado ${result.actual})`, {
      code: 'CONSULTA_FINALIZADA',
    });
  }
}

function normalizeFuentes(fuentes) {
  if (fuentes == null) return [];
  if (!Array.isArray(fuentes)) throw new BadRequestError('fuentes debe ser un arreglo');
  const vistos = new Set();
  return fuentes
    .map((f, i) => {
      const articulo_id = Number(f?.articulo_id);
      const similitud = Number(f?.similitud);
      if (!Number.isInteger(articulo_id) || articulo_id < 1) {
        throw new BadRequestError(`fuentes[${i}].articulo_id debe ser un entero positivo`);
      }
      if (!Number.isFinite(similitud) || similitud < 0 || similitud > 1) {
        throw new BadRequestError(`fuentes[${i}].similitud debe estar entre 0 y 1`);
      }
      return { articulo_id, similitud: Math.round(similitud * 10000) / 10000 };
    })
    .filter((f) => (vistos.has(f.articulo_id) ? false : vistos.add(f.articulo_id)));
}

// GET /api/incidents/:id/assists
export async function getAssistHistory(incidenteId, { estado } = {}) {
  await assertIncidente(incidenteId);
  const consultas = await repo.findByIncident(incidenteId, { estado });
  return { incidente_id: incidenteId, total: consultas.length, consultas };
}

// GET /api/assists/:id
export async function getConsulta(consultaId) {
  const consulta = await repo.findById(consultaId);
  if (!consulta) throw new NotFoundError(`La consulta ${consultaId} no existe`);
  return consulta;
}

// Crea la consulta en estado PENDIENTE (antes de llamar a n8n)
export async function registerConsulta(incidenteId, pregunta) {
  const texto = typeof pregunta === 'string' ? pregunta.trim() : '';
  if (!texto) throw new BadRequestError('La pregunta no puede estar vacia');
  await assertIncidente(incidenteId);
  const id = await repo.createConsulta(incidenteId, texto);
  return repo.findById(id);
}

// n8n respondio. Sin fuentes = SIN_RESULTADOS (no hubo articulos sobre el umbral)
export async function completeConsulta(consultaId, { respuesta, fuentes } = {}) {
  const lista = normalizeFuentes(fuentes);
  const texto = typeof respuesta === 'string' ? respuesta.trim() : '';
  const estado = lista.length > 0 && texto ? ESTADOS_CONSULTA.RESPONDIDA : ESTADOS_CONSULTA.SIN_RESULTADOS;

  if (lista.length > 0 && !texto) {
    throw new BadRequestError('Hay fuentes pero la respuesta esta vacia');
  }

  const result = await repo.finishConsulta(consultaId, { estado, respuesta: texto || null, fuentes: lista });
  assertFinished(result, consultaId);
  return repo.findById(consultaId);
}

// Fallo de n8n / embeddings / Gemini (prueba 8): la consulta queda en ERROR
export async function failConsulta(consultaId, error) {
  const raw = error instanceof Error ? error.message : String(error || 'Error desconocido');
  const mensajeError = raw.slice(0, LIMITES_TEXTO.MENSAJE_ERROR);
  const result = await repo.finishConsulta(consultaId, { estado: ESTADOS_CONSULTA.ERROR, mensajeError });
  assertFinished(result, consultaId);
  return repo.findById(consultaId);
}
