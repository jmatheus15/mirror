import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/http/validate.js';
import { Router } from '../../src/http/router.js';
import { RateLimiter } from '../../src/http/rate-limit.js';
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

describe('RateLimiter', () => {
  it('bloqueia depois do limite e libera na janela seguinte', () => {
    let time = 0;
    const limiter = new RateLimiter({ limit: 2, windowMs: 1000, now: () => time });
    limiter.hit('k');
    limiter.hit('k');
    assert.throws(() => limiter.hit('k'), TooManyRequestsError);
    limiter.hit('outra-chave');
    time = 1000;
    limiter.hit('k');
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
