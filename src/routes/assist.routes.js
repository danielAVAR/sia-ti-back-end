import { Router } from 'express';
import db from '../config/db.js';
import { configuracionIA } from '../config/ai.config.js';
import { ClienteN8n } from '../integrations/n8n.client.js';
import { ConsultaIaRepositorio } from '../repositories/consultaIa.repository.js';
import { ServicioBusquedaSemantica } from '../services/semanticSearch.service.js';
import { ServicioRag } from '../services/rag.service.js';
import { ControladorAsistencia } from '../controllers/assist.controller.js';

export function crearRutasAsistencia({ controlador }) {
  const router = Router();

  router.post('/incidents/:id/assist', controlador.asistirIncidente);
  router.get('/incidents/:id/assist/history', controlador.obtenerHistorial);
  router.post('/search/semantic', controlador.buscarSemanticamente);

  return router;
}

const clienteN8n = new ClienteN8n(configuracionIA);
const repositorio = new ConsultaIaRepositorio(db);
const servicioBusqueda = new ServicioBusquedaSemantica({
  clienteN8n,
  configuracion: configuracionIA,
});
const servicioRag = new ServicioRag({
  clienteN8n,
  repositorio,
  configuracion: configuracionIA,
});
const controlador = new ControladorAsistencia({
  servicioRag,
  servicioBusqueda,
});

export default crearRutasAsistencia({ controlador });
