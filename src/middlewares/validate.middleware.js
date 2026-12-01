import { checkSchema, matchedData, validationResult } from 'express-validator';
import { ValidationError } from '../utils/errors.js';

/**
 * validate(schema) -> middlewares que validan la peticion contra un DTO
 * (esquema de express-validator, ver src/dtos/*).
 *
 * Si todo es valido deja los datos limpios y convertidos en `req.dto`
 * (solo los campos declarados en el DTO). En Express 5 req.query es de solo
 * lectura, por eso los controladores deben leer siempre de req.dto.
 *
 * @param {import('express-validator').Schema} schema
 * @param {Array<'body'|'query'|'params'>} [locations] ubicaciones por defecto del esquema
 */
export function validate(schema, locations) {
  return [
    checkSchema(schema, locations),
    (req, res, next) => {
      const result = validationResult(req);
      if (!result.isEmpty()) {
        const details = result.array({ onlyFirstError: true }).map((err) => ({
          campo: err.path,
          ubicacion: err.location,
          mensaje: err.msg,
        }));
        return next(new ValidationError(details));
      }
      req.dto = matchedData(req, { onlyValidData: true, includeOptionals: false });
      return next();
    },
  ];
}

export default validate;
