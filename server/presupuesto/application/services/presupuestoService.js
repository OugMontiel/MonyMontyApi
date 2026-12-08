const {ObjectId} = require("mongodb");

const presupuestoRepository = require("../../domain/repositories/presupuestoRepository");
const HttpError = require("../../../core/utils/HttpError");
const ServiceError = require("../../../core/application/services/servicesError");

class PresupuestoService {
  constructor() {
    this.presupuestoRepository = presupuestoRepository;
  }

  /**
   * Estado del presupuesto en el rango (normalmente el mes en curso, calculado por el cliente en su zona horaria)
   * @param {string} usuarioId - ID del usuario
   * @param {object} rango - {fechaInicio, fechaFin} en ISO 8601
   * @returns {Promise<{general: {limite: number|null, gastado: number}, categorias: Array<{categoriaId: string, limite: number, gastado: number}>}>}
   */
  async obtenerEstado(usuarioId, {fechaInicio, fechaFin}) {
    try {
      const [limites, gastos] = await Promise.all([
        this.presupuestoRepository.buscarLimites(usuarioId),
        this.presupuestoRepository.gastosPorCategoria(usuarioId, new Date(fechaInicio), new Date(fechaFin)),
      ]);

      const gastoPorCategoria = new Map(gastos.map((g) => [String(g._id), g.gastado]));
      const gastadoTotal = gastos.reduce((total, g) => total + g.gastado, 0);
      const general = limites.find((l) => l.categoriaId === null);

      return {
        general: {limite: general?.limite ?? null, gastado: gastadoTotal},
        categorias: limites
          .filter((l) => l.categoriaId !== null)
          .map((l) => ({
            categoriaId: String(l.categoriaId),
            limite: l.limite,
            gastado: gastoPorCategoria.get(String(l.categoriaId)) ?? 0,
          })),
      };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError("Error al obtener el estado del presupuesto");
    }
  }

  /**
   * Crea o actualiza un límite mensual. Sin categoriaId es el presupuesto general.
   * @param {object} usuario - Usuario de la sesión ({_id, nombre})
   * @param {object} datos - {limite, categoriaId?}
   * @returns {Promise<{categoriaId: string|null, limite: number}>}
   */
  async guardarLimite(usuario, {limite, categoriaId}) {
    try {
      if (categoriaId && !(await this.presupuestoRepository.existeCategoria(categoriaId))) {
        throw new HttpError(404, "La categoría no existe");
      }

      const usuarioId = new ObjectId(usuario._id);
      await this.presupuestoRepository.guardarLimite({
        usuarioId,
        categoriaId: categoriaId ? new ObjectId(categoriaId) : null,
        limite: Number(limite),
        auditoria: {creadoPor: {usuarioId, nombre: usuario.nombre}},
      });

      return {categoriaId: categoriaId ?? null, limite: Number(limite)};
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError("Error al guardar el presupuesto");
    }
  }
}

module.exports = new PresupuestoService();
