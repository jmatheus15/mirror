import { BadRequestError, MethodNotAllowedError } from './errors.js';

// Roteador mínimo: '/api/tasks/:id' vira uma regex; parâmetros chegam decodificados.
export class Router {
  #routes = [];

  add(method, pattern, handler) {
    const keys = [];
    const source = pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    });
    this.#routes.push({ method, regex: new RegExp(`^${source}/?$`), keys, handler });
    return this;
  }

  get(pattern, handler) { return this.add('GET', pattern, handler); }
  post(pattern, handler) { return this.add('POST', pattern, handler); }
  put(pattern, handler) { return this.add('PUT', pattern, handler); }
  patch(pattern, handler) { return this.add('PATCH', pattern, handler); }
  delete(pattern, handler) { return this.add('DELETE', pattern, handler); }

  /** Devolve { handler, params }, null se a rota não existe, ou lança 405 se só o método não bate. */
  match(method, pathname) {
    let pathExists = false;
    for (const route of this.#routes) {
      const found = route.regex.exec(pathname);
      if (!found) continue;
      pathExists = true;
      if (route.method !== method) continue;
      const params = {};
      route.keys.forEach((key, i) => { params[key] = decode(found[i + 1]); });
      return { handler: route.handler, params };
    }
    if (pathExists) throw new MethodNotAllowedError();
    return null;
  }
}

function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new BadRequestError('URL inválida.');
  }
}
