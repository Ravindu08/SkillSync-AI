import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setApiToken, setApiOrgId, getApiToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [activeOrgId, setActiveOrgIdState] = useState(
    localStorage.getItem('skillsync_org_id') || null
  );
  const [loading, setLoading] = useState(true);

  const selectOrganization = useCallback((orgId) => {
    setActiveOrgIdState(orgId);
    setApiOrgId(orgId);
  }, []);

  const hydrate = useCallback(async () => {
    if (!getApiToken()) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      const mems = data.data.memberships || [];
      setMemberships(mems);

      const saved = localStorage.getItem('skillsync_org_id');
      const validSaved = mems.find((m) => m.organizationId?._id === saved);
      if (validSaved) {
        selectOrganization(saved);
      } else if (mems.length > 0) {
        selectOrganization(mems[0].organizationId._id);
      }
    } catch {
      setApiToken(null);
      setUser(null);
      setMemberships([]);
    } finally {
      setLoading(false);
    }
  }, [selectOrganization]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    setApiToken(data.data.accessToken);
    setUser(data.data.user);
    const mems = data.data.memberships || [];
    setMemberships(mems);
    if (mems.length > 0) {
      selectOrganization(mems[0].organizationId._id);
    }
    return data.data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    setApiToken(data.data.accessToken);
    setUser(data.data.user);
    const mems = data.data.memberships || [];
    setMemberships(mems);
    if (mems.length > 0) {
      selectOrganization(mems[0].organizationId._id);
    }
    return data.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    setApiToken(null);
    setApiOrgId(null);
    setUser(null);
    setMemberships([]);
    setActiveOrgIdState(null);
  };

  const activeMembership = memberships.find(
    (m) => m.organizationId?._id === activeOrgId
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        activeOrgId,
        activeMembership,
        activeRole: activeMembership?.role || null,
        loading,
        login,
        register,
        logout,
        selectOrganization,
        refreshAuth: hydrate,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
