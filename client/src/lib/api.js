const BASE = import.meta.env.VITE_API_URL || '';

let authToken = null;
let onUnauthorized = null;

export const setToken = (token) => { authToken = token; };
export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler; };

/**
 * Thin fetch wrapper: injects the bearer token, unwraps JSON, and turns any
 * non-2xx into an Error carrying the server's message so the UI can show it.
 */
async function request(path, { method = 'GET', body, isForm = false, signal } = {}) {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    signal,
    body: isForm ? body : body ? JSON.stringify(body) : undefined
  });

  if (response.status === 401 && onUnauthorized) onUnauthorized();

  const text = await response.text();
  const data = text ? safeParse(text) : null;

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

const safeParse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
};

export const api = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
  form: (path, formData, method = 'POST') => request(path, { method, body: formData, isForm: true })
};
