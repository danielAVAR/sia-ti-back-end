export const ESTADOS_CONSULTA = Object.freeze({
  PENDIENTE: 'Pendiente',
  RESPONDIDA: 'Respondida',
  SIN_RESULTADOS: 'Sin resultados',
  ERROR: 'Error',
});

export class ConsultaIaRepositorio {
  #db;

  constructor(db) {
    this.#db = db;
  }

  async crearConsulta({ incidenteId, pregunta, estado = ESTADOS_CONSULTA.PENDIENTE }) {
    const [resultado] = await this.#db.execute(
      'INSERT INTO consulta_ia (incidente_id, pregunta, estado) VALUES (?, ?, ?)',
      [incidenteId, pregunta, estado]
    );
    return resultado.insertId;
  }

  async actualizarEstadoConsulta(consultaId, estado) {
    await this.#db.execute(
      'UPDATE consulta_ia SET estado = ? WHERE id = ?',
      [estado, consultaId]
    );
  }

  async guardarRespuesta({ consultaId, respuesta }) {
    const [resultado] = await this.#db.execute(
      'INSERT INTO respuesta_ia (consulta_id, respuesta) VALUES (?, ?)',
      [consultaId, respuesta]
    );
    return resultado.insertId;
  }

  async guardarFuentes(respuestaId, fuentes) {
    if (!Array.isArray(fuentes) || fuentes.length === 0) return;

    const sql = 'INSERT INTO fuente_respuesta (respuesta_id, articulo_id, similitud) VALUES (?, ?, ?)';
    for (const fuente of fuentes) {
      await this.#db.execute(sql, [respuestaId, fuente.articleId, fuente.similarity]);
    }
  }

  async obtenerArticulosValidosPorIds(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return [];

    const marcadores = ids.map(() => '?').join(', ');
    const sql = `
      SELECT id, titulo
      FROM articulo_conocimiento
      WHERE id IN (${marcadores})
        AND estado IN ('PUBLICADO', 'active', 'ACTIVO')
        AND verificado = 1
    `;
    const [filas] = await this.#db.execute(sql, ids);
    return filas;
  }

  async obtenerHistorialPorIncidente(incidenteId) {
    const sql = `
      SELECT
        c.id AS consultaId,
        c.incidente_id AS incidenteId,
        c.pregunta,
        c.fecha,
        c.estado,
        r.id AS respuestaId,
        r.respuesta,
        cal.puntuacion AS calificacion,
        cal.comentario
      FROM consulta_ia c
      LEFT JOIN respuesta_ia r ON r.consulta_id = c.id
      LEFT JOIN calificacion cal ON cal.respuesta_id = r.id
      WHERE c.incidente_id = ?
      ORDER BY c.fecha DESC
    `;
    const [consultas] = await this.#db.execute(sql, [incidenteId]);
    return consultas;
  }
}
