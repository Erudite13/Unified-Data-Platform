import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  token: string | null;
  orgId: string | null;
  userId: string | null;
  email: string | null;
  role: string | null;
  setAuth: (token: string, payload: { orgId: string; sub: string; email: string; role: string }) => void;
  clearAuth: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      orgId: null,
      userId: null,
      email: null,
      role: null,
      setAuth: (token, payload) =>
        set({ token, orgId: payload.orgId, userId: payload.sub, email: payload.email, role: payload.role }),
      clearAuth: () => set({ token: null, orgId: null, userId: null, email: null, role: null }),
      isAuthenticated: () => !!get().token,
    }),
    { name: 'udp-auth' }
  )
);

export function authHeaders(): Record<string, string> {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
