// --- Utilidad privada para manejo uniforme de errores En el controlador ---
const handleError = (res, error) => {
  if (error && error.status) {
    const response = {};
    if (error.code) response.code = error.code;
    if (error.field) response.field = error.field;
    response.message = error.message;
    return res.status(error.status).json(response);
  }

  // Error genérico controlado
  return res.status(500).json({message: "Internal Server Error"});
};

module.exports = handleError;
