import { BadRequestError } from './errors.js';

/**
 * Valida `input` contra `schema` e devolve só os campos conhecidos, já normalizados.
 * Regra por campo: { type: 'string'|'boolean'|'number'|'array'|'object', required, nullable, min, max,
 * trim (padrão true), pattern, enum, check: (v) => boolean, message }.
 * Campos fora do schema são rejeitados (proteção contra mass assignment).
 */
export function validate(input, schema) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new BadRequestError('Esperado um objeto JSON.');
  }
  const unknown = Object.keys(input).filter((key) => !Object.hasOwn(schema, key));
  if (unknown.length) throw new BadRequestError('Campos não permitidos.', { fields: unknown });

  const output = {};
  const errors = {};
  for (const [key, rule] of Object.entries(schema)) {
    let value = input[key];
    if (value === undefined) {
      if (rule.required) errors[key] = 'obrigatório';
      continue;
    }
    if (value === null && rule.nullable) {
      output[key] = null;
      continue;
    }
    const actualType = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (actualType !== rule.type) {
      errors[key] = `deve ser ${rule.type}`;
      continue;
    }
    if (rule.type === 'string') {
      if (rule.trim !== false) value = value.trim();
      const min = rule.min ?? 0;
      const max = rule.max ?? Infinity;
      if (value.length < min || value.length > max) {
        errors[key] = `deve ter entre ${min} e ${max} caracteres`;
        continue;
      }
    }
    if (rule.pattern && !rule.pattern.test(value)) {
      errors[key] = rule.message ?? 'formato inválido';
      continue;
    }
    if (rule.enum && !rule.enum.includes(value)) {
      errors[key] = `deve ser um de: ${rule.enum.join(', ')}`;
      continue;
    }
    if (rule.check && !rule.check(value)) {
      errors[key] = rule.message ?? 'valor inválido';
      continue;
    }
    output[key] = value;
  }

  if (Object.keys(errors).length) throw new BadRequestError('Dados inválidos.', { fields: errors });
  return output;
}

/** Para PATCH: todos os campos são opcionais, mas ao menos um precisa vir. */
export function requireAtLeastOne(data) {
  if (!Object.keys(data).length) throw new BadRequestError('Envie ao menos um campo para alterar.');
  return data;
}
