const planModel = require("../models/planModel");

class PlanRepository {
  constructor() {
    this.planModel = planModel;
  }

  async obtenerDisponibles() {
    try {
      return await this.planModel.buscarDisponibles();
    } catch (error) {
      console.error("Error en repositorio - obtener planes disponibles:", error);
      throw {
        status: 500,
        message: "Error al obtener los planes de la base de datos",
      };
    }
  }

  async obtenerPorId(id) {
    try {
      return await this.planModel.buscarPorId(id);
    } catch (error) {
      console.error("Error en repositorio - obtener plan por id:", error);
      throw {
        status: 500,
        message: "Error al obtener el plan de la base de datos",
      };
    }
  }
}

module.exports = new PlanRepository();
