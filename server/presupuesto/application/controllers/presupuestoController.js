const presupuestoService = require("../services/presupuestoService");
const handleError = require("../../../core/application/controllers/handleError.js");

class PresupuestoController {
  constructor() {
    this.presupuestoService = presupuestoService;
  }

  async obtenerEstado(req, res) {
    try {
      const {_id} = req.session.usuario;
      const estado = await this.presupuestoService.obtenerEstado(_id, req.body);

      res.status(200).json({
        success: true,
        message: "Estado del presupuesto obtenido exitosamente",
        data: estado,
      });
    } catch (error) {
      handleError(res, error);
    }
  }

  async guardarLimite(req, res) {
    try {
      const presupuesto = await this.presupuestoService.guardarLimite(req.session.usuario, req.body);

      res.status(200).json({
        success: true,
        message: "Presupuesto guardado exitosamente",
        data: presupuesto,
      });
    } catch (error) {
      handleError(res, error);
    }
  }
}

module.exports = new PresupuestoController();
