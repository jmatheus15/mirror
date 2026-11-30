import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/http/validate.js';
import { Router } from '../../src/http/router.js';
import { DbRateLimiter, RateLimiter } from '../../src/http/rate-limit.js';
import { openDatabase } from '../../src/db/database.js';
import { BadRequestError, HttpError, MethodNotAllowedError, TooManyRequestsError } from '../../src/http/errors.js';
import { hashPassword, verifyPassword } from '../../src/security/password.js';
import { hashToken, newToken } from '../../src/security/tokens.js';

describe('validate', () => {
  const schema = {
    title: { type: 'string', required: true, min: 1, max: 5 },
    effort: { type: 'string', required: true, enum: ['light', 'heavy'] },
  };

  it('normaliza e devolve só os campos do schema', () => {
    assert.deepEqual(validate({ title: '  oi ', effort: 'light' }, schema), { title: 'oi', effort: 'light' });
  });

  it('rejeita campos desconhecidos', () => {
    assert.throws(() => validate({ title: 'a', effort: 'light', xp: 999 }, schema), BadRequestError);
  });

  it('tipo array: aceita lista e recusa objeto ou texto', () => {
    const arraySchema = { days: { type: 'array', required: true, check: (d) => d.length > 0 } };
    assert.deepEqual(validate({ days: [1, 2] }, arraySchema), { days: [1, 2] });
    assert.throws(() => validate({ days: { 0: 1 } }, arraySchema), BadRequestError);
    assert.throws(() => validate({ days: '12' }, arraySchema), BadRequestError);
    assert.throws(() => validate({ days: [] }, arraySchema), BadRequestError);
  });

  it('nullable aceita null só onde a regra permite; entrada que não é objeto é 400', () => {
    const s = { at: { type: 'number', required: true, nullable: true }, n: { type: 'number' } };
    assert.deepEqual(validate({ at: null }, s), { at: null });
    assert.deepEqual(validate({ at: 5, n: 1 }, s), { at: 5, n: 1 });
    assert.throws(() => validate({ at: null, n: null }, s), BadRequestError);
    for (const bad of [null, 5, 'x', [1]]) assert.throws(() => validate(bad, s), BadRequestError);
  });

  it('rejeita tipo, tamanho e enum inválidos', () => {
    assert.throws(() => validate({ title: 5, effort: 'light' }, schema), BadRequestError);
    assert.throws(() => validate({ title: '123456', effort: 'light' }, schema), BadRequestError);
    assert.throws(() => validate({ title: '   ', effort: 'light' }, schema), BadRequestError);
    assert.throws(() => validate({ title: 'a', effort: 'max' }, schema), BadRequestError);
    assert.throws(() => validate({}, schema), BadRequestError);
  });
});

describe('Router', () => {
  const router = new Router().get('/api/tasks/:id', () => 'ok');

  it('extrai parâmetros', () => {
    assert.deepEqual(router.match('GET', '/api/tasks/abc').params, { id: 'abc' });
  });

  it('405 quando só o método não bate; null quando a rota não existe', () => {
    assert.throws(() => router.match('PUT', '/api/tasks/abc'), MethodNotAllowedError);
    assert.equal(router.match('GET', '/api/nada'), null);
  });

  it('400 para parâmetro com codificação inválida', () => {
    assert.throws(() => router.match('GET', '/api/tasks/%E0%A4%A'), BadRequestError);
  });
});

describe('RateLimiter (memória) e DbRateLimiter (banco): mesma regra', async () => {
  const db = await openDatabase();
  after(() => db.close());
  const kinds = {
    memoria: (options) => new RateLimiter(options),
    banco: (options) => new DbRateLimiter({ db, ...options }),
  };

  for (const [kind, make] of Object.entries(kinds)) {
    it(`${kind}: bloqueia depois do limite e libera na janela seguinte`, async () => {
      let time = 0;
      const limiter = make({ limit: 2, windowMs: 1000, now: () => time });
      const key = `k-${kind}`;
      await limiter.hit(key);
      await limiter.hit(key);
      await assert.rejects(limiter.hit(key), (error) => error instanceof TooManyRequestsError && error.retryAfter === 1);
      await limiter.hit(`outra-${kind}`);
      time = 1000;
      await limiter.hit(key);
    });
  }

  it('banco: duas instâncias (duas funções da Vercel) dividem a mesma contagem (ADR 0026)', async () => {
    const options = { db, limit: 3, windowMs: 60_000, now: () => 0 };
    const a = new DbRateLimiter(options);
    const b = new DbRateLimiter(options);
    await a.hit('login:1.2.3.4');
    await b.hit('login:1.2.3.4');
    await a.hit('login:1.2.3.4');
    await assert.rejects(b.hit('login:1.2.3.4'), TooManyRequestsError);
  });

  it('banco: contagem atômica com requisições simultâneas', async () => {
    const limiter = new DbRateLimiter({ db, limit: 5, windowMs: 60_000, now: () => 0 });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => limiter.hit('simultaneo')));
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 5);
    assert.equal(results.filter((r) => r.status === 'rejected').length, 3);
  });

  it('banco: janelas vencidas são apagadas', async () => {
    let time = 0;
    const limiter = new DbRateLimiter({ db, limit: 5, windowMs: 1000, now: () => time });
    await limiter.hit('velha');
    time = 5000;
    await limiter.hit('nova');
    assert.equal(await db.get('SELECT key FROM rate_limits WHERE key = ?', ['velha']), undefined);
  });
});

describe('herança de erros', () => {
  it('toda filha é um HttpError com status próprio', () => {
    const error = new TooManyRequestsError(10);
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 429);
    assert.equal(error.retryAfter, 10);
  });
});

describe('senha e token', () => {
  it('guarda a senha com scrypt e salt, nunca em texto', async () => {
    const a = await hashPassword('minha-senha');
    const b = await hashPassword('minha-senha');
    assert.match(a, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    assert.notEqual(a, b);
    assert.ok(!a.includes('minha-senha'));
    assert.equal(await verifyPassword('minha-senha', a), true);
    assert.equal(await verifyPassword('outra', a), false);
    assert.equal(await verifyPassword('x', 'lixo'), false);
  });

  it('token é aleatório e só o hash vai para o banco', () => {
    const token = newToken();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(newToken(), token);
    assert.match(hashToken(token), /^[0-9a-f]{64}$/);
  });
});
