const {ObjectId} = require("mongodb");
const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");
const HttpError = require("../../../core/utils/HttpError");
const modelsError = require("../../../core/domain/models/modelsError");

/**
 * Un presupuesto es un límite de gasto mensual que se repite cada mes.
 * categoriaId null = presupuesto general; con categoriaId = límite de esa categoría.
 * Hay a lo sumo uno por usuario y categoría (o uno general).
 */
class PresupuestoModel {
  constructor() {
    this.dbConnection = ConnectToDatabase;
  }

  /**
   * Límites definidos por el usuario
   * @param {string} usuarioId - ID del usuario
   * @returns {Promise<Array<{categoriaId: ObjectId|null, limite: number}>>}
   */
  async buscarLimites(usuarioId) {
    try {
      const collection = this.dbConnection.db.collection("presupuestos");
      return await collection.find({usuarioId: new ObjectId(usuarioId)}, {projection: {_id: 0, categoriaId: 1, limite: 1}}).toArray();
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError("Error al obtener los presupuestos");
    }
  }

  /**
   * Gasto (EGRESO) del usuario en el rango, agrupado por categoría. Cuenta todas sus cuentas.
   * @param {string} usuarioId - ID del usuario
   * @param {Date} fechaInicio - Inicio del rango
   * @param {Date} fechaFin - Fin del rango
   * @returns {Promise<Array<{_id: ObjectId|null, gastado: number}>>}
   */
  async gastosPorCategoria(usuarioId, fechaInicio, fechaFin) {
    try {
      const collection = this.dbConnection.db.collection("movimiento");
      return await collection
        .aggregate([
          {
            $match: {
              usuarioId: new ObjectId(usuarioId),
              tipo: "EGRESO",
              fecha: {$gte: fechaInicio, $lte: fechaFin},
            },
          },
          {$group: {_id: "$categoriaId", gastado: {$sum: "$monto"}}},
        ])
        .toArray();
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError("Error al calcular el gasto del presupuesto");
    }
  }

  /**
   * Indica si la categoría existe
   * @param {string} categoriaId - ID de la categoría
   * @returns {Promise<boolean>}
   */
  async existeCategoria(categoriaId) {
    try {
      const collection = this.dbConnection.db.collection("categorias");
      const total = await collection.countDocuments({_id: new ObjectId(categoriaId)}, {limit: 1});
      return total > 0;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError("Error al verificar la categoría");
    }
  }

  /**
   * Crea o actualiza el límite (general o de una categoría)
   * @param {object} datos - {usuarioId, categoriaId, limite, auditoria}
   * @returns {Promise<void>}
   */
  async guardarLimite({usuarioId, categoriaId, limite, auditoria}) {
    try {
      const collection = this.dbConnection.db.collection("presupuestos");
      const ahora = new Date();
      await collection.updateOne(
        {usuarioId, categoriaId},
        {
          $set: {limite, updatedAt: ahora},
          $setOnInsert: {createdAt: ahora, auditoria},
        },
        {upsert: true}
      );
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new modelsError("Error al guardar el presupuesto");
    }
  }
}

module.exports = new PresupuestoModel();
