const facturacionModel = require("../models/facturacionModel");

class FacturacionRepository {
  constructor() {
    this.facturacionModel = facturacionModel;
  }

  async crear(doc, options = {}) {
    try {
      return await this.facturacionModel.crear(doc, options);
    } catch (error) {
      console.error("Error en repositorio - crear facturacion:", error);
      throw {
        status: 500,
        message: "Error al guardar la facturación en la base de datos",
      };
    }
  }

  async obtenerUltimaPagadaPorUsuario(usuarioId) {
    try {
      return await this.facturacionModel.buscarUltimaPagadaPorUsuario(usuarioId);
    } catch (error) {
      console.error("Error en repositorio - obtener ultima facturacion del usuario:", error);
      throw {
        status: 500,
        message: "Error al consultar la facturación de la base de datos",
      };
    }
  }
}

module.exports = new FacturacionRepository();
