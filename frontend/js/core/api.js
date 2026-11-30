// Cliente da API. fetch e storage são injetáveis para os testes rodarem no Node.

const TOKEN_KEY = 'mirror.token';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function createApi({ fetchFn = globalThis.fetch.bind(globalThis), storage = globalThis.localStorage } = {}) {
  async function request(method, path, body) {
    const token = storage.getItem(TOKEN_KEY);
    let response;
    try {
      response = await fetchFn(path, {
        method,
        headers: {
          ...(body && { 'Content-Type': 'application/json' }),
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Sem conexão com o servidor.');
    }

    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401) storage.removeItem(TOKEN_KEY);
      throw new ApiError(response.status, data?.error ?? 'Erro inesperado.', data?.details);
    }
    return data;
  }

  async function startSession(path, body) {
    const { token, user } = await request('POST', path, body);
    storage.setItem(TOKEN_KEY, token);
    return user;
  }

  const taskPath = (id) => `/api/tasks/${encodeURIComponent(id)}`;

  return {
    hasSession: () => Boolean(storage.getItem(TOKEN_KEY)),
    login: (credentials) => startSession('/api/auth/login', credentials),
    register: (data) => startSession('/api/auth/register', data),
    async logout() {
      try {
        await request('POST', '/api/auth/logout');
      } finally {
        storage.removeItem(TOKEN_KEY);
      }
    },
    me: async () => (await request('GET', '/api/me')).user,
    updateProfile: async (changes) => (await request('PATCH', '/api/me', changes)).user,
    changePassword: (currentPassword, newPassword) => request('PUT', '/api/me/password', { currentPassword, newPassword }),
    async deleteAccount(password) {
      await request('DELETE', '/api/me', { password });
      storage.removeItem(TOKEN_KEY);
    },
    exportData: () => request('GET', '/api/me/export'),
    importData: (file) => request('POST', '/api/me/import', file),
    dashboard: () => request('GET', '/api/dashboard'),
    tasks: (status = 'all', date) => request('GET', `/api/tasks?${new URLSearchParams({ status, ...(date && { date }) })}`),
    habits: () => request('GET', '/api/habits'),
    createHabit: ({ title, effort, weekdays }) => request('POST', '/api/habits', { title, effort, weekdays }),
    deleteHabit: (id) => request('DELETE', `/api/habits/${encodeURIComponent(id)}`),
    history: (days = 30) => request('GET', `/api/history?${new URLSearchParams({ days })}`),
    createTask: (title, effort) => request('POST', '/api/tasks', { title, effort }),
    setCompleted: (id, completed) => request('PATCH', taskPath(id), { completed }),
    renameTask: (id, title) => request('PATCH', taskPath(id), { title }),
    deleteTask: (id) => request('DELETE', taskPath(id)),
  };
}
