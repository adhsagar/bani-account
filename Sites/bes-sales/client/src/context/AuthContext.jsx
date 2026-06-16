import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../api';
import { can, canVisit, hasMinRole, ROLE_LABELS } from '../utils/permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('bes_token');
    const savedUser = localStorage.getItem('bes_user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
      authAPI.me()
        .then(res => {
          setUser(res.data.user);
          localStorage.setItem('bes_user', JSON.stringify(res.data.user));
        })
        .catch(() => {
          localStorage.removeItem('bes_token');
          localStorage.removeItem('bes_user');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (username, password) => {
    const res = await authAPI.login(username, password);
    localStorage.setItem('bes_token', res.data.token);
    localStorage.setItem('bes_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem('bes_token');
    localStorage.removeItem('bes_user');
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const res = await authAPI.me();
      setUser(res.data.user);
      localStorage.setItem('bes_user', JSON.stringify(res.data.user));
    } catch {
      // silently ignore
    }
  };

  // ── Convenience role helpers ──────────────────────────────────
  const role = user?.role;
  const isOwner      = role === 'super_admin';
  const isAdmin      = hasMinRole(role, 'admin');
  const isAccountant = hasMinRole(role, 'accountant');
  const isStaff      = hasMinRole(role, 'staff');
  const roleLabel    = ROLE_LABELS[role] || role;

  /**
   * Check if the logged-in user can perform a named action.
   * Usage:  const { userCan } = useAuth();
   *         {userCan('sales_void') && <button>Void</button>}
   */
  const userCan = (action) => can(role, action);

  /**
   * Check if the logged-in user can visit a page path.
   */
  const userCanVisit = (path) => canVisit(role, path);

  return (
    <AuthContext.Provider value={{
      user, login, logout, refreshUser, loading,
      // role flags
      role, isOwner, isAdmin, isAccountant, isStaff, roleLabel,
      // permission helpers
      userCan, userCanVisit,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
