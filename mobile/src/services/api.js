import { apiFetch } from './apiClient';

export const authApi = {
  signup: (payload) =>
    apiFetch('/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => apiFetch('/auth/logout', { method: 'POST' }),
  me: () => apiFetch('/auth/me'),
  updatePreferences: (payload) =>
    apiFetch('/auth/preferences', { method: 'PATCH', body: JSON.stringify(payload) }),
};

export const searchApi = {
  searchLive: (q, category) => {
    const params = new URLSearchParams({ q });
    if (category) params.set('category', category);
    return apiFetch(`/search/live?${params.toString()}`);
  },
  suggestLive: (q) => {
    const params = new URLSearchParams({ q });
    return apiFetch(`/search/suggest?${params.toString()}`);
  },
  getSellers: (token) => {
    const params = new URLSearchParams({ token });
    return apiFetch(`/search/sellers?${params.toString()}`);
  },
};

export const trackApi = {
  trackProduct: (payload) =>
    apiFetch('/track', { method: 'POST', body: JSON.stringify(payload) }),
};

export const catalogApi = {
  getCategories: () => apiFetch('/categories'),
  getRetailers: () => apiFetch('/retailers'),
  getProducts: (paramsObj = {}) => {
    const params = new URLSearchParams();
    Object.entries(paramsObj).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        params.set(key, String(val));
      }
    });
    const qs = params.toString();
    return apiFetch(`/products${qs ? `?${qs}` : ''}`);
  },
  getProduct: (id) => apiFetch(`/products/${id}`),
  getProductPrices: (id) => apiFetch(`/products/${id}/prices`),
  getProductHistory: (id, period = '30d', verifiedOnly = false) =>
    apiFetch(`/products/${id}/history?period=${period}&verifiedOnly=${verifiedOnly}`),
};

export const wishlistApi = {
  list: () => apiFetch('/wishlist'),
  add: (productId) =>
    apiFetch('/wishlist', { method: 'POST', body: JSON.stringify({ productId }) }),
  remove: (wishlistItemId) => apiFetch(`/wishlist/${wishlistItemId}`, { method: 'DELETE' }),
};

export const alertsApi = {
  list: (status) => apiFetch(`/alerts${status && status !== 'all' ? `?status=${status}` : ''}`),
  create: (payload) =>
    apiFetch('/alerts', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, patch) =>
    apiFetch(`/alerts/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: (id) => apiFetch(`/alerts/${id}`, { method: 'DELETE' }),
  checkNow: (id) => apiFetch(`/alerts/${id}/check-now`, { method: 'POST' }),
};

export const notificationsApi = {
  list: (unreadOnly = false) =>
    apiFetch(`/notifications?unreadOnly=${unreadOnly}&limit=30`),
  markRead: (id) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiFetch('/notifications/read-all', { method: 'POST' }),
};

export const logsApi = {
  list: ({ productId, eventType, page = 1, limit = 40 } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (productId) params.set('productId', String(productId));
    if (eventType) params.set('eventType', eventType);
    return apiFetch(`/logs?${params.toString()}`);
  },
};

export const devApi = {
  simulatePrice: (payload) =>
    apiFetch('/dev/simulate-price', { method: 'POST', body: JSON.stringify(payload) }),
};
