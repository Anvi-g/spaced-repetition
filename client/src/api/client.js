import axios from 'axios';
import { getCookie, removeCookie } from '../utils/cookieStorage';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  withCredentials: true // send and receive cookies with requests
});

// ! Automatically attach JWT token from cookies to every outgoing request
api.interceptors.request.use(
  (config) => {
    const token = getCookie('token') || (typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ! Intercept 401s (expired or invalid token) and clear session cookies
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Don't loop if already on login/register endpoints
      const isAuthRoute = error.config.url.includes('/auth/login') || error.config.url.includes('/auth/register');
      if (!isAuthRoute) {
        removeCookie('token');
        removeCookie('user');
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
