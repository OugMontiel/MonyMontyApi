const divisaModel = require("../models/divisaModel");

class DivisaRepository {
  constructor() {
    this.divisaModel = divisaModel;
  }

  async obtenerTodos() {
    try {
      return await this.divisaModel.buscarTodos();
    } catch (error) {
      console.error("Error en repositorio - obtener todas las divisas:", error);
      throw {
        status: 500,
        message: "Error al obtener las divisas de la base de datos",
      };
    }
  }

  async obtenerPorCodigoIso(codigoIso) {
    try {
      return await this.divisaModel.buscarPorCodigoIso(codigoIso);
    } catch (error) {
      console.error("Error en repositorio - obtener divisa por código ISO:", error);
      throw {
        status: 500,
        message: "Error al obtener la divisa de la base de datos",
      };
    }
  }
}

module.exports = new DivisaRepository();
