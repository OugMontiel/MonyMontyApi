const {ObjectId} = require("mongodb");
const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");

class PlanModel {
  constructor() {
    this.dbConnection = ConnectToDatabase;
  }

  async buscarDisponibles() {
    try {
      const collection = this.dbConnection.db.collection("planes");

      return await collection
        .aggregate([
          {$match: {disponible: true, "ui.visibleEnRegistro": true, deletedAt: null}},
          {$sort: {"ui.orden": 1}},
          {
            $lookup: {
              from: "divisas",
              localField: "tarifas.precios.divisaId",
              foreignField: "_id",
              as: "_divisas",
            },
          },
          {
            $project: {
              _id: 1,
              codigo: 1,
              familia: 1,
              disponible: 1,
              esGratis: 1,
              diasPrueba: 1,
              tarifas: 1,
              limites: 1,
              ui: 1,
              _divisas: {
                _id: 1,
                codigoIso: 1,
                nombre: 1,
                simbolo: 1,
              },
            },
          },
        ])
        .toArray();
    } catch (error) {
      console.error("ErrorModelo: buscarDisponibles planes", error);
      throw {
        status: 500,
        message: "Error al obtener los planes",
        metadata: {errorOriginal: error.message},
      };
    }
  }

  async buscarPorId(id) {
    try {
      const collection = this.dbConnection.db.collection("planes");
      const planId = id instanceof ObjectId ? id : new ObjectId(id);
      return await collection.findOne({_id: planId});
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
