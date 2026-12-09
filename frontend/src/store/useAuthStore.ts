import { create } from 'zustand';
import { queryClient } from '../lib/queryClient';
import { authService } from '../services';

interface AuthUser {
  id: string;
  name: string;
  email: string;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initializeAuth: () => Promise<void>;
  login: (credentials: { email: string; password: string }) => Promise<AuthUser>;
  register: (userData: { name: string; email: string; password: string }) => Promise<AuthUser>;
  logout: () => void;
  clearError: () => void;
  setError: (error: string | null) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  initialized: false,
  loading: true,
  error: null,

  initializeAuth: async () => {
    if (get().initialized) {
      return;
    }

    set({ loading: true });

    try {
      const accessToken = authService.getAccessToken();
      const refreshToken = authService.getRefreshToken();

      if (!accessToken && !refreshToken) {
        set({
          user: null,
          isAuthenticated: false,
          initialized: true,
          loading: false,
          error: null,
        });
        return;
      }

      const response = await authService.initializeSession();
      set({
        user: response.data,
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
      });
    } catch {
      authService.removeTokens();
      set({
        user: null,
        isAuthenticated: false,
        initialized: true,
        loading: false,
      });
    }
  },

  login: async (credentials) => {
    set({ loading: true, error: null });
    try {
      const response = await authService.login(credentials);
      queryClient.clear();
      set({
        user: response.data.user,
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
      });
      return response.data.user;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed';
      set({ loading: false, error: message });
      throw new Error(message);
    }
  },

  register: async (userData) => {
    set({ loading: true, error: null });
    try {
      const response = await authService.register(userData);
      queryClient.clear();
      set({
        user: response.data.user,
        isAuthenticated: true,
        initialized: true,
        loading: false,
        error: null,
      });
      return response.data.user;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed';
      set({ loading: false, error: message });
      throw new Error(message);
    }
  },

  logout: () => {
    authService.logout();
    queryClient.clear();
    set({
      user: null,
      isAuthenticated: false,
      loading: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
  setError: (error) => set({ error }),
}));
