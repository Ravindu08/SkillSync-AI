import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
});

let accessToken = localStorage.getItem('skillsync_token') || null;
let activeOrgId = localStorage.getItem('skillsync_org_id') || null;

export function setApiToken(token) {
  accessToken = token;
  if (token) localStorage.setItem('skillsync_token', token);
  else localStorage.removeItem('skillsync_token');
}

export function setApiOrgId(orgId) {
  activeOrgId = orgId;
  if (orgId) localStorage.setItem('skillsync_org_id', orgId);
  else localStorage.removeItem('skillsync_org_id');
}

export function getApiToken() {
  return accessToken;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeOrgId) {
    config.headers['x-organization-id'] = activeOrgId;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post('/api/v1/auth/refresh', {}, { withCredentials: true })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const { data } = await refreshPromise;
        const newToken = data.data.accessToken;
        setApiToken(newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        setApiToken(null);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
