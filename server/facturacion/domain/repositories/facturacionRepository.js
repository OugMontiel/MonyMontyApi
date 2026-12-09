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
}

module.exports = new FacturacionRepository();
