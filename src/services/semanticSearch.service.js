import { validarSolicitudBusqueda } from '../dtos/assist.dto.js';

export class ServicioBusquedaSemantica {
  #clienteN8n;
  #configuracion;

  constructor({ clienteN8n, configuracion }) {
    this.#clienteN8n = clienteN8n;
    this.#configuracion = configuracion;
  }

  async buscar(cuerpoSolicitud) {
    const payload = validarSolicitudBusqueda(cuerpoSolicitud, this.#configuracion);
    const respuesta = await this.#clienteN8n.buscarSemanticamente(payload);

    if (respuesta.status === 'no_results' || !Array.isArray(respuesta.results) || respuesta.results.length === 0) {
      return { status: 'no_results', results: [] };
    }

    return {
      status: 'ok',
      results: respuesta.results,
    };
  }
}
