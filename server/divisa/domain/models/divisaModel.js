const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");

class DivisaModel {
  constructor() {
    this.dbConnection = ConnectToDatabase;
  }

  async buscarTodos() {
    try {
      const collection = this.dbConnection.db.collection("divisas");
      const divisas = await collection
        .aggregate([
          {
            $project: {
              _id: 1,
              id: "$_id", // Keeping 'id' for compatibility if needed, but 'value' is main
              value: "$_id",
              label: {
                $concat: ["$tipo", " - ", "$codigoIso", " - ", "$nombre"],
              },
            },
          },
        ])
        .toArray();
      return divisas;
    } catch (error) {
      console.error("ErrorModelo: buscarTodos divisas", error);
      throw {
        status: 500,
        message: "Error al obtener las divisas",
        metadata: {errorOriginal: error.message},
      };
    }
  }

  async buscarPorCodigoIso(codigoIso) {
    try {
      const collection = this.dbConnection.db.collection("divisas");
      return await collection.findOne({codigoIso, deletedAt: null});
    } catch (error) {
      console.error("ErrorModelo: buscarPorCodigoIso divisa", error);
      throw {
        status: 500,
        message: "Error al buscar la divisa por código ISO",
        metadata: {errorOriginal: error.message},
      };
    }
  }
}

module.exports = new DivisaModel();
