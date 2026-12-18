import axios from 'axios';
import { cachedFetch, invalidateCache } from '../utils/requestCache';

const API_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/auth/` : '/api/v1/auth/';

// Enable sending cookies with requests
axios.defaults.withCredentials = true;
// Spring Security CSRF configuration
axios.defaults.xsrfCookieName = 'XSRF-TOKEN';
axios.defaults.xsrfHeaderName = 'X-XSRF-TOKEN';

export const getActiveTenantOverrideId = (): number | null => {
  try {
    const saved = sessionStorage.getItem('sa_activeTenant');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.organizationId !== undefined && parsed.organizationId !== null) {
        return Number(parsed.organizationId);
      }
    }
  } catch {
    // ignore storage parse error
  }
  return null;
};

export const authHeader = (overrideTenantId?: number) => {
  const headers: Record<string, string> = {};
  const effectiveTenantId = overrideTenantId !== undefined ? overrideTenantId : getActiveTenantOverrideId();
  if (effectiveTenantId !== null && effectiveTenantId !== undefined) {
    headers['X-Tenant-ID'] = effectiveTenantId.toString();
  }
  
  // Axios drops auto CSRF headers for cross-origin (even different ports on localhost)
  const match = document.cookie.match(new RegExp('(^| )XSRF-TOKEN=([^;]+)'));
  if (match) {
    headers['X-XSRF-TOKEN'] = match[2];
  }
  
  return headers;
};

const RECENT_IDEMPOTENCY_WINDOW_MS = 2000;
const recentIdempotencyKeys = new Map<string, { key: string; ts: number }>();

const generateIdempotencyKey = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `hmcs-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
};

// Automatically attach active society override header and Idempotency-Key for mutations
axios.interceptors.request.use((config) => {
  const activeTenantId = getActiveTenantOverrideId();
  const url = config.url || '';
  const isAuthBootstrap = url.includes('/auth/login') || url.includes('/auth/verify-otp') || url.includes('/auth/setup-mfa') || url.includes('/auth/organizations') || url.includes('/auth/federations');
  if (activeTenantId !== null && !isAuthBootstrap && config.headers && !config.headers['X-Tenant-ID']) {
    config.headers['X-Tenant-ID'] = activeTenantId.toString();
  }

  const method = (config.method || 'get').toLowerCase();
  const isMutating = method === 'post' || method === 'put' || method === 'patch' || method === 'delete';
  const isFormData = typeof FormData !== 'undefined' && config.data instanceof FormData;
  if (isMutating && !isFormData && !isAuthBootstrap && !url.includes('/auth/logout') && config.headers && !config.headers['Idempotency-Key']) {
    let serializedBody = '';
    try {
      serializedBody = typeof config.data === 'string' ? config.data : JSON.stringify(config.data ?? '');
      if (serializedBody.length > 50000) serializedBody = serializedBody.slice(0, 50000);
    } catch {
      serializedBody = '';
    }
    const fingerprint = `${method}:${url}:${serializedBody}`;
    const now = Date.now();
    const cached = recentIdempotencyKeys.get(fingerprint);
    if (cached && now - cached.ts < RECENT_IDEMPOTENCY_WINDOW_MS) {
      config.headers['Idempotency-Key'] = cached.key;
    } else {
      const key = generateIdempotencyKey();
      config.headers['Idempotency-Key'] = key;
      recentIdempotencyKeys.set(fingerprint, { key, ts: now });
      if (recentIdempotencyKeys.size > 100) {
        for (const [k, v] of recentIdempotencyKeys.entries()) {
          if (now - v.ts > RECENT_IDEMPOTENCY_WINDOW_MS) recentIdempotencyKeys.delete(k);
        }
      }
    }
  }

  return config;
});

const clearTabAndAuthState = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('hmcs_active_tab');
  localStorage.removeItem('overrideBranchId');
  sessionStorage.removeItem('sa_activeFederation');
  sessionStorage.removeItem('sa_activeTenant');
  sessionStorage.removeItem('sa_activeBranch');
};

// Add a global interceptor to handle expired tokens
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // If we get an unauthorized response, the token is likely expired.
      const currentUrl = window.location.pathname;
      if (currentUrl !== '/' && currentUrl !== '/login') {
        clearTabAndAuthState();
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export const getTenantCode = (): string => {
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'hikkaduwa'; // Default tenant for local development
  }
  return hostname.split('.')[0];
};

export const login = async (username: string, password: string) => {
  const response = await axios.post(API_URL + 'login', {
    username,
    password,
  });
  if (response.data.username) {
    const userObj = {
      ...response.data,
      tenantId: response.data.tenantId
    };
    delete userObj.token;
    localStorage.setItem('user', JSON.stringify(userObj));
    localStorage.removeItem('hmcs_active_tab');
    localStorage.removeItem('overrideBranchId');
    sessionStorage.removeItem('sa_activeFederation');
    sessionStorage.removeItem('sa_activeTenant');
    sessionStorage.removeItem('sa_activeBranch');
  }
  return response.data;
};

export const verifyOtp = async (tempToken: string, otp: string) => {
  const response = await axios.post(API_URL + 'verify-otp', {
    tempToken,
    otp,
  });
  if (response.data.username) {
    const userObj = {
      ...response.data,
      tenantId: response.data.tenantId
    };
    delete userObj.token;
    localStorage.setItem('user', JSON.stringify(userObj));
    localStorage.removeItem('hmcs_active_tab');
    localStorage.removeItem('overrideBranchId');
    sessionStorage.removeItem('sa_activeFederation');
    sessionStorage.removeItem('sa_activeTenant');
    sessionStorage.removeItem('sa_activeBranch');
  }
  return response.data;
};

