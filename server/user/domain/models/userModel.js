const {ObjectId} = require("mongodb");
const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");

class User {
  constructor() {
    // Crear una única instancia de conexión a la base de datos
    this.dbConnection = ConnectToDatabase;
  }
  async createUser(userData, {session} = {}) {
    try {
      const collection = this.dbConnection.db.collection("user");
      const options = session ? {session} : {};
      const res = await collection.insertOne(userData, options);
      return res;
    } catch (error) {
      if (error?.code === 11000) {
        throw error;
      }
      throw new Error(`Error al insertar usuario: ${error.message}`);
    }
  }
  async findById(id) {
    try {
      const collection = this.dbConnection.db.collection("user");
      return await collection.findOne({_id: new ObjectId(id), deletedAt: null});
    } catch (error) {
      throw new Error(`Error al Buscar usuario: ${error.message}`);
    }
  }
  async updateById(id, updateData) {
    try {
      const collection = this.dbConnection.db.collection("user");
      return await collection.updateOne({_id: new ObjectId(id), deletedAt: null}, {$set: updateData}, {upsert: false});
    } catch {
      throw new Error(JSON.stringify({status: 500, message: "Error updating user"}));
    }
  }
  async deleteUser(id, eliminadoPor = null) {
    try {
      const collection = this.dbConnection.db.collection("user");
      const now = new Date();
      const setData = {
        estado: "INACTIVO",
        tokenSesion: "",
        updatedAt: now,
        deletedAt: now,
      };
      if (eliminadoPor) {
        setData["auditoria.eliminadoPor"] = eliminadoPor;
      }
      return await collection.updateOne({_id: new ObjectId(id), deletedAt: null}, {$set: setData});
    } catch {
      throw new Error(JSON.stringify({status: 500, message: "Error deleting user"}));
    }
  }
  async findByEmail(email) {
    try {
      const collection = this.dbConnection.db.collection("user");
      return await collection.findOne({email, deletedAt: null});
    } catch (error) {
      throw new Error(`Error al Buscar usuario por email: ${error.message}`);
    }
  }
}

module.exports = User;
