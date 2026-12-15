// Contiene la interfaz para interactuar con la base de datos o cualquier otro tipo de almacenamiento de datos.
const UserModelo = require("../models/userModel");
const HttpError = require("../../../core/utils/HttpError");

class UserRepository {
  constructor() {
    this.insUserModelo = new UserModelo();
  }
  async createUser(userData, options = {}) {
    try {
      return await this.insUserModelo.createUser(userData, options);
    } catch (error) {
      if (error?.code === 11000) {
        throw error;
      }
      throw new HttpError(500, "Error al guardar el usuario");
    }
  }
  async getById(id) {
    try {
      const user = await this.insUserModelo.findById(id);
      if (!user) return null;

      return {
        _id: user._id,
        nombre: user.nombre,
        apellido: user.apellido,
        genero: user.genero,
        email: user.email,
        avatar: user.avatar,
        estado: user.estado,
        suscripcion: user.suscripcion || null,
      };
    } catch {
      throw new Error(JSON.stringify({status: 400, message: "Error retrieving user"}));
    }
  }
  async updateById(id, updateData) {
    try {
      return await this.insUserModelo.updateById(id, updateData);
    } catch {
      throw new Error(JSON.stringify({status: 500, message: "Error updating user"}));
    }
  }
  async deleteUser(id, eliminadoPor = null) {
    try {
      return await this.insUserModelo.deleteUser(id, eliminadoPor);
    } catch (error) {
      console.error("Error:", error);
      throw new Error(JSON.stringify({status: 404, message: "Error deleting user"}));
    }
  }
  async getByEmail(email) {
    try {
      return await this.insUserModelo.findByEmail(email);
    } catch {
      throw new Error(JSON.stringify({status: 400, message: "Error retrieving user by email"}));
    }
  }
}

module.exports = UserRepository;
