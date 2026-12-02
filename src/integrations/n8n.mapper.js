const CATEGORIA_POR_DEFECTO = 'General';

function limpiarTexto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function convertirEstado(estado) {
  if (typeof estado !== 'string') return 'inactive';
  const normalizado = estado.trim().toUpperCase();
  return normalizado === 'PUBLICADO' || normalizado === 'ACTIVE' || normalizado === 'ACTIVO'
    ? 'active'
    : 'inactive';
}

function convertirBooleano(valor) {
  return valor === true || valor === 1 || valor === '1' || valor === 'true';
}

/**
 * Convierte una fila de la tabla `articulo_conocimiento` (sql/schema.sql)
 * al cuerpo JSON esperado por el webhook `POST /index-article`.
 *
 * Mapeo de columnas:
 * - id           -> articleId
 * - titulo       -> title
 * - categoria / categoria_nombre (si viene de JOIN con categoria) -> category
 * - problema     -> problem
 * - sintomas     -> symptoms
 * - causa        -> cause
 * - solucion     -> solution
 * - estado       -> status ('PUBLICADO' -> 'active'; 'BORRADOR'/'ARCHIVADO' -> 'inactive')
 * - verificado   -> verified (columna booleana esperada en articulo_conocimiento)
 */
export function mapearArticuloAContrato(fila) {
  return {
    articleId: Number(fila.id),
    title: limpiarTexto(fila.titulo),
    category: limpiarTexto(fila.categoria_nombre ?? fila.categoria) || CATEGORIA_POR_DEFECTO,
    problem: limpiarTexto(fila.problema),
    symptoms: limpiarTexto(fila.sintomas),
    cause: limpiarTexto(fila.causa),
    solution: limpiarTexto(fila.solucion),
    status: convertirEstado(fila.estado),
    verified: convertirBooleano(fila.verificado),
  };
}
