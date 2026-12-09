const DEFAULT_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '';

let clientConfig = {
  baseUrl: DEFAULT_BASE_URL,
  onUnauthorized: null,
  onForbidden: null,
};

export function configureApiClient({ baseUrl, onUnauthorized, onForbidden } = {}) {
  clientConfig = {
    baseUrl: baseUrl !== undefined ? baseUrl : clientConfig.baseUrl,
    onUnauthorized: onUnauthorized !== undefined ? onUnauthorized : clientConfig.onUnauthorized,
    onForbidden: onForbidden !== undefined ? onForbidden : clientConfig.onForbidden,
  };
}

export function resetApiClientConfig() {
  clientConfig = {
    baseUrl: DEFAULT_BASE_URL,
    onUnauthorized: null,
    onForbidden: null,
  };
}

function resolveUrl(pathOrUrl) {
  if (!pathOrUrl) return clientConfig.baseUrl || '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = clientConfig.baseUrl || '';
  return `${base}${pathOrUrl}`;
}

export async function apiFetch(pathOrUrl, options = {}) {
  const {
    token: explicitToken,
    skipAuthHandlers = false,
    headers: customHeaders = {},
    ...fetchOptions
  } = options;

  const storedToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const authToken = explicitToken !== undefined ? explicitToken : storedToken;

  const headers = { ...customHeaders };
  if (authToken && !headers.Authorization && !headers.authorization) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(resolveUrl(pathOrUrl), {
    ...fetchOptions,
    headers,
  });

  if (!skipAuthHandlers) {
    if (response.status === 401 && typeof clientConfig.onUnauthorized === 'function') {
      await clientConfig.onUnauthorized(response);
    } else if (response.status === 403 && typeof clientConfig.onForbidden === 'function') {
      await clientConfig.onForbidden(response);
    }
  }

  return response;
}

async function requestJson(method, pathOrUrl, body, options = {}) {
  const headers = { ...(options.headers || {}) };
  let serializedBody = body;

  if (body !== undefined && body !== null && typeof body !== 'string' && !(body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    serializedBody = JSON.stringify(body);
  }

  const response = await apiFetch(pathOrUrl, {
    ...options,
    method,
    headers,
    body: method === 'GET' || method === 'DELETE' ? undefined : serializedBody,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.message || data.error || `HTTP ${response.status}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const apiClient = {
  fetch: apiFetch,
  get: (url, options) => requestJson('GET', url, undefined, options),
  post: (url, body, options) => requestJson('POST', url, body, options),
  put: (url, body, options) => requestJson('PUT', url, body, options),
  patch: (url, body, options) => requestJson('PATCH', url, body, options),
  delete: (url, options) => requestJson('DELETE', url, undefined, options),
};

export default apiClient;
