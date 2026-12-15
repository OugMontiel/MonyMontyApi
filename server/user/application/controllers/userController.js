// Gestiona las peticiones HTTP y las respuestas, delegando la lógica de negocio a los servicios.
const jwt = require("jsonwebtoken");

const {validationResult} = require("express-validator");
const UserService = require("../services/userService");
const handleError = require("../../../core/application/controllers/handleError");

class UserController {
  constructor() {
    this.insUserService = new UserService();
  }
  // validar generico
  validarExpres(req, res) {
    const errors = validationResult(req);
    // console.error("errors:", errors);
    if (!errors.isEmpty()) {
      res.status(400).json({errors: errors.array()});
      return; // Detener la ejecución si hay errores
    }
    return true;
  }
  // crear un Usuario
  async createUser(req, res) {
    try {
      // Validar si hay errores
      if (!this.validarExpres(req, res)) return;

      // Crear el usuario y su facturación inicial de forma atómica
      const user = await this.insUserService.createUser(req.body);

      // Responder con éxito
      return res.status(201).json({
        message: "Tu cuenta fue creada con éxito.",
        user,
      });
    } catch (error) {
      return handleError(res, error);
    }
  }
  // obtener un Usuario por ID
  async getUser(req, res) {
    try {
      // Validar si hay errores
      if (!this.validarExpres(req, res)) return;
      // Optner el Usuario
      const user = await this.insUserService.getUserById(req.params.id);
      // respoder con exito
      res.status(200).json(user);
    } catch (error) {
      const errorObj = JSON.parse(error.message);
      res.status(errorObj.status).json({message: errorObj.message});
    }
  }
  // obtener un Usuario actual
  async getCurrentUser(req, res) {
    try {
      // Validar si hay errores
      if (!this.validarExpres(req, res)) return;
      // Verificar token y extraer payload
      const decoded = jwt.verify(req.session.token, process.env.JWT_SECRET);
      // Optner el Usuario
      const user = await this.insUserService.getUserById(decoded.id);
      // respoder con exito
      res.status(200).json(user);
    } catch (error) {
      console.error("Error en getCurrentUser:", error);

      // Si el error tiene status y message en JSON, los usamos
      let status = 500;
      let message = "Error interno";

      try {
        const errorObj = JSON.parse(error.message);
        status = errorObj.status || 500;
        message = errorObj.message || message;
      } catch {
        // No era JSON, usamos el mensaje plano
        message = error.message;
        if (error.name === "TokenExpiredError") status = 401;
        if (error.name === "JsonWebTokenError") status = 401;
      }

      res.status(status).json({message});
    }
  }
  // actualizar un Usuario
  async updateUser(req, res) {
    try {
      // Validar si hay errores
      if (!this.validarExpres(req, res)) return;

      if (req.body.avatar === "") {
        req.body.avatar = null;
      }

      // Actualizar el Usuario
      const user = await this.insUserService.updateUser(req.params.id, req.body, req.session?.usuario);
      // Responder con éxito
      res.status(200).json(user);
    } catch (error) {
      // console.error("Error:", error);
      const errorObj = JSON.parse(error.message);
      res.status(errorObj.status).json({message: errorObj.message});
    }
  }
  async deleteUser(req, res) {
    try {
      // Validar si hay errores
      if (!this.validarExpres(req, res)) return;
      // Borrar el Usuario
      const user = await this.insUserService.deleteUser(req.params.id, req.session?.usuario);
      // Este código indica que la solicitud fue exitosa y que el recurso ha sido eliminado, pero no hay contenido adicional para enviar en la respuesta.
      res.status(204).json(user);
      // En algunos casos, 200 OK también puede ser utilizado si la respuesta incluye información adicional o confirmación sobre la eliminación. Sin embargo, 204 No Content es la opción más estándar para indicar que un recurso ha sido eliminado y no hay contenido adicional en la respuesta.
      // res.status(200).json(user);
    } catch (error) {
      const errorObj = JSON.parse(error.message);
      res.status(errorObj.status).json({message: errorObj.message});
    }
  }
}

module.exports = UserController;
