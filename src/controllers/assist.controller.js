// Controladores del historial de consultas IA (RF08)
import * as history from '../services/history.service.js';

export async function listByIncident(req, res) {
  const result = await history.getAssistHistory(req.dto.id, { estado: req.dto.estado });
  res.json({ data: result.consultas, incidente_id: result.incidente_id, total: result.total });
}

export async function detail(req, res) {
  res.json({ data: await history.getConsulta(req.dto.id) });
}
