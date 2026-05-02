// frontend/services/api.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Change this to your PC's local IP when using a physical device ──
// Android Emulator → 10.0.2.2
// iOS Simulator    → localhost
// Physical phone   → your PC's WiFi IP e.g. 192.168.1.100
const BASE = 'http://localhost:5000/api';

// ── Core request helper ──────────────────────────────────────────────
async function req(method: string, path: string, body?: any): Promise<any> {
  const token = await AsyncStorage.getItem('token');
  const res   = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// ── Storage helpers ──────────────────────────────────────────────────
export const storage = {
  saveAuth:  async (token: string, user: any) => {
    await AsyncStorage.multiSet([['token', token], ['user', JSON.stringify(user)]]);
  },
  getUser:   async ()      => {
    const u = await AsyncStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  },
  clear:     async ()      => AsyncStorage.multiRemove(['token', 'user']),
  hasToken:  async ()      => !!(await AsyncStorage.getItem('token')),
};

// ── Auth ─────────────────────────────────────────────────────────────
export const authAPI = {
  login:          (email: string, password: string, role: string) =>
    req('POST', '/auth/login', { email, password, role }),
  me:             () => req('GET', '/auth/me'),
  updateLanguage: (language: string) => req('PUT', '/auth/language', { language }),
};

// ── Checklist ─────────────────────────────────────────────────────────
export const checklistAPI = {
  getMyTasks:       () => req('GET', '/checklist'),
  toggleTask:       (id: number) => req('POST', `/checklist/${id}/complete`),
  getAllTasks:       () => req('GET', '/checklist/all'),
  getWorkersProgress: () => req('GET', '/checklist/workers-progress'),
  createTask:       (data: { task_description: string; role_target?: string; shift_target?: string }) =>
    req('POST', '/checklist', data),
  deleteTask:       (id: number) => req('DELETE', `/checklist/${id}`),
};

// ── SOS ───────────────────────────────────────────────────────────────
export const sosAPI = {
  trigger:     (location?: string) => req('POST', '/sos', { location }),
  getAlerts:   (status?: string)   => req('GET', `/sos${status ? `?status=${status}` : ''}`),
  acknowledge: (id: number)        => req('PATCH', `/sos/${id}/acknowledge`),
  resolve:     (id: number)        => req('PATCH', `/sos/${id}/resolve`),
};

// ── Incident Reports ──────────────────────────────────────────────────
export const reportAPI = {
  create:       (data: { description: string; location?: string; severity: string }) =>
    req('POST', '/reports', data),
  getAll:       () => req('GET', '/reports'),
  updateStatus: (id: number, status: string) =>
    req('PATCH', `/reports/${id}/status`, { status }),
};

// ── Content (tips, statements, guidelines) ────────────────────────────
export const contentAPI = {
  get:              (type?: string, lang?: string) => {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (lang) params.append('lang', lang);
    return req('GET', `/content?${params}`);
  },
  create:           (data: { type: string; title?: string; content: string; lang?: string }) =>
    req('POST', '/content', data),
  delete:           (id: number) => req('DELETE', `/content/${id}`),
  getStats:         () => req('GET', '/content/stats'),
  getNotifications: () => req('GET', '/content/notifications'),
};
