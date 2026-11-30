import { createHash, randomBytes } from 'node:crypto';

export const newToken = () => randomBytes(32).toString('base64url');

// O banco guarda só o hash: um vazamento do banco não entrega sessões válidas.
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