export const setupMfa = async (tempToken: string, method: string) => {
  const response = await axios.post(API_URL + 'setup-mfa', {
    tempToken,
    method,
  });
  return response.data;
};

export const logout = async () => {
  try {
    await axios.post(API_URL + 'logout');
  } catch (err) {
    // Ignore errors during logout
  }
  invalidateCache();
  clearTabAndAuthState();
  sessionStorage.clear();
};

export const getCurrentUser = () => {
  const userStr = localStorage.getItem('user');
  if (userStr) {
    const user = JSON.parse(userStr);
    const overrideBranchId = localStorage.getItem('overrideBranchId');
    if (overrideBranchId && (user.role === 'ORGANIZATION_ADMIN' || user.role === 'AUDITOR' || user.role === 'FED_ADMIN' || user.role === 'PLATFORM_ADMIN')) {
      user.branchId = overrideBranchId.includes(':') ? parseInt(overrideBranchId.split(':').pop() || '1', 10) : parseInt(overrideBranchId, 10);
    } else if (typeof user.branchId === 'string' && user.branchId.includes(':')) {
      user.branchId = parseInt(user.branchId.split(':').pop() || '1', 10);
    } else if (typeof user.branchId === 'string') {
      user.branchId = parseInt(user.branchId, 10);
    }
    return user;
  }
  return null;
};

export const filterByBranch = (data: any[]) => {
  const userStr = localStorage.getItem('user');
  const overrideBranchId = localStorage.getItem('overrideBranchId');
  if (userStr && overrideBranchId) {
    const user = JSON.parse(userStr);
    if (user.role === 'ORGANIZATION_ADMIN' || user.role === 'AUDITOR' || user.role === 'FED_ADMIN' || user.role === 'PLATFORM_ADMIN') {
      const bId = parseInt(overrideBranchId, 10);
      return data.filter(item => {
        const itemBranchId = item.branchId !== undefined ? item.branchId : item.registeredBranchId;
        return itemBranchId === bId;
      });
    }
  }
  return data;
};

export interface UserDTO {
  userId?: string;
  username: string;
  fullName: string;
  role: string;
  branchId: number;
  federationId?: number | null;
  status: string;
  password?: string;
  email?: string;
  mfaType?: string;
  totpSecret?: string;
}

export interface FederationDTO {
  federationId: number;
  name: string;
  code: string;
  status: string;
  createdAt?: string;
  organizationCount?: number;
}

export const getFederations = async (): Promise<FederationDTO[]> => {
  const response = await axios.get(API_URL + 'federations', { headers: authHeader(0) });
  return response.data;
};

export const createFederation = async (data: { name: string; code?: string }): Promise<FederationDTO> => {
  const response = await axios.post(API_URL + 'federations', data, { headers: authHeader(0) });
  return response.data;
};

export const updateFederationStatus = async (federationId: number, status: string): Promise<any> => {
  const response = await axios.put(API_URL + `federations/${federationId}/status`, { status }, { headers: authHeader(0) });
  return response.data;
};

export const updateOrganizationFederation = async (organizationId: number, federationId: number): Promise<any> => {
  const response = await axios.put(API_URL + `organizations/${organizationId}/federation`, { federationId }, { headers: authHeader(0) });
  return response.data;
};

export const getUsers = async (overrideTenantId?: number): Promise<UserDTO[]> => {
  const response = await axios.get(API_URL + 'users', { headers: authHeader(overrideTenantId) });
  return response.data;
};

export const createUser = async (user: UserDTO, overrideTenantId?: number): Promise<UserDTO> => {
  const response = await axios.post(API_URL + 'users', user, { headers: authHeader(overrideTenantId) });
  return response.data;
};

export const createLoanCommittee = async (organizationId: number, data: any): Promise<any> => {
  const response = await axios.post(API_URL + `organizations/${organizationId}/committees`, data, { headers: authHeader() });
  return response.data;
};

export const updateOrganizationStatus = async (organizationId: number, status: string): Promise<any> => {
  const response = await axios.put(API_URL + `organizations/${organizationId}/status`, { status }, { headers: authHeader(0) });
  return response.data;
};

export const deleteOrganization = async (organizationId: number): Promise<any> => {
  const response = await axios.delete(API_URL + `organizations/${organizationId}`, { headers: authHeader(0) });
  return response.data;
};

export const updateUser = async (userId: string, user: UserDTO, overrideTenantId?: number): Promise<UserDTO> => {
  const response = await axios.put(API_URL + 'users/' + userId, user, { headers: authHeader(overrideTenantId) });
  return response.data;
};

export const deleteUser = async (userId: string, overrideTenantId?: number): Promise<void> => {
  await axios.delete(API_URL + 'users/' + userId, { headers: authHeader(overrideTenantId) });
};

export interface RoleDTO {
  roleId: number;
  roleName: string;
  description?: string;
}

export const getRoles = async (): Promise<RoleDTO[]> => {
  const response = await axios.get(API_URL + 'users/roles', { headers: authHeader() });
  return response.data;
};

export interface SystemStatusDTO {
  dbConnected: boolean;
  dbUptimeSeconds: number;
  authUptimeSeconds: number;
  servicesUp: number;
  servicesTotal: number;
  services: Record<string, boolean>;
  dailyBackup: {
    status: string;
    executionTime: string | null;
    details: string | null;
  } | null;
  checkedAt: string;
}

export const getSystemStatus = (): Promise<SystemStatusDTO> => {
  return cachedFetch(
    'global:system-status',
    async () => {
      const response = await axios.get<SystemStatusDTO>(API_URL + 'system-status', { headers: authHeader() });
      return response.data;
    },
    30000
  );
};
