export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number(error.status || error.statusCode) || 500;
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : error.name || 'Request Error',
    message: status >= 500 ? 'An unexpected error occurred' : error.message,
  });
}
