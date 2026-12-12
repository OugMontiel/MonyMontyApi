const HttpError = require("../../../core/utils/HttpError");
const planRepository = require("../../domain/repositories/planRepository");

class PlanService {
  constructor() {
    this.planRepository = planRepository;
  }

  _formatearPlan(plan, codigoIso) {
    const {_divisas = [], tarifas = [], ...restoPlan} = plan;
    const divisasPorId = new Map(_divisas.map((d) => [String(d._id), d]));
    const iso = codigoIso ? codigoIso.trim().toUpperCase() : null;

    const tarifasActivas = tarifas
      .filter((tarifa) => tarifa.activa === true)
      .map((tarifa) => {
        const preciosEnriquecidos = (tarifa.precios || []).map((precioItem) => {
          const divisaDoc = divisasPorId.get(String(precioItem.divisaId));
          return {
            precio: precioItem.precio,
            divisaId: precioItem.divisaId,
            codigoIso: divisaDoc?.codigoIso ?? null,
            simbolo: divisaDoc?.simbolo ?? null,
            nombreDivisa: divisaDoc?.nombre ?? null,
          };
        });

        return {
          _id: tarifa._id,
          codigo: tarifa.codigo,
          periodo: tarifa.periodo,
          dias: tarifa.dias,
          activa: tarifa.activa,
          vigenteDesde: tarifa.vigenteDesde,
          vigenteHasta: tarifa.vigenteHasta,
          ui: tarifa.ui || null,
          precios: iso ? preciosEnriquecidos.filter((p) => p.codigoIso === iso) : preciosEnriquecidos,
        };
      });

    return {
      ...restoPlan,
      tarifas: tarifasActivas,
    };
  }

  async obtenerPlanes({divisa} = {}) {
    try {
      const planes = await this.planRepository.obtenerDisponibles();
      return planes.map((plan) => this._formatearPlan(plan, divisa));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error("Error en servicio - obtener planes:", error);
      throw {
        status: 500,
        message: "Error interno al obtener los planes",
      };
    }
  }
}

module.exports = new PlanService();
