/**
 * Error HTTP estructurado compatible con error.middleware.js.
 */
export class AppError extends Error {
  constructor(status, message, name = 'ApplicationError') {
    super(message);
    this.name = name;
    this.status = status;
  }
}
