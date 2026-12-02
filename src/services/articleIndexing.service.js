import db from '../config/db.js';
import { configuracionIA } from '../config/ai.config.js';
import { crearClienteN8n } from '../integrations/n8n.client.js';
import { mapearArticuloAContrato } from '../integrations/n8n.mapper.js';
import { ErrorIntegracionN8n, ErrorSolicitudInvalidaN8n } from '../integrations/n8n.errors.js';

const CATEGORIA_POR_DEFECTO = 'General';
const TEXTO_NO_ESPECIFICADO = 'No especificado';

function textoNoVacio(valor, respaldo = TEXTO_NO_ESPECIFICADO) {
  return typeof valor === 'string' && valor.trim().length > 0 ? valor.trim() : respaldo;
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
      throw new ErrorSolicitudInvalidaN8n('El identificador del articulo debe ser un entero positivo');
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
      throw new ErrorIntegracionN8n(`No existe el articulo #${articleId} en la base de datos`, {
        status: 404,
        code: 'ARTICLE_NOT_FOUND',
      });
    }

    // Las sobreescrituras llegan validadas por indexArticleDto y ya usan las
    // claves del contrato (title, status, verified...), asi que se aplican
    // SOBRE el objeto ya mapeado. Mezclarlas antes no funciona: el mapper lee
    // las columnas en espanol (titulo, estado, verificado) y las ignoraria.
    const payload = { ...mapearArticuloAContrato(articulo), ...sobreescritura };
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
        const payload = mapearArticuloAContrato(articulo);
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
  clienteN8n: crearClienteN8n(configuracionIA),
  baseDatos: db,
});
