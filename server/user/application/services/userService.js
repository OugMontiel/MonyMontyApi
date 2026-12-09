// Implementa la lógica de negocio y coordina las interacciones entre el dominio y la infraestructura.
const {ObjectId} = require("mongodb");
const bcrypt = require("bcryptjs");

const ConnectToDatabase = require("../../../core/infrastructure/connections/mongodb");
const HttpError = require("../../../core/utils/HttpError");
const UserRepository = require("../../domain/repositories/userRepository");
const planRepository = require("../../../plan/domain/repositories/planRepository");
const divisaRepository = require("../../../divisa/domain/repositories/divisaRepository");
const facturacionRepository = require("../../../facturacion/domain/repositories/facturacionRepository");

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

    // 1. Verificar unicidad del correo
    const existeUsuario = await this.validarSiExisteUsuarioPorEmail(emailNormalizado);
    if (existeUsuario) {
      throw new HttpError(409, "Ya existe una cuenta registrada con este correo.", {
        code: "EMAIL_ALREADY_EXISTS",
        field: "email",
      });
    }

    // 2. Validar existencia y disponibilidad del plan en colección 'planes'
    const planObjectId = new ObjectId(data.planId);
    const plan = await planRepository.obtenerPorId(planObjectId);
    if (!plan || plan.disponible !== true) {
      throw new HttpError(400, "El plan seleccionado no existe o no está disponible.");
    }

    // 3. Obtener divisa por defecto (COP)
    const divisaCop = await divisaRepository.obtenerPorCodigoIso("COP");
    if (!divisaCop) {
      throw new HttpError(500, "No se encontró la divisa por defecto configurada en el sistema.");
    }

    // 4. Preparar payload explícito (evita mass assignment) y encriptar contraseña fuera de la transacción
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const now = new Date();
    const periodoFin = plan.diasDelPlan ? new Date(now.getTime() + plan.diasDelPlan * 86400000) : null;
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
      estado: "ACTIVO",
      avatar: null,
      planId: planObjectId,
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

    // 5. Ejecutar creación de usuario + facturación inicial dentro de transacción atómica
    const session = ConnectToDatabase.cliente.startSession();
    let insertedUserId;

    try {
      await session.withTransaction(async () => {
        const userResult = await this.userRepository.createUser(nuevoUsuario, {session});
        insertedUserId = userResult.insertedId;

        const nuevaFacturacion = {
          usuarioId: insertedUserId,
          planId: planObjectId,
          divisaId: divisaCop._id,
          monto: 0,
          estado: "PAGADO",
          pasarela: null,
          referenciaExterna: null,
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
      planId: planObjectId.toString(),
      periodoFin: periodoFin ? periodoFin.toISOString() : null,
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
  async updateUser(id, data) {
    const updatedUser = await this.userRepository.updateById(id, data);
    if (!updatedUser) {
      throw new Error(
        JSON.stringify({
          status: 404,
          message: "User not found or could not be updated",
        })
      );
    }

    // Verificar si se actualizó algún documento
    if (updatedUser.modifiedCount === 0) {
      throw new Error(JSON.stringify({status: 404, message: "User not found"}));
    }
    return updatedUser;
  }
  async deleteUser(id) {
    const deletedUser = await this.userRepository.deleteUser(id);
    if (!deletedUser) {
      throw new Error(
        JSON.stringify({
          status: 404,
          message: "User not found or could not be deleted",
        })
      );
    }
    return deletedUser;
  }
  // async getUserByNickAndPassword(nick, password) {
  //   // Lógica para obtener el usuario desde el repositorio
  //   const user = await this.userRepository.getNickByNickAndPassword(
  //     nick,
  //     password
  //   );

  //   if (!user) {
  //     throw new Error(
  //       JSON.stringify({
  //         status: 404,
  //         message: 'User not found or invalid credentials',
  //       })
  //     );
  //   }

  //   return user.nick; // Devuelve el nickname si las credenciales son correctas
  // }
  // async getUserbyNickAndPassword(body) {
  //   const [user] = await this.userRepository.getNick(body);

  //   if (!user)
  //     throw new Error(
  //       JSON.stringify({ status: 404, message: 'usuario service' })
  //     );
  //   const token = await this.userRepository.getPassword(body.password, user);
  //   if (!token)
  //     throw new Error(
  //       JSON.stringify({ status: 404, message: 'pasword service' })
  //     );
  //   return token;
  // }

  // async searchUsersByName(name) {
  //   return await this.userRepository.searchByName(name);
  // }
}

module.exports = UserService;
