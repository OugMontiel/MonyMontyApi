// Implementa la lógica de negocio y coordina las interacciones entre el dominio y la infraestructura.
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const ms = require("ms");
const React = require("react");

const authRepository = require("../../domain/repositories/authRepository");
const planRepository = require("../../../plan/domain/repositories/planRepository");
const facturacionRepository = require("../../../facturacion/domain/repositories/facturacionRepository");

const HttpError = require("../../../core/utils/HttpError");
const ServiceError = require("../../../core/application/services/servicesError.js");
const {enviosDeCorreo} = require("../../../core/application/services/EnvioDeEmail");
const PasswordResetEmail = require("../../../core/infrastructure/emails/PasswordResetEmail.jsx");

class authService {
  async _validarAccesoPorEstadoYPlan(usuario) {
    if (usuario.estado === "SUSPENDIDO") {
      throw new HttpError(403, "Tu cuenta está suspendida. Contacta soporte para más información.", {
        code: "ACCOUNT_SUSPENDED",
      });
    }
    if (usuario.estado !== "ACTIVO") {
      throw new HttpError(403, "Tu cuenta no está activa.", {
        code: "ACCOUNT_INACTIVE",
      });
    }

    const planId = usuario.suscripcion?.planId;
    if (!planId) {
      throw new HttpError(403, "Tu cuenta no tiene un plan válido asignado.", {
        code: "PLAN_INVALID",
      });
    }

    // Fast-path: si vigenteHasta está en el futuro, evitamos consultas extra a planes y facturación
    const vigenteHasta = usuario.suscripcion?.vigenteHasta;
    if (vigenteHasta && new Date(vigenteHasta) > new Date()) {
      return;
    }

    // Solo consultamos plan y última factura pagada cuando la fecha está vencida o no existe
    const [plan, facturacion] = await Promise.all([
      planRepository.obtenerPorId(planId),
      facturacionRepository.obtenerUltimaPagadaPorUsuario(usuario._id),
    ]);

    if (!plan || plan.deletedAt !== null) {
      throw new HttpError(403, "El plan asignado a tu cuenta no es válido.", {
        code: "PLAN_INVALID",
      });
    }

    // Si existe una factura pagada con vigencia futura, sincronizamos vigenteHasta en el usuario
    if (facturacion?.periodoFin && new Date(facturacion.periodoFin) > new Date()) {
      await authRepository.actualizarVigenciaSuscripcion(usuario._id, facturacion.periodoFin);
      usuario.suscripcion.vigenteHasta = facturacion.periodoFin;
    }
  }

  async loginWithCredentials(email, password) {
    try {
      const emailNormalizado = typeof email === "string" ? email.trim().toLowerCase() : email;

      // Verificar si el usuario existe
      const usuario = await authRepository.getUserByEmail(emailNormalizado);
      if (!usuario) throw new HttpError(401, "Credenciales inválidas");

      // Verificar si la contraseña es correcta
      const isMatch = await bcrypt.compare(password, usuario.password);
      if (!isMatch) throw new HttpError(401, "Credenciales inválidas");

      // Validar estado de la cuenta, plan asignado y vigencia (solo consulta BD si vigenteHasta expiró)
      await this._validarAccesoPorEstadoYPlan(usuario);

      // Generamos el token con payload mínimo
      const payload = {
        id: usuario._id.toString(),
        email: usuario.email,
      };

      const token = jwt.sign(payload, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN,
      });

      // Guardamos el token en la base de datos (Single Session)
      await authRepository.guardarTokenSesion(usuario._id, token);

      // Nunca almacenar el hash de password en sesión
      const usuarioSeguro = {...usuario};
      delete usuarioSeguro.password;

      return {token, usuario: usuarioSeguro};
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }
  async generarTokenRecuperacion(email) {
    try {
      // Verificar si el usuario existe
      const usuario = await authRepository.getUserByEmail(email);
      if (!usuario) throw new HttpError(401, "Credenciales inválidas");

      // Generamos el token
      const token = jwt.sign({id: usuario._id.toString()}, process.env.JWT_EMAIL_SECRET, {
        expiresIn: process.env.JWT_EMAIL_EXPIRES_IN,
      });

      // Guardar el token en la base de datos
      const seGuardo = await authRepository.guardarTokenRecuperacion(email, token);
      if (!seGuardo) throw new HttpError(500, "Error al guardar el token de recuperación");

      // Enviar el email con el enlace de recuperación
      const resetLink = `https://monymonty.monteflor.co/resetPassword?token=${token}`;
      const element = React.createElement(PasswordResetEmail, {usuario, resetLink});
      const envio = await enviosDeCorreo("no-reply", email, "Recuperación de contraseña", element);

      return envio;

      // TODO: Implementar lógica (generar token, guardar, enviar email)
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }
  async validarTokenLogin(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      return decoded;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }

  async validarTokenRecuperacion(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_EMAIL_SECRET);
      return decoded;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }

  async logout(userId) {
    try {
      await authRepository.eliminarTokenSesion(userId);
      return true;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }

  async validarSesion(token) {
    try {
      // 1. Validar firma y expiración del JWT
      const decoded = await this.validarTokenLogin(token);
      if (!decoded) throw new HttpError(401, "Token inválido o expirado");

      // 2. Validar existencia en Base de Datos (Integridad, Revocación y Estado)
      const usuario = await authRepository.validarTokenSesion(decoded.id, token);
      if (!usuario) throw new HttpError(401, "Sesión revocada o inválida");
      if (usuario.estado !== "ACTIVO") {
        throw new HttpError(403, "Tu cuenta no está activa.", {
          code: usuario.estado === "SUSPENDIDO" ? "ACCOUNT_SUSPENDED" : "ACCOUNT_INACTIVE",
        });
      }

      // 3. Renovación Silenciosa (Silent Refresh)
      // Si el token está próximo a vencer (ej. < 15 minutos), generamos uno nuevo
      const expTimestamp = decoded.exp * 1000; // Convertir a ms
      const now = Date.now();
      const timeUntilExp = expTimestamp - now;
      const refreshThreshold = ms(process.env.JWT_REFRESH_THRESHOLD);

      let newToken = token;

      if (timeUntilExp < refreshThreshold) {
        // Generar nuevo token
        const newPayload = {id: decoded.id, email: usuario.email || decoded.email};
        newToken = jwt.sign(newPayload, process.env.JWT_SECRET, {
          expiresIn: process.env.JWT_EXPIRES_IN,
        });

        // Actualizar en BD
        await authRepository.guardarTokenSesion(decoded.id, newToken);
      }

      // Retornar el token (puede ser el mismo o uno renovado) y datos mínimos del usuario
      return {
        token: newToken,
        renewed: newToken !== token,
        usuario: {
          _id: usuario._id,
          email: usuario.email,
          estado: usuario.estado,
          suscripcion: usuario.suscripcion || null,
        },
      };
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }
  async getUserFromToken(token) {
    try {
      // Optenemos el usuario
      const usuario = await authRepository.getUserFromToken(token);
      if (!usuario) throw new HttpError(401, "Credenciales inválidas");
      return usuario;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }
  async updatePassword(email, Password) {
    try {
      const newpassword = await bcrypt.hash(Password, 10);

      const resultado = await authRepository.guardarNewContraseña(email, newpassword);
      return resultado;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new ServiceError();
    }
  }
}

module.exports = new authService();
