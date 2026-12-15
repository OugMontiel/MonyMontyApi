const {ObjectId} = require("mongodb");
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

  async buscarUltimaPagadaPorUsuario(usuarioId) {
    try {
      const collection = this.dbConnection.db.collection("facturacion");
      const userObjectId = usuarioId instanceof ObjectId ? usuarioId : new ObjectId(usuarioId);
      return await collection.findOne(
        {usuarioId: userObjectId, estado: "PAGADO", deletedAt: null},
        {sort: {periodoFin: -1, createdAt: -1}}
      );
    } catch (error) {
      console.error("ErrorModelo: buscarUltimaPagadaPorUsuario facturacion", error);
      throw {
        status: 500,
        message: "Error al consultar la facturación del usuario",
        metadata: {errorOriginal: error.message},
      };
    }
  }
}

module.exports = new FacturacionModel();
