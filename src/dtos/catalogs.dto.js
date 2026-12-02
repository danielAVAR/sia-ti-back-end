// Esquemas de validacion DTO para catalogos (usa validate.middleware.js)

export const listCatalogsDto = {
  search: {
    in: ['query'],
    optional: true,
    trim: true,
    isLength: { options: { max: 100 }, errorMessage: 'search no puede superar 100 caracteres' },
  },
  area: {
    in: ['query'],
    optional: true,
    trim: true,
    isLength: { options: { max: 100 }, errorMessage: 'area no puede superar 100 caracteres' },
  },
};

export function toCategoryDto(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion ?? null,
  };
}

export function toUserDto(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    correo: row.correo,
    area: row.area,
  };
}
