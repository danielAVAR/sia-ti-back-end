// Controladores HTTP de incidentes: leen req.dto (validado) y delegan en el servicio.
import * as service from '../services/incidents.service.js';

export async function create(req, res) {
  const incidente = await service.createIncident(req.dto);
  res.status(201).location(`/api/incidents/${incidente.id}`).json({ data: incidente });
}

export async function list(req, res) {
  const result = await service.listIncidents(req.dto);
  res.json(result);
}

export async function detail(req, res) {
  const incidente = await service.getIncident(req.dto.id);
  res.json({ data: incidente });
}

export async function updateEstado(req, res) {
  const incidente = await service.changeEstado(req.dto.id, req.dto.estado);
  res.json({ data: incidente });
}
