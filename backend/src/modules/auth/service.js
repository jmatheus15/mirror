import { ConflictError, UnauthorizedError } from '../../http/errors.js';
import { fakeVerify, hashPassword, verifyPassword } from '../../security/password.js';
import { hashToken, newToken } from '../../security/tokens.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const publicUser = ({ id, name, email, timezone }) => ({ id, name, email, timezone });

export function createAuthService({ db, now }) {
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  const findUserByEmail = db.prepare(
    'SELECT id, name, email, password_hash, timezone FROM users WHERE email = ?',
  );
  const insertSession = db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  );
  const findSessionUser = db.prepare(`
    SELECT u.id, u.name, u.email, u.timezone
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `);
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const deleteExpiredSessions = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');

  function startSession(user) {
    deleteExpiredSessions.run(now());
    const token = newToken();
    insertSession.run(hashToken(token), user.id, now() + SESSION_TTL_MS);
    return { token, user: publicUser(user) };
  }

  return {
    async register({ name, email, password, timezone }) {
      const normalizedEmail = email.toLowerCase();
      if (findUserByEmail.get(normalizedEmail)) throw new ConflictError('E-mail já cadastrado.');
      const passwordHash = await hashPassword(password);
      let result;
      try {
        result = insertUser.run(name, normalizedEmail, passwordHash, timezone, now());
      } catch (error) {
        // Dois cadastros simultâneos com o mesmo e-mail: o UNIQUE do banco decide.
        if (/UNIQUE/.test(error.message)) throw new ConflictError('E-mail já cadastrado.');
        throw error;
      }
      const id = Number(result.lastInsertRowid);
      return startSession({ id, name, email: normalizedEmail, timezone });
    },

    async login({ email, password }) {
      const user = findUserByEmail.get(email.toLowerCase());
      const valid = user ? await verifyPassword(password, user.password_hash) : await fakeVerify(password);
      if (!valid) throw new UnauthorizedError('E-mail ou senha incorretos.');
      return startSession(user);
    },

    logout(token) {
      deleteSession.run(hashToken(token));
    },

    /** Devolve o usuário dono do token ou lança 401. */
    authenticate(token) {
      const user = token ? findSessionUser.get(hashToken(token), now()) : undefined;
      if (!user) throw new UnauthorizedError();
      return publicUser(user);
    },
  };
}
