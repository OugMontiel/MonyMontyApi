const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");

class FacturacionModel {
  constructor() {
    this.dbConnection = ConnectToDatabase;
  }

  async crear(doc, {session} = {}) {
    try {
      const collection = this.dbConnection.db.collection("facturacion");
      const options = session ? {session} : {};
      return await collection.insertOne(doc, options);
    } catch (error) {
      console.error("ErrorModelo: crear facturacion", error);
      throw {
        status: 500,
        message: "Error al registrar la facturación",
        metadata: {errorOriginal: error.message},
      };
    }
  }
}

module.exports = new FacturacionModel();
