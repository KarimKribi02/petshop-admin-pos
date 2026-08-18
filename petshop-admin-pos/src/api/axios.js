import axios from 'axios';

export const BACKEND_URL = 
  import.meta.env.VITE_BACKEND_URL || 
  (typeof window !== 'undefined' && window.location.hostname ? `http://${window.location.hostname}:8000` : 'http://192.168.100.236:8000');

export const API_BASE_URL = 
  import.meta.env.VITE_API_BASE_URL || 
  `${BACKEND_URL}/api/v1`;

export const getImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const cleanUrl = url.startsWith('/') ? url : `/${url}`;
  if (!cleanUrl.startsWith('/storage') && !cleanUrl.startsWith('/images')) {
    return `${BACKEND_URL}/storage${cleanUrl}`;
  }
  return `${BACKEND_URL}${cleanUrl}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor: Attach Bearer <token> automatically from localStorage (auth_token)
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor: If API returns 401 Unauthorized, clear localStorage and redirect to /login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.clear();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
