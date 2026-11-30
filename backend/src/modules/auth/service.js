import { ConflictError, ForbiddenError, UnauthorizedError } from '../../http/errors.js';
import { fakeVerify, hashPassword, verifyPassword } from '../../security/password.js';
import { hashToken, newToken } from '../../security/tokens.js';

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Trocar o fuso muda o que é "hoje"; o limite impede mexer em tarefas de outros dias (ADR 0018).
export const TIMEZONE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const publicUser = ({ id, name, email, timezone }) => ({ id, name, email, timezone });

const SQL = {
  insertUser: 'INSERT INTO users (name, email, password_hash, timezone, created_at) VALUES (?, ?, ?, ?, ?)',
  findUserByEmail: 'SELECT id, name, email, password_hash, timezone FROM users WHERE email = ?',
  findUserById: 'SELECT id, name, email, password_hash, timezone, timezone_changed_at FROM users WHERE id = ?',
  updateProfile: 'UPDATE users SET name = ?, timezone = ?, timezone_changed_at = ? WHERE id = ?',
  updatePassword: 'UPDATE users SET password_hash = ? WHERE id = ?',
  insertSession: 'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  findSessionUser: `
    SELECT u.id, u.name, u.email, u.timezone
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`,
  deleteSession: 'DELETE FROM sessions WHERE token_hash = ?',
  deleteOtherSessions: 'DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?',
  deleteExpiredSessions: 'DELETE FROM sessions WHERE expires_at <= ?',
};

export function createAuthService({ db, now }) {
  async function startSession(user) {
    await db.run(SQL.deleteExpiredSessions, [now()]);
    const token = newToken();
    await db.run(SQL.insertSession, [hashToken(token), user.id, now() + SESSION_TTL_MS]);
    return { token, user: publicUser(user) };
  }

  // Ações sensíveis pedem a senha de novo, mesmo com sessão válida (token roubado não basta).
  async function confirmPassword(userId, password) {
    const row = await db.get(SQL.findUserById, [userId]);
    if (!row || !(await verifyPassword(password, row.password_hash))) throw new ForbiddenError('Senha incorreta.');
    return row;
  }

  return {
    async register({ name, email, password, timezone }) {
      const normalizedEmail = email.toLowerCase();
      if (await db.get(SQL.findUserByEmail, [normalizedEmail])) throw new ConflictError('E-mail já cadastrado.');
      const passwordHash = await hashPassword(password);
      let result;
      try {
        result = await db.run(SQL.insertUser, [name, normalizedEmail, passwordHash, timezone, now()]);
      } catch (error) {
        // Dois cadastros simultâneos com o mesmo e-mail: o UNIQUE do banco decide.
        if (/UNIQUE/.test(error.message)) throw new ConflictError('E-mail já cadastrado.');
        throw error;
      }
      return startSession({ id: result.lastInsertRowid, name, email: normalizedEmail, timezone });
    },

    async login({ email, password }) {
      const user = await db.get(SQL.findUserByEmail, [email.toLowerCase()]);
      const valid = user ? await verifyPassword(password, user.password_hash) : await fakeVerify(password);
      if (!valid) throw new UnauthorizedError('E-mail ou senha incorretos.');
      return startSession(user);
    },

    async logout(token) {
      await db.run(SQL.deleteSession, [hashToken(token)]);
    },

    /** Devolve o usuário dono do token ou lança 401. */
    async authenticate(token) {
      const user = token ? await db.get(SQL.findSessionUser, [hashToken(token), now()]) : undefined;
      if (!user) throw new UnauthorizedError();
      return publicUser(user);
    },

    async updateProfile(user, { name, timezone }) {
      const row = await db.get(SQL.findUserById, [user.id]);
      const timezoneChanged = timezone !== undefined && timezone !== row.timezone;
      if (timezoneChanged && row.timezone_changed_at != null && now() - row.timezone_changed_at < TIMEZONE_COOLDOWN_MS) {
        throw new ConflictError('O fuso horário só pode ser trocado uma vez a cada 24 horas.');
      }
      await db.run(SQL.updateProfile, [
        name ?? row.name,
        timezoneChanged ? timezone : row.timezone,
        timezoneChanged ? now() : row.timezone_changed_at,
        user.id,
      ]);
      return publicUser(await db.get(SQL.findUserById, [user.id]));
    },

    /** Troca a senha e encerra as outras sessões; a atual continua válida. */
    async changePassword(user, currentToken, { currentPassword, newPassword }) {
      await confirmPassword(user.id, currentPassword);
      await db.batch([
        [SQL.updatePassword, [await hashPassword(newPassword), user.id]],
        [SQL.deleteOtherSessions, [user.id, hashToken(currentToken)]],
      ]);
    },

    /**
     * Exclusão definitiva e atômica. Apaga cada tabela explicitamente em vez de confiar no
     * ON DELETE CASCADE, que depende de PRAGMA foreign_keys (ADR 0026).
     */
    async deleteAccount(user, { password }) {
      await confirmPassword(user.id, password);
      await db.batch([
        ['DELETE FROM sessions WHERE user_id = ?', [user.id]],
        ['DELETE FROM tasks WHERE user_id = ?', [user.id]],
        ['DELETE FROM habits WHERE user_id = ?', [user.id]],
        ['DELETE FROM users WHERE id = ?', [user.id]],
      ]);
    },
  };
}
