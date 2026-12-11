const express = require("express");
const router = express.Router();

const planController = require("../controllers/planController");
const planValidator = require("../validator/planValidator");
const handleValidation = require("../../../core/middlewares/handleValidation");

router.get("/", planValidator.validarListado(), handleValidation, (req, res) => planController.obtenerPlanes(req, res));

module.exports = router;
