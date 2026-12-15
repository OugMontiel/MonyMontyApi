// core/errors/HttpError.js
class HttpError extends Error {
  constructor(status, message, options = {}) {
    super(message);
    this.status = status;
    this.name = this.constructor.name;
    if (options.code) this.code = options.code;
    if (options.field) this.field = options.field;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = HttpError;
