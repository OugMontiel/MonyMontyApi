const {body} = require("express-validator");

const Validador = require("../../../core/application/validador/Validador"); // Importa el validador genérico

class UserValidator {
  /**
   * Instancia única de la clase (Singleton).
   * @type {UserValidator}
   * @private
   */
  static instancia;

  /**
   * Si ya existe una instancia, devuelve la misma.
   * @constructor
   * @returns {UserValidator} Instancia única de la clase
   */
  constructor() {
    if (UserValidator.instancia) return UserValidator.instancia;
    UserValidator.instancia = this;
  }

  /**
   * Valida datos para crear un usuario
   * @returns {import("express-validator").ValidationChain[]} Lista de validaciones
   */
  validateUserData = () => {
    return [
      // Validación de nombre
      body("nombre").isString().withMessage("El nombre debe ser texto").trim().notEmpty().withMessage("El nombre es obligatorio"),

      // Validación de apellido
      body("apellido").isString().withMessage("El apellido debe ser texto").trim().notEmpty().withMessage("El apellido es obligatorio"),

      // Validación y normalización de email
      body("email")
        .isString()
        .withMessage("El correo electrónico debe ser texto")
        .customSanitizer((value) => (typeof value === "string" ? value.trim().toLowerCase() : value))
        .notEmpty()
        .withMessage("Agregar un correo electrónico")
        .isEmail()
        .withMessage("Por favor, introduce una dirección de correo electrónico válida"),

      // Validación para el plan de usuario (ObjectId de 24 caracteres hexadecimales)
      body("planId")
        .notEmpty()
        .withMessage("El planId es obligatorio")
        .isString()
        .withMessage("El planId debe ser una cadena de texto")
        .isMongoId()
        .withMessage("El planId debe ser un ObjectId válido"),

      // Validación de género
      body("genero")
        .exists()
        .withMessage("El género es requerido")
        .isIn(["Femenino", "Masculino"])
        .withMessage("Género debe ser Femenino o Masculino"),

      // Validación para la fecha de nacimiento (ISO8601 y >= 18 años en servidor)
      body("fechaNacimiento")
        .notEmpty()
        .withMessage("La fecha de nacimiento es requerida")
        .isISO8601()
        .withMessage("La fecha de nacimiento debe ser una fecha válida en formato ISO8601")
        .custom((value) => {
          const birthDate = new Date(value);
          if (Number.isNaN(birthDate.getTime())) {
            throw new Error("La fecha de nacimiento debe ser una fecha válida");
          }
          const today = new Date();
          let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
          const monthDiff = today.getUTCMonth() - birthDate.getUTCMonth();
          if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birthDate.getUTCDate())) {
            age--;
          }
          if (age < 18) {
            throw new Error("Debes ser mayor o igual a 18 años para registrarte");
          }
          return true;
        }),
        
      // Validación para el avatar
      body("avatar")
        .optional()
        .isURL({protocols: ["http", "https"], require_protocol: true})
        .withMessage("El avatar debe ser una URL válida")
        .matches(/\.(jpg|jpeg|png|gif|webp)$/i)
        .withMessage("El avatar debe ser un formato de imagen valido"),

      // Validación de password (mín. 8 caracteres, 1 mayúscula, 1 número, 1 símbolo)
      body("password")
        .isString()
        .withMessage("La contraseña debe ser texto")
        .notEmpty()
        .withMessage("Agregar una contraseña")
        .isLength({min: 8})
        .withMessage("La contraseña debe tener al menos 8 caracteres")
        .matches(/[A-Z]/)
        .withMessage("La contraseña debe contener al menos una letra mayúscula")
        .matches(/[0-9]/)
        .withMessage("La contraseña debe contener al menos un número")
        .matches(/[^A-Za-z0-9\s]/)
        .withMessage("La contraseña debe contener al menos un símbolo"),

      // Validación estricta de aceptación legal
      body("acceptLegal")
        .exists()
        .withMessage("Debes aceptar la política de privacidad y términos y condiciones")
        .custom((value) => value === true)
        .withMessage("Debes aceptar la política de privacidad y términos y condiciones"),

      // Validación de versión legal enviada por el frontend
      body("legalVersion")
        .isString()
        .withMessage("La versión legal debe ser una cadena de texto")
        .trim()
        .notEmpty()
        .withMessage("La versión legal es obligatoria"),

      // Reglas reutilizables desde el Validador global
      Validador.noQueryParams(),
    ];
  };

  validateUserId = () => {
    return [
      // Reglas reutilizables desde el Validador global
      Validador.noBodyData(),
      Validador.noQueryParams(),
      Validador.isValidObjectId(),
    ];
  };

  validateUserUpdateById = () => {
    return [
      // Validación de FullName
      body("nombre").notEmpty().withMessage("El nombre es obligatorio").isString(),

      // Validación de email
      body("email")
        .notEmpty()
        .withMessage("Agregar un correo electrónico")
        .isEmail()
        .withMessage("Por favor, introduce una dirección de correo electrónico válida"),

      // para el plan
      body("planId")
        .exists()
        .withMessage("planId is required")
        .custom((value) => ["free", "basic", "premium"].includes(value?.toLowerCase()))
        .withMessage("Plan debe ser una opcion valida"),

      // para el avatar
      body("avatar")
        .optional()
        .isURL({protocols: ["http", "https"], require_protocol: true})
        .withMessage("avatar must be a valid URL")
        .matches(/\.(jpg|jpeg|png|gif|webp)$/i)
        .withMessage("El avatar debe ser un enlace de imagen"),

      // Validación de password (asegurarse que la contraseña no esté en texto plano)
      body("password")
        .notEmpty()
        .withMessage("Agregar una contraseña")
        .isLength({min: 8})
        .withMessage("La contraseña debe tener al menos 8 caracteres"),

      // Reglas reutilizables desde el Validador global
      Validador.isValidObjectId(),
    ];
  };

  validateUser = () => {
    return [Validador.noBodyData(), Validador.noQueryParams()];
  };
}

module.exports = new UserValidator();
