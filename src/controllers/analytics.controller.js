// Controladores de /api/analytics. Separan filtros de opciones y delegan.
import * as service from '../services/analytics.service.js';

const filtros = ({ fecha_desde, fecha_hasta, categoria_id, prioridad }) =>
  Object.fromEntries(Object.entries({ fecha_desde, fecha_hasta, categoria_id, prioridad }).filter(([, v]) => v !== undefined));

export const summary = async (req, res) => res.json({ data: await service.summary(filtros(req.dto), req.dto.granularidad) });
export const total = async (req, res) => res.json({ data: await service.total(filtros(req.dto)) });
export const byCategory = async (req, res) => res.json({ data: await service.byCategory(filtros(req.dto)) });
export const trend = async (req, res) => {
  const granularidad = req.dto.granularidad || 'semana';
  res.json({ data: await service.trend(filtros(req.dto), granularidad), granularidad });
};
export const resolutionRate = async (req, res) => res.json({ data: await service.resolutionRate(filtros(req.dto)) });
export const avgResolutionTime = async (req, res) => res.json({ data: await service.avgResolutionTime(filtros(req.dto)) });
export const topCategory = async (req, res) => res.json({ data: await service.topCategory(filtros(req.dto)) });
export const byPriority = async (req, res) => res.json({ data: await service.byPriority(filtros(req.dto)) });
