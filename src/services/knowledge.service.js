import { knowledgeRepository } from '../repositories/knowledge.repository.js';
import { toArticleDto } from '../dtos/knowledge.dto.js';
import { crearClienteN8n } from '../integrations/n8n.client.js';
import { mapearArticuloAContrato } from '../integrations/n8n.mapper.js';
import { AppError, BadRequestError, NotFoundError } from '../utils/errors.js';

export const ESTADOS_ARTICULO = Object.freeze({
  BORRADOR: 'BORRADOR',
  PUBLICADO: 'PUBLICADO',
  ARCHIVADO: 'ARCHIVADO',
});

export function isEligibleSource(article) {
  return Boolean(article?.activo) && Boolean(article?.verificado);
}

function resolveArticleStatus(activo, verificado) {
  if (!activo) return ESTADOS_ARTICULO.ARCHIVADO;
  return verificado ? ESTADOS_ARTICULO.PUBLICADO : ESTADOS_ARTICULO.BORRADOR;
}

export function createKnowledgeService(
  repository = knowledgeRepository,
  { clienteN8n, clientFactory = crearClienteN8n } = {}
) {
  async function requireArticle(id) {
    const existing = await repository.findById(id);
    if (!existing) throw new NotFoundError(`El articulo ${id} no existe`);
    return existing;
  }

  async function requireCategory(categoryId) {
    if (!(await repository.categoryExists(categoryId))) {
      throw new BadRequestError(`La categoria ${categoryId} no existe`);
    }
  }

  return {
    async listArticles({ search, category_id: categoryId, eligible } = {}) {
      const rows = await repository.findAll({ search, categoryId, onlyEligible: Boolean(eligible) });
      return rows.map(toArticleDto);
    },

    async listEligibleSources() {
      const rows = await repository.findAll({ onlyEligible: true });
      return rows.map(toArticleDto);
    },

    async getArticleById(id) {
      return toArticleDto(await requireArticle(id));
    },

    async createArticle(payload) {
      await requireCategory(payload.categoria_id);
      const created = await repository.create({
        titulo: payload.titulo,
        problema: payload.problema,
        sintomas: payload.sintomas,
        causa: payload.causa,
        solucion: payload.solucion,
        categoriaId: payload.categoria_id,
        estado: ESTADOS_ARTICULO.BORRADOR,
      });
      return toArticleDto(created);
    },

    async updateArticle(id, payload) {
      await requireArticle(id);
      await requireCategory(payload.categoria_id);
      const updated = await repository.update(id, {
        titulo: payload.titulo,
        problema: payload.problema,
        sintomas: payload.sintomas,
        causa: payload.causa,
        solucion: payload.solucion,
        categoriaId: payload.categoria_id,
      });
      return toArticleDto(updated);
    },

    async setArticleActive(id, activo) {
      const current = await requireArticle(id);
      const nextActive = Boolean(activo);
      const verificado = Boolean(current.verificado);
      const updated = await repository.updateFlags(id, {
        activo: nextActive,
        verificado,
        estado: resolveArticleStatus(nextActive, verificado),
      });
      return toArticleDto(updated);
    },

    async setArticleVerified(id, verificado) {
      const current = await requireArticle(id);
      const activo = Boolean(current.activo);
      const nextVerified = Boolean(verificado);
      const updated = await repository.updateFlags(id, {
        activo,
        verificado: nextVerified,
        estado: resolveArticleStatus(activo, nextVerified),
      });
      return toArticleDto(updated);
    },

    async triggerReindex() {
      // Se recorren todos los articulos en MySQL y se invoca uno por uno el cliente
      // oficial de n8n usando el mapper de contrato (enviando X-Webhook-Secret).
      const client = clienteN8n || clientFactory();
      const filas = await repository.findAll();
      const summary = {
        total: filas.length,
        eligible: 0,
        indexed: 0,
        unchanged: 0,
        removed: 0,
        failed: 0,
        detalles: [],
      };

      let firstError = null;
      for (const fila of filas) {
        if (isEligibleSource(fila)) summary.eligible += 1;
        const payload = mapearArticuloAContrato(fila);
        try {
          const result = await client.indexarArticulo(payload);
          if (result.status === 'indexed') summary.indexed += 1;
          else if (result.status === 'unchanged') summary.unchanged += 1;
          else if (result.status === 'removed') summary.removed += 1;
          summary.detalles.push({ articleId: payload.articleId, status: result.status });
        } catch (error) {
          summary.failed += 1;
          if (!firstError) firstError = error;
          summary.detalles.push({
            articleId: payload.articleId,
            status: 'error',
            code: error.code || 'INTERNAL_ERROR',
            message: error.message,
          });
        }
      }

      if (summary.total > 0 && summary.failed === summary.total) {
        if (firstError instanceof AppError) throw firstError;
        throw new AppError(502, 'No se pudo completar la reindexacion con n8n', { code: 'BAD_GATEWAY' });
      }

      return {
        message: `Reindexacion completada: ${summary.indexed} indexados, ${summary.unchanged} sin cambios, ${summary.removed} retirados, ${summary.failed} errores.`,
        data: summary,
      };
    },
  };
}

export const knowledgeService = createKnowledgeService();
