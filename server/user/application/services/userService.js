// Implementa la lógica de negocio y coordina las interacciones entre el dominio y la infraestructura.
const {ObjectId} = require("mongodb");
const bcrypt = require("bcryptjs");
const {pick, omitBy, isUndefined, mapValues, trim} = require("lodash");

const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");
const HttpError = require("../../../core/utils/HttpError");
const UserRepository = require("../../domain/repositories/userRepository");
const planRepository = require("../../../plan/domain/repositories/planRepository");
const divisaRepository = require("../../../divisa/domain/repositories/divisaRepository");
const facturacionRepository = require("../../../facturacion/domain/repositories/facturacionRepository");

const MS_POR_DIA = 86400000;

class UserService {
  constructor() {
    this.userRepository = new UserRepository();
  }
  async validarSiExisteUsuarioPorEmail(email) {
    const emailNormalizado = typeof email === "string" ? email.trim().toLowerCase() : email;
    const usuario = await this.userRepository.getByEmail(emailNormalizado);
    return !!usuario; // Devuelve true si existe, false si no
  }
  async createUser(data) {
    const emailNormalizado = data.email.trim().toLowerCase();

    // Verificar unicidad del correo
    const existeUsuario = await this.validarSiExisteUsuarioPorEmail(emailNormalizado);
    if (existeUsuario) {
      throw new HttpError(409, "Ya existe una cuenta registrada con este correo.", {
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
      });
    }

    // Validar existencia, disponibilidad y registro del plan
    const planObjectId = new ObjectId(data.planId);
    const tarifaObjectId = new ObjectId(data.tarifaId);
    const plan = await planRepository.obtenerPorId(planObjectId);

    if (!plan || plan.disponible !== true || plan.deletedAt !== null) {
      throw new HttpError(400, "El plan seleccionado no existe o no está disponible.");
    }

    const tarifa = (plan.tarifas || []).find((t) => String(t._id) === String(tarifaObjectId));
    if (!tarifa || tarifa.activa !== true) {
      throw new HttpError(400, "La tarifa seleccionada no existe o no está activa para este plan.");
    }

    // Calcular tipo de facturación inicial y días de vigencia
    let tipo;
    let diasBase;
    let diasBonificados;

    if (plan.esGratis === true) {
      tipo = "GRATIS";
      diasBase = Number(tarifa.dias) || 0;
      diasBonificados = 0;
    } else {
      tipo = "TRIAL";
      diasBase = 0;
      diasBonificados = Number(plan.diasPrueba) || 0;
      if (diasBonificados <= 0) {
        throw new HttpError(400, "El plan seleccionado no incluye prueba gratuita y requiere pago para activarse.");
      }
    }

    // Obtener divisa por defecto (COP o primera divisa de la tarifa)
    const divisaCop = await divisaRepository.obtenerPorCodigoIso("COP");
    const divisaId = divisaCop?._id || tarifa.precios?.[0]?.divisaId;
    if (!divisaId) {
      throw new HttpError(500, "No se encontró una divisa válida configurada en el sistema.");
    }

    // Preparar payload explícito (evita mass assignment) y encriptar contraseña fuera de la transacción
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const now = new Date();
    const totalDias = diasBase + diasBonificados;
    const periodoFin = totalDias > 0 ? new Date(now.getTime() + totalDias * MS_POR_DIA) : null;
    const nuevoUsuarioId = new ObjectId();
    const nombreLimpio = data.nombre.trim();
    const apellidoLimpio = data.apellido.trim();
    const nombreCompleto = `${nombreLimpio} ${apellidoLimpio}`;

    const nuevoUsuario = {
      _id: nuevoUsuarioId,
      nombre: nombreLimpio,
      apellido: apellidoLimpio,
      fechaNacimiento: new Date(data.fechaNacimiento),
      genero: data.genero,
      email: emailNormalizado,
      password: hashedPassword,
      tokenSesion: "",
      tokenRecuperacion: "",
      avatar: data.avatar || null,
      estado: "ACTIVO",
      suscripcion: {
        planId: planObjectId,
        tarifaId: tarifaObjectId,
        vigenteHasta: periodoFin,
      },
      legal: {
        aceptado: true,
        version: data.legalVersion.trim(),
        fechaAceptacion: now,
      },
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      auditoria: {
        creadoPor: {
          usuarioId: nuevoUsuarioId,
          nombre: nombreCompleto,
        },
        editadoPor: {
          usuarioId: nuevoUsuarioId,
          nombre: nombreCompleto,
        },
        eliminadoPor: {
          usuarioId: null,
          nombre: null,
        },
      },
    };

    // Ejecutar creación de usuario + facturación inicial dentro de transacción atómica
    const session = ConnectToDatabase.cliente.startSession();
    let insertedUserId;

    try {
      await session.withTransaction(async () => {
        const userResult = await this.userRepository.createUser(nuevoUsuario, {session});
        insertedUserId = userResult.insertedId;

        const nuevaFacturacion = {
          usuarioId: insertedUserId,
          planId: planObjectId,
          tarifaId: tarifaObjectId,
          familiaPlan: plan.familia,
          tipo,
          monto: 0,
          divisaId,
          estado: "PAGADO",
          pasarela: null,
          referenciaExterna: null,
          diasBase,
          diasBonificados,
          periodoInicio: now,
          periodoFin,
          fechaPago: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
          auditoria: {
            creadoPor: {
              usuarioId: insertedUserId,
              nombre: "SISTEMA",
            },
            editadoPor: {
              usuarioId: insertedUserId,
              nombre: "SISTEMA",
            },
            eliminadoPor: {
              usuarioId: null,
              nombre: null,
            },
          },
        };

        await facturacionRepository.crear(nuevaFacturacion, {session});
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw new HttpError(409, "Ya existe una cuenta registrada con este correo.", {
          code: "EMAIL_ALREADY_EXISTS",
          field: "email",
        });
      }
      if (error instanceof HttpError) {
        throw error;
      }
      console.error("Error al crear usuario en transacción:", error);
      throw new HttpError(500, "Error al crear el usuario");
    } finally {
      await session.endSession();
    }

    return {
      id: insertedUserId.toString(),
      email: emailNormalizado,
      suscripcion: {
        planId: planObjectId.toString(),
        tarifaId: tarifaObjectId.toString(),
        periodoFin: periodoFin ? periodoFin.toISOString() : null,
      },
    };
  }
  async getUserById(id) {
    const user = await this.userRepository.getById(id);
    if (!user) {
      throw new Error(JSON.stringify({status: 404, message: "User not found"}));
    }
    delete user.password;
    return user;
  }
  _construirActorAuditoria(actor, fallbackId) {
    const usuarioId = actor?._id ? new ObjectId(actor._id) : new ObjectId(fallbackId);
    const nombreCompleto = [actor?.nombre, actor?.apellido].filter(Boolean).join(" ").trim();
    return {
      usuarioId,
      nombre: nombreCompleto || actor?.email || "SISTEMA",
    };
  }
  async updateUser(id, data, actor = null) {
    const permitidos = omitBy(pick(data, ["nombre", "apellido", "email", "genero", "avatar"]), isUndefined);

    const camposPermitidos = {
      ...mapValues(permitidos, (valor, clave) => {
        if (clave === "email") return trim(valor).toLowerCase();
        if (clave === "nombre" || clave === "apellido") return trim(valor);
        return valor;
      }),
      updatedAt: new Date(),
      "auditoria.editadoPor": this._construirActorAuditoria(actor, id),
    };

    const updatedUser = await this.userRepository.updateById(id, camposPermitidos);
    if (!updatedUser || updatedUser.matchedCount === 0) {
      throw new Error(JSON.stringify({status: 404, message: "User not found"}));
    }
    return updatedUser;
  }
  async deleteUser(id, actor = null) {
    const eliminadoPor = this._construirActorAuditoria(actor, id);
    const deletedUser = await this.userRepository.deleteUser(id, eliminadoPor);
    if (!deletedUser || deletedUser.modifiedCount === 0) {
      throw new Error(JSON.stringify({status: 404, message: "User not found or could not be deleted"}));
    }
    return deletedUser;
  }
}

module.exports = UserService;
