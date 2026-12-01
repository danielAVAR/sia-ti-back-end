import db from '../config/db.js';
import { configuracionIA } from '../config/ai.config.js';
import { ClienteN8n } from '../integrations/n8n.client.js';
import { ErrorBaseIA, ErrorSolicitudInvalida } from '../utils/ai.errors.js';

const CATEGORIA_POR_DEFECTO = 'General';
const TEXTO_NO_ESPECIFICADO = 'No especificado';

function aBooleano(valor) {
  return valor === true || valor === 1 || valor === '1' || valor === 'true';
}

function textoNoVacio(valor, respaldo = TEXTO_NO_ESPECIFICADO) {
  return typeof valor === 'string' && valor.trim().length > 0 ? valor.trim() : respaldo;
}

export function mapearArticuloAWebhook(registro) {
  const articleId = Number(registro.id ?? registro.articleId);
  if (!Number.isInteger(articleId) || articleId <= 0) {
    throw new ErrorSolicitudInvalida('El identificador del articulo debe ser un entero positivo');
  }

  const tieneActivo = registro.activo !== undefined || registro.is_active !== undefined || registro.active !== undefined;
  const esActivo = tieneActivo
    ? aBooleano(registro.activo ?? registro.is_active ?? registro.active)
    : registro.estado === 'PUBLICADO' || registro.status === 'active';

  const tieneVerificado = registro.verificado !== undefined || registro.is_verified !== undefined || registro.verified !== undefined;
  const esVerificado = tieneVerificado
    ? aBooleano(registro.verificado ?? registro.is_verified ?? registro.verified)
    : registro.estado === 'PUBLICADO';

  return {
    articleId,
    title: textoNoVacio(registro.titulo ?? registro.title, ''),
    category: textoNoVacio(registro.categoria ?? registro.category ?? registro.categoria_nombre, CATEGORIA_POR_DEFECTO),
    problem: textoNoVacio(registro.problema ?? registro.problem, ''),
    symptoms: textoNoVacio(registro.sintomas ?? registro.symptoms),
    cause: textoNoVacio(registro.causa ?? registro.cause),
    solution: textoNoVacio(registro.solucion ?? registro.solution, ''),
    status: esActivo ? 'active' : 'inactive',
    verified: esVerificado,
  };
}

export class ServicioIndexacionArticulos {
  #clienteN8n;
  #db;

  constructor({ clienteN8n, baseDatos }) {
    this.#clienteN8n = clienteN8n;
    this.#db = baseDatos;
  }

  async indexarPorId(parametroId, sobreescritura = {}) {
    const articleId = Number(parametroId);
    if (!Number.isInteger(articleId) || articleId <= 0) {
      throw new ErrorSolicitudInvalida('El identificador del articulo debe ser un entero positivo');
    }

    const [filas] = await this.#db.execute(
      'SELECT * FROM articulo_conocimiento WHERE id = ? LIMIT 1',
      [articleId]
    );
    const articulo = filas[0] || null;

    if (!articulo) {
      if (sobreescritura.status === 'inactive') {
        return this.#clienteN8n.indexarArticulo({
          articleId,
          title: textoNoVacio(sobreescritura.title, `Articulo #${articleId}`),
          category: CATEGORIA_POR_DEFECTO,
          problem: TEXTO_NO_ESPECIFICADO,
          symptoms: TEXTO_NO_ESPECIFICADO,
          cause: TEXTO_NO_ESPECIFICADO,
          solution: TEXTO_NO_ESPECIFICADO,
          status: 'inactive',
          verified: false,
        });
      }
      throw new ErrorBaseIA(`No existe el articulo #${articleId} en la base de datos`, {
        statusCode: 404,
        code: 'ARTICLE_NOT_FOUND',
      });
    }

    const payload = mapearArticuloAWebhook({ ...articulo, ...sobreescritura });
    return this.#clienteN8n.indexarArticulo(payload);
  }

  async reindexarTodos() {
    const [articulos] = await this.#db.execute(
      'SELECT * FROM articulo_conocimiento ORDER BY id ASC'
    );
    const resumen = {
      total: articulos.length,
      indexed: 0,
      unchanged: 0,
      removed: 0,
      failed: 0,
      detalles: [],
    };

    for (const articulo of articulos) {
      try {
        const payload = mapearArticuloAWebhook(articulo);
        const resultado = await this.#clienteN8n.indexarArticulo(payload);
        if (resultado.status === 'indexed') resumen.indexed += 1;
        else if (resultado.status === 'unchanged') resumen.unchanged += 1;
        else if (resultado.status === 'removed') resumen.removed += 1;
        resumen.detalles.push({ articleId: payload.articleId, status: resultado.status });
      } catch (error) {
        resumen.failed += 1;
        resumen.detalles.push({
          articleId: articulo.id,
          status: 'error',
          code: error.code || 'INTERNAL_ERROR',
          message: error.message,
        });
      }
    }

    return resumen;
  }
}

export const servicioIndexacionArticulos = new ServicioIndexacionArticulos({
  clienteN8n: new ClienteN8n(configuracionIA),
  baseDatos: db,
});
