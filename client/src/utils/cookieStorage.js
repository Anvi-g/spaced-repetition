// Cookie storage utility replacing localStorage
// Provides standard get, set, and remove methods for browser cookies

export const getCookie = (name) => {
  if (typeof document === 'undefined') return null;
  const nameEQ = `${encodeURIComponent(name)}=`;
  const cookies = document.cookie ? document.cookie.split(';') : [];
  for (let i = 0; i < cookies.length; i++) {
    let c = cookies[i].trim();
    if (c.indexOf(nameEQ) === 0) {
      try {
        return decodeURIComponent(c.substring(nameEQ.length));
      } catch (e) {
        return c.substring(nameEQ.length);
      }
    }
  }
  return null;
};

export const setCookie = (name, value, days = 7) => {
  if (typeof document === 'undefined') return;
  let expires = '';
  if (days) {
    const date = new Date();
    date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
    expires = `; expires=${date.toUTCString()}`;
  }
  const serialized = typeof value === 'object' ? JSON.stringify(value) : String(value);
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(serialized || '')}${expires}; path=/; SameSite=Lax`;
};

export const removeCookie = (name) => {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; Max-Age=-99999999; path=/; SameSite=Lax`;
};

export default {
  get: getCookie,
  set: setCookie,
  remove: removeCookie
};
