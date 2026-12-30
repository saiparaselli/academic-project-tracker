import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT access token on every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('trackai_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Auto-refresh expired access tokens
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint =
      originalRequest?.url?.includes('/auth/login/') ||
      originalRequest?.url?.includes('/auth/register/') ||
      originalRequest?.url?.includes('/auth/refresh/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem('trackai_refresh_token');
      if (!refreshToken) {
        localStorage.removeItem('trackai_access_token');
        localStorage.removeItem('trackai_refresh_token');
        localStorage.removeItem('trackai_user');
        window.location.href = '/login';
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: refreshToken,
        });
        const newAccess = res.data.access;
        localStorage.setItem('trackai_access_token', newAccess);
        if (res.data.refresh) {
          localStorage.setItem('trackai_refresh_token', res.data.refresh);
        }
        api.defaults.headers.common.Authorization = `Bearer ${newAccess}`;
        processQueue(null, newAccess);
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem('trackai_access_token');
        localStorage.removeItem('trackai_refresh_token');
        localStorage.removeItem('trackai_user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (data.non_field_errors?.length) return data.non_field_errors[0];
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val)) return `${firstKey}: ${val[0]}`;
    if (typeof val === 'string') return `${firstKey}: ${val}`;
  }
  return fallback;
}

export const authAPI = {
  login: (payload) => api.post('/auth/login/', payload),
  register: (payload) => api.post('/auth/register/', payload),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
  me: () => api.get('/auth/me/'),
  updateProfile: (payload) => api.patch('/auth/me/', payload),
  changePassword: (payload) => api.post('/auth/change-password/', payload),
  publicMeta: () => api.get('/auth/meta/'),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard/'),
};

export const departmentsAPI = {
  list: () => api.get('/departments/'),
  create: (data) => api.post('/departments/', data),
  update: (id, data) => api.patch(`/departments/${id}/`, data),
  remove: (id) => api.delete(`/departments/${id}/`),
};

export const batchesAPI = {
  list: (params) => api.get('/batches/', { params }),
  create: (data) => api.post('/batches/', data),
  update: (id, data) => api.patch(`/batches/${id}/`, data),
  remove: (id) => api.delete(`/batches/${id}/`),
};

export const usersAPI = {
  list: (params) => api.get('/users/', { params }),
  faculty: () => api.get('/users/faculty/'),
  students: () => api.get('/users/students/'),
  create: (data) => api.post('/users/', data),
  update: (id, data) => api.patch(`/users/${id}/`, data),
  remove: (id) => api.delete(`/users/${id}/`),
};

export const projectsAPI = {
  list: (params) => api.get('/projects/', { params }),
  get: (id) => api.get(`/projects/${id}/`),
  create: (data) => api.post('/projects/', data),
  update: (id, data) => api.patch(`/projects/${id}/`, data),
  remove: (id) => api.delete(`/projects/${id}/`),
  assignGuide: (id, data) => api.post(`/projects/${id}/assign_guide/`, data),
  recalculate: (id) => api.post(`/projects/${id}/recalculate/`),
  aiAnalysis: (id, persist = true) => api.get(`/projects/${id}/ai_analysis/`, { params: { persist } }),
};

export const milestonesAPI = {
  list: (params) => api.get('/milestones/', { params }),
  create: (data) => api.post('/milestones/', data),
  update: (id, data) => api.patch(`/milestones/${id}/`, data),
  remove: (id) => api.delete(`/milestones/${id}/`),
};

export const tasksAPI = {
  list: (params) => api.get('/tasks/', { params }),
  create: (data) => api.post('/tasks/', data),
  update: (id, data) => api.patch(`/tasks/${id}/`, data),
  remove: (id) => api.delete(`/tasks/${id}/`),
};

export const progressAPI = {
  list: (params) => api.get('/progress-updates/', { params }),
  create: (data) => api.post('/progress-updates/', data),
  update: (id, data) => api.patch(`/progress-updates/${id}/`, data),
  remove: (id) => api.delete(`/progress-updates/${id}/`),
};

export const submissionsAPI = {
  list: (params) => api.get('/submissions/', { params }),
  create: (formData) =>
    api.post('/submissions/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  review: (id, data) => api.post(`/submissions/${id}/review/`, data),
  remove: (id) => api.delete(`/submissions/${id}/`),
};

export const feedbackAPI = {
  list: (params) => api.get('/feedback/', { params }),
  create: (data) => api.post('/feedback/', data),
  remove: (id) => api.delete(`/feedback/${id}/`),
};

export const notificationsAPI = {
  list: () => api.get('/notifications/'),
  unreadCount: () => api.get('/notifications/unread_count/'),
  markRead: (id) => api.post(`/notifications/${id}/mark_read/`),
  markAllRead: () => api.post('/notifications/mark_all_read/'),
};

export const aiAPI = {
  guidance: () => api.get('/ai/guidance/'),
  projectHistory: (projectId) => api.get(`/ai/projects/${projectId}/history/`),
};

export default api;
