const {query} = require("express-validator");
const validador = require("../../../core/application/validador/Validador");

class PlanValidator {
  validarListado() {
    return [
      validador.noBodyData(),
      query("divisa")
        .optional()
        .isString()
        .trim()
        .isLength({min: 3, max: 3})
        .isAlpha()
        .withMessage("divisa debe ser un código ISO de 3 letras (ej: COP, USD)"),
    ];
  }
}

module.exports = new PlanValidator();
