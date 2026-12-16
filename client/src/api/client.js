import axios from 'axios';
import { removeCookie } from '../utils/cookieStorage';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true // send and receive httpOnly JWT cookie automatically
});

// ! Intercept 401s (expired or invalid session) and clear client session state
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const reqUrl = error.config?.url || '';
      const isAuthRoute =
        reqUrl.includes('/auth/login') ||
        reqUrl.includes('/auth/register') ||
        reqUrl.includes('/auth/forgot-password') ||
        reqUrl.includes('/auth/reset-password') ||
        reqUrl.includes('/auth/me');
      if (!isAuthRoute) {
        removeCookie('token');
        removeCookie('user');
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
        const path = window.location.pathname;
        if (path !== '/login' && path !== '/signup' && path !== '/forgot-password' && path !== '/reset-password') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
