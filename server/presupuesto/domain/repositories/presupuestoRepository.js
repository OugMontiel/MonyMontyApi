const presupuestoModel = require("../models/presupuestoModel");
const HttpError = require("../../../core/utils/HttpError");
const RepositoryError = require("../../../core/domain/Repository/RepositoryError");

class PresupuestoRepository {
  constructor() {
    this.presupuestoModel = presupuestoModel;
  }

  async buscarLimites(usuarioId) {
    try {
      return await this.presupuestoModel.buscarLimites(usuarioId);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new RepositoryError("Error al obtener los presupuestos de la base de datos");
    }
  }

  async gastosPorCategoria(usuarioId, fechaInicio, fechaFin) {
    try {
      return await this.presupuestoModel.gastosPorCategoria(usuarioId, fechaInicio, fechaFin);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new RepositoryError("Error al obtener el gasto del presupuesto de la base de datos");
    }
  }

  async existeCategoria(categoriaId) {
    try {
      return await this.presupuestoModel.existeCategoria(categoriaId);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new RepositoryError("Error al verificar la categoría en la base de datos");
    }
  }

  async guardarLimite(datos) {
    try {
      return await this.presupuestoModel.guardarLimite(datos);
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new RepositoryError("Error al guardar el presupuesto en la base de datos");
    }
  }
}

module.exports = new PresupuestoRepository();
