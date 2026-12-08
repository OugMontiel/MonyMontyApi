const {body} = require("express-validator");
const {ObjectId} = require("mongodb");

const validador = require("../../../core/application/validador/Validador");

// Tope de seguridad para el límite (evita montos absurdos o desbordes)
const LIMITE_MAXIMO = 1e12;

class PresupuestoValidator {
  validarEstado() {
    return [validador.noQueryParams(), validador.requiredDate("fechaInicio"), validador.requiredDate("fechaFin")];
  }

  validarGuardar() {
    return [
      validador.noQueryParams(),
      body("limite")
        .notEmpty()
        .withMessage("El límite es obligatorio")
        .isFloat({gt: 0, max: LIMITE_MAXIMO})
        .withMessage("El límite debe ser un número mayor a 0"),
      body("categoriaId")
        .optional({values: "null"})
        .custom((value) => {
          if (!ObjectId.isValid(value)) throw new Error("La categoría no es válida");
          return true;
        }),
    ];
  }
}

module.exports = new PresupuestoValidator();
