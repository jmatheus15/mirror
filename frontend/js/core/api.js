// Cliente da API. A sessão fica no cookie HttpOnly que o servidor define (ADR 0023):
// o front não guarda nem vê token. `fetchFn` é injetável para os testes rodarem no Node.

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function createApi({ fetchFn = globalThis.fetch.bind(globalThis) } = {}) {
  async function request(method, path, body) {
    let response;
    try {
      response = await fetchFn(path, {
        method,
        credentials: 'same-origin', // envia o cookie de sessão; o navegador põe o Origin nas escritas
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Sem conexão com o servidor.');
    }

    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Erro inesperado.', data?.details);
    return data;
  }

  const taskPath = (id) => `/api/tasks/${encodeURIComponent(id)}`;

  return {
    /** O usuário da sessão atual, ou null se não houver sessão. */
    async currentUser() {
      try {
        return (await request('GET', '/api/me')).user;
      } catch (error) {
        if (error.status === 401) return null;
        throw error;
      }
    },
    login: async (credentials) => (await request('POST', '/api/auth/login', credentials)).user,
    register: async (data) => (await request('POST', '/api/auth/register', data)).user,
    logout: () => request('POST', '/api/auth/logout'),
    me: async () => (await request('GET', '/api/me')).user,
    updateProfile: async (changes) => (await request('PATCH', '/api/me', changes)).user,
    changePassword: (currentPassword, newPassword) => request('PUT', '/api/me/password', { currentPassword, newPassword }),
    deleteAccount: (password) => request('DELETE', '/api/me', { password }),
    exportData: () => request('GET', '/api/me/export'),
    importData: (file) => request('POST', '/api/me/import', file),
    dashboard: () => request('GET', '/api/dashboard'),
    tasks: (status = 'all', date) => request('GET', `/api/tasks?${new URLSearchParams({ status, ...(date && { date }) })}`),
    habits: () => request('GET', '/api/habits'),
    createHabit: ({ title, effort, weekdays, time, description }) => request('POST', '/api/habits', { title, effort, weekdays, time, description }),
    deleteHabit: (id) => request('DELETE', `/api/habits/${encodeURIComponent(id)}`),
    history: (days = 30) => request('GET', `/api/history?${new URLSearchParams({ days })}`),
    createTask: ({ title, effort, time, description }) => request('POST', '/api/tasks', { title, effort, time, description }),
    setCompleted: (id, completed) => request('PATCH', taskPath(id), { completed }),
    renameTask: (id, title) => request('PATCH', taskPath(id), { title }),
    deleteTask: (id) => request('DELETE', taskPath(id)),
  };
}
