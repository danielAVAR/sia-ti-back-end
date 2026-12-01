export default function notFound(req, res) {
  res.status(404).json({
    error: 'NotFoundError',
    code: 'ROUTE_NOT_FOUND',
    message: `La ruta ${req.method} ${req.originalUrl} no existe`,
  });
}
