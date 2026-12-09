const {ObjectId} = require("mongodb");
const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");

class PlanModel {
  constructor() {
    this.dbConnection = ConnectToDatabase;
  }

  async buscarPorId(id) {
    try {
      const collection = this.dbConnection.db.collection("planes");
      const planId = id instanceof ObjectId ? id : new ObjectId(id);
      return await collection.findOne({_id: planId, deletedAt: null});
    } catch (error) {
      console.error("ErrorModelo: buscarPorId plan", error);
      throw {
        status: 500,
        message: "Error al consultar el plan",
        metadata: {errorOriginal: error.message},
      };
    }
  }
}

module.exports = new PlanModel();
