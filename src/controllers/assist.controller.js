export class ControladorAsistencia {
  #servicioRag;
  #servicioBusqueda;

  constructor({ servicioRag, servicioBusqueda }) {
    this.#servicioRag = servicioRag;
    this.#servicioBusqueda = servicioBusqueda;
  }

  asistirIncidente = async (req, res, next) => {
    try {
      const resultado = await this.#servicioRag.asistirIncidente(req.params.id, req.body);
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  obtenerHistorial = async (req, res, next) => {
    try {
      const historial = await this.#servicioRag.obtenerHistorial(req.params.id);
      res.status(200).json({ status: 'ok', results: historial });
    } catch (error) {
      next(error);
    }
  };

  buscarSemanticamente = async (req, res, next) => {
    try {
      const resultado = await this.#servicioBusqueda.buscar(req.body);
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };
}
