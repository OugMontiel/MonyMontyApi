const {ObjectId} = require("mongodb");

const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");
const HttpError = require("../../../core/utils/HttpError");
const modelsError = require("../../../core/domain/models/modelsError.js");

class authModel {
  constructor() {
    // Crear una única instancia de conexión a la base de datos
    this.dbConnection = ConnectToDatabase;
  }
  // Obtener un usuario por su 'email'
  async getUserByEmail(Email) {
    try {
      const collection = this.dbConnection.db.collection("user");
      const emailNormalizado = typeof Email === "string" ? Email.trim().toLowerCase() : Email;
      const [res] = await collection
        .find(
          {email: emailNormalizado, deletedAt: null},
          {
            projection: {
              auditoria: 0,
              tokenRecuperacion: 0,
              tokenSesion: 0,
              createdAt: 0,
              deletedAt: 0,
              updatedAt: 0,
            },
          }
        )
        .toArray();
      return res;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError();
    }
  }
  async upDateUsuario(filtro, datosSet = {}, datosUnset = {}) {
    try {
      const collection = this.dbConnection.db.collection("user");
      const resultado = await collection.updateOne(filtro, {$set: datosSet, $unset: datosUnset});

      return {
        matched: resultado.matchedCount,
        modified: resultado.modifiedCount,
      };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError();
    }
  }
  async getUserFromToken(token) {
    try {
      const collection = this.dbConnection.db.collection("user");
      const [res] = await collection.find({tokenRecuperacion: token, deletedAt: null}).toArray();
      return res;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError();
    }
  }
  async getUserByIdAndSessionToken(userId, token) {
    try {
      const collection = this.dbConnection.db.collection("user");

      const [res] = await collection
        .find(
          {
            _id: new ObjectId(userId),
            tokenSesion: token,
            deletedAt: null,
          },
          {
            projection: {
              _id: 1,
              email: 1,
              estado: 1,
              suscripcion: 1,
              tokenSesion: 1,
            },
          }
        )
        .toArray();
      return res;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError();
    }
  }
}

module.exports = new authModel();
