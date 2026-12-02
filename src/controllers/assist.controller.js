// Controladores de asistencia IA y su historial (RF04, RF05, RF08)
import * as history from '../services/history.service.js';
import { servicioAsistenciaIA } from '../services/aiAssist.service.js';

export async function listByIncident(req, res) {
  const result = await history.getAssistHistory(req.dto.id, { estado: req.dto.estado });
  res.json({ data: result.consultas, incidente_id: result.incidente_id, total: result.total });
}

export async function detail(req, res) {
  res.json({ data: await history.getConsulta(req.dto.id) });
}

export async function assistIncident(req, res, next) {
  try {
    const { id, ...consulta } = req.dto;
    const resultado = await servicioAsistenciaIA.asistirIncidente(id, consulta);
    res.status(200).json(resultado);
  } catch (error) {
    next(error);
  }
}

export async function semanticSearch(req, res, next) {
  try {
    const resultado = await servicioAsistenciaIA.buscarSemanticamente(req.dto);
    res.status(200).json(resultado);
  } catch (error) {
    next(error);
  }
}
