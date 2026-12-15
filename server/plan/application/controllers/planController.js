const planService = require("../services/planService");
const handleError = require("../../../core/application/controllers/handleError.js");

class PlanController {
  constructor() {
    this.planService = planService;
  }

  async obtenerPlanes(req, res) {
    try {
      const divisa = req.query.divisa ? req.query.divisa.trim().toUpperCase() : undefined;
      const planes = await this.planService.obtenerPlanes({divisa});

      res.status(200).json({
        success: true,
        message: "Planes obtenidos exitosamente",
        data: planes,
      });
    } catch (error) {
      handleError(res, error);
    }
  }
}

module.exports = new PlanController();
