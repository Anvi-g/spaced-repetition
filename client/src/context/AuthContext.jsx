import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/client';
import { getCookie, setCookie, removeCookie } from '../utils/cookieStorage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUserCookie = getCookie('user');
    if (savedUserCookie) {
      try {
        return typeof savedUserCookie === 'object' ? savedUserCookie : JSON.parse(savedUserCookie);
      } catch (e) {
        return null;
      }
    }
    // Fallback and migrate from localStorage if present
    if (typeof localStorage !== 'undefined') {
      const savedLocal = localStorage.getItem('user');
      if (savedLocal) {
        try {
          const parsed = JSON.parse(savedLocal);
          setCookie('user', parsed);
          localStorage.removeItem('user');
          return parsed;
        } catch (e) {}
      }
    }
    return null;
  });

  const [token, setToken] = useState(() => {
    const savedTokenCookie = getCookie('token');
    if (savedTokenCookie) return savedTokenCookie;
    // Fallback and migrate from localStorage if present
    if (typeof localStorage !== 'undefined') {
      const savedTokenLocal = localStorage.getItem('token');
      if (savedTokenLocal) {
        setCookie('token', savedTokenLocal);
        localStorage.removeItem('token');
        return savedTokenLocal;
      }
    }
    return null;
  });

  const [loading, setLoading] = useState(true);

  // ! Verify session on initial app mount using cookie
  useEffect(() => {
    const verifyUser = async () => {
      const storedToken = getCookie('token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          setUser(res.data.user);
          setCookie('user', res.data.user);
        } catch (err) {
          console.warn('Session verification failed, clearing cookie credentials:', err.message);
          removeCookie('token');
          removeCookie('user');
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
          }
          setUser(null);
          setToken(null);
        }
      }
      setLoading(false);
    };

    verifyUser();
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: receivedToken, user: receivedUser } = res.data;
    setCookie('token', receivedToken);
    setCookie('user', receivedUser);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    setToken(receivedToken);
    setUser(receivedUser);
    return receivedUser;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    const { token: receivedToken, user: receivedUser } = res.data;
    setCookie('token', receivedToken);
    setCookie('user', receivedUser);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    setToken(receivedToken);
    setUser(receivedUser);
    return receivedUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // ignore network errors on logout
    }
    removeCookie('token');
    removeCookie('user');
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
