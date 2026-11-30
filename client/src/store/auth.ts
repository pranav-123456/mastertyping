import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PrivateUser } from '@shared';
import { api, setAuthToken, setUnauthorizedHandler } from '@/lib/api';

interface AuthStore {
  token: string | null;
  user: PrivateUser | null;
  ready: boolean;
  setSession: (token: string, user: PrivateUser) => void;
  setUser: (user: PrivateUser) => void;
  logout: () => void;
  refresh: () => Promise<void>;
}

export const useAuth = create<AuthStore>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      ready: false,
      setSession: (token, user) => {
        setAuthToken(token);
        set({ token, user });
      },
      setUser: (user) => set({ user }),
      logout: () => {
        setAuthToken(null);
        set({ token: null, user: null });
      },
      refresh: async () => {
        const { token } = get();
        if (!token) {
          set({ ready: true });
          return;
        }
        setAuthToken(token);
        try {
          const { user } = await api.me();
          set({ user, ready: true });
        } catch {
          // keep the cached user if the server is just unreachable; 401s log out via the handler
          set({ ready: true });
        }
      },
    }),
    {
      name: 'mt-auth',
      version: 1,
      partialize: (s) => ({ token: s.token, user: s.user }),
      onRehydrateStorage: () => (state) => {
        if (state?.token) setAuthToken(state.token);
      },
    },
  ),
);

setUnauthorizedHandler(() => useAuth.getState().logout());
