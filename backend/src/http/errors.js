// Hierarquia de erros HTTP: cada filha só fixa o status e a mensagem padrão (ADR 0003).
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export class BadRequestError extends HttpError {
  constructor(message = 'Requisição inválida.', details) {
    super(400, message, details);
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = 'Não autenticado.') {
    super(401, message);
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = 'Acesso negado.') {
    super(403, message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Não encontrado.') {
    super(404, message);
  }
}

export class MethodNotAllowedError extends HttpError {
  constructor() {
    super(405, 'Método não permitido.');
  }
}

export class ConflictError extends HttpError {
  constructor(message = 'Conflito.') {
    super(409, message);
  }
}

export class PayloadTooLargeError extends HttpError {
  constructor() {
    super(413, 'Corpo da requisição muito grande.');
  }
}

export class UnsupportedMediaTypeError extends HttpError {
  constructor() {
    super(415, 'Use Content-Type: application/json.');
  }
}

export class TooManyRequestsError extends HttpError {
  constructor(retryAfterSeconds) {
    super(429, 'Muitas tentativas. Tente novamente mais tarde.');
    this.retryAfter = retryAfterSeconds;
  }
}
