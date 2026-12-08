const express = require("express");
const router = express.Router();

const presupuestoController = require("../controllers/presupuestoController");
const presupuestoValidator = require("../validator/presupuestoValidator");
const handleValidation = require("../../../core/middlewares/handleValidation");

// Estado del mes: límites y lo gastado (general y por categoría)
router.post("/estado", presupuestoValidator.validarEstado(), handleValidation, (req, res) => presupuestoController.obtenerEstado(req, res));

// Crea o actualiza un límite mensual (sin categoriaId = presupuesto general)
router.put("/", presupuestoValidator.validarGuardar(), handleValidation, (req, res) => presupuestoController.guardarLimite(req, res));

module.exports = router;
