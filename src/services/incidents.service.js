// Reglas de negocio de incidentes (RF01)
import * as repo from '../repositories/incidents.repository.js';
import { PAGINACION, TRANSICIONES_ESTADO } from '../utils/constantes.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';

export function canTransition(actual, nuevo) {
  if (actual === nuevo) {
    return { ok: false, reason: `El incidente ya esta en estado ${actual}` };
  }
  const permitidos = TRANSICIONES_ESTADO[actual] || [];
  if (!permitidos.includes(nuevo)) {
    return {
      ok: false,
      reason:
        permitidos.length === 0
          ? `Un incidente ${actual} no puede cambiar de estado`
          : `No se puede pasar de ${actual} a ${nuevo}. Permitidos: ${permitidos.join(', ')}`,
    };
  }
  return { ok: true };
}

export async function createIncident(data) {
  const [categoriaOk, usuarioOk] = await Promise.all([
    repo.categoriaExists(data.categoria_id),
    repo.usuarioExists(data.usuario_id),
  ]);
  if (!categoriaOk) throw new BadRequestError(`La categoria ${data.categoria_id} no existe`, { code: 'INVALID_REFERENCE' });
  if (!usuarioOk) throw new BadRequestError(`El usuario ${data.usuario_id} no existe`, { code: 'INVALID_REFERENCE' });

  const id = await repo.create(data);
  return repo.findById(id);
}

export async function listIncidents(query) {
  const page = query.page || PAGINACION.PAGINA_DEFECTO;
  const limit = query.limit || PAGINACION.LIMITE_DEFECTO;
  const offset = (page - 1) * limit;

  const { rows, total } = await repo.findAll(query, { limit, offset, orden: query.orden });

  return {
    data: rows,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getIncident(id) {
  const incidente = await repo.findById(id);
  if (!incidente) throw new NotFoundError(`El incidente ${id} no existe`);
  return incidente;
}

export async function changeEstado(id, estado) {
  const result = await repo.updateEstado(id, estado, canTransition);
  if (!result.found) throw new NotFoundError(`El incidente ${id} no existe`);
  if (!result.ok) {
    throw new ConflictError(result.reason, { code: 'INVALID_TRANSITION', details: { actual: result.actual, solicitado: estado } });
  }
  return repo.findById(id);
}
