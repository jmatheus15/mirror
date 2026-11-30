import { TooManyRequestsError } from './errors.js';

// Janela fixa por chave (ex.: "login:127.0.0.1").
// shortcut: guarda em memória de um único processo; com vários servidores, mover para o banco ou Redis.
export class RateLimiter {
  #hits = new Map();

  constructor({ limit, windowMs, now = Date.now }) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  hit(key) {
    const time = this.now();
    if (this.#hits.size > 10_000) this.#sweep(time);

    let entry = this.#hits.get(key);
    if (!entry || time >= entry.resetAt) {
      entry = { count: 0, resetAt: time + this.windowMs };
      this.#hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > this.limit) {
      throw new TooManyRequestsError(Math.ceil((entry.resetAt - time) / 1000));
    }
  }

  #sweep(time) {
    for (const [key, entry] of this.#hits) if (time >= entry.resetAt) this.#hits.delete(key);
  }
}
