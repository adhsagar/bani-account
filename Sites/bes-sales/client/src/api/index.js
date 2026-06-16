import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' }
});

// Attach token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('bes_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('bes_token');
      localStorage.removeItem('bes_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth ──
export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  me: () => api.get('/auth/me'),
  changePassword: (currentPassword, newPassword) =>
    api.post('/auth/change-password', { currentPassword, newPassword })
};

// ── Daily Periods ──
export const dailyPeriodAPI = {
  getToday: () => api.get('/daily-periods/today'),
  getHistory: (params) => api.get('/daily-periods/history', { params }),
  getById: (id) => api.get(`/daily-periods/${id}`),
  getAuditLog: (params) => api.get('/daily-periods/audit-log', { params }),
  open: (data) => api.post('/daily-periods/open', data),
  close: (id, data) => api.post(`/daily-periods/${id}/close`, data),
  reopen: (id, reason) => api.post(`/daily-periods/${id}/reopen`, { reason }),
  updateTotals: (id, data) => api.patch(`/daily-periods/${id}/totals`, data)
};

// ── Transactions ──
export const transactionAPI = {
  list: (params) => api.get('/transactions', { params }),
  create: (data) => api.post('/transactions', data),
  void: (id, reason) => api.post(`/transactions/${id}/void`, { reason }),
  dailySummary: (date) => api.get('/transactions/daily-summary', { params: { date } }),
  uploadBill: (file) => {
    const data = new FormData();
    data.append('file', file);
    return api.post('/transactions/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  }
};

// ── Purchase Bills ──
export const purchaseAPI = {
  list: (params) => api.get('/transactions/purchases', { params }),
};


// ── Customers ──
export const customerAPI = {
  list: (params) => api.get('/customers', { params }),
  getById: (id) => api.get(`/customers/${id}`),
  create: (data) => api.post('/customers', data),
  update: (id, data) => api.put(`/customers/${id}`, data),
  getLedger: (id, params) => api.get(`/customers/${id}/ledger`, { params }),
  getStatement: (id, params) => api.get(`/customers/${id}/statement`, { params })
};

// ── Suppliers ──
export const supplierAPI = {
  list: (params) => api.get('/suppliers', { params }),
  getById: (id) => api.get(`/suppliers/${id}`),
  create: (data) => api.post('/suppliers', data),
  update: (id, data) => api.put(`/suppliers/${id}`, data),
  getLedger: (id, params) => api.get(`/suppliers/${id}/ledger`, { params })
};

// ── Accounts ──
export const accountAPI = {
  list: (params) => api.get('/accounts', { params }),
  getBalances: () => api.get('/accounts/balances'),
  getLedger: (id, params) => api.get(`/accounts/${id}/ledger`, { params })
};

// ── Expenses ──
export const expenseAPI = {
  getCategories: () => api.get('/expenses/categories'),
  createCategory: (data) => api.post('/expenses/categories', data)
};

// ── Reports ──
export const reportAPI = {
  getDashboard: () => api.get('/reports/dashboard'),
  getDaily: (date) => api.get('/reports/daily', { params: { date } }),
  getRange: (startDate, endDate) => api.get('/reports/range', { params: { start_date: startDate, end_date: endDate } })
};

// ── Users ──
export const userAPI = {
  list: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  uploadAvatar: (id, file) => {
    const fd = new FormData();
    fd.append('avatar', file);
    return api.post(`/users/${id}/avatar`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  removeAvatar: (id) => api.delete(`/users/${id}/avatar`)
};

// ── Settings ──
export const settingsAPI = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
  testSmtp: (data) => api.post('/settings/test-smtp', data || {})
};

// ── Audit Logs ──
export const auditAPI = {
  list: (params) => api.get('/audit', { params }),
  undo: (id) => api.post(`/audit/${id}/undo`)
};

// ── Used Books ──
export const usedBookAPI = {
  list: (params) => api.get('/used-books', { params }),
  getStock: (params) => api.get('/used-books/stock', { params }),
  intake: (data) => api.post('/used-books/intake', data),
  sell: (data) => api.post('/used-books/sell', data),
  sellById: (bookId, data) => api.post(`/used-books/sell-by-id/${bookId}`, data),
  void: (id, reason) => api.post(`/used-books/${id}/void`, { reason })
};

// ── Back-Date Entry ──
export const backdateAPI = {
  submitDay: (data) => api.post('/backdate/submit-day', data)
};

export default api;
