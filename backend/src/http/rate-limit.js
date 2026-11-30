import { TooManyRequestsError } from './errors.js';

/**
 * Janela fixa por chave (ex.: "login:127.0.0.1"), guardada na memória do processo.
 * Serve ao limite geral da API: na Vercel cada função conta separado, o que basta contra abuso
 * grosseiro. O login usa o DbRateLimiter, que é compartilhado (ADR 0026).
 */
export class RateLimiter {
  #hits = new Map();

  constructor({ limit, windowMs, now = Date.now }) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
  }

  async hit(key) {
    const time = this.now();
    if (this.#hits.size > 10_000) this.#sweep(time);

    let entry = this.#hits.get(key);
    if (!entry || time >= entry.resetAt) {
      entry = { count: 0, resetAt: time + this.windowMs };
      this.#hits.set(key, entry);
    }
    entry.count += 1;
    this.check(entry.count, entry.resetAt, time);
  }

  /** Comum às filhas: passou do limite → 429 com Retry-After. */
  check(count, resetAt, time) {
    if (count > this.limit) throw new TooManyRequestsError(Math.ceil((resetAt - time) / 1000));
  }

  #sweep(time) {
    for (const [key, entry] of this.#hits) if (time >= entry.resetAt) this.#hits.delete(key);
  }
}

/**
 * Mesma regra, mas no banco: vale para todas as funções serverless ao mesmo tempo (ADR 0026).
 * Um único INSERT … ON CONFLICT … RETURNING conta de forma atômica, sem corrida entre requisições.
 */
export class DbRateLimiter extends RateLimiter {
  constructor({ db, ...options }) {
    super(options);
    this.db = db;
  }

  async hit(key) {
    const time = this.now();
    const { count, resetAt } = await this.db.get(
      `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET
         count    = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
       RETURNING count, reset_at AS resetAt`,
      [key, time + this.windowMs, time, time],
    );
    // Começo de uma janela nova: bom momento para limpar as que já venceram.
    if (count === 1) await this.db.run('DELETE FROM rate_limits WHERE reset_at <= ?', [time]);
    this.check(count, resetAt, time);
  }
}
