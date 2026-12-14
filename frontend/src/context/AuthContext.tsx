"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiFetch } from "@/lib/api";
import { clearTokens, getStoredTokens, saveTokens } from "@/lib/auth";
import type { AuthResponse, User, UserRole } from "@/types/user";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<User>;
  loginWithGoogle: (idToken: string, role?: UserRole) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchCurrentUser(): Promise<User | null> {
  const tokens = getStoredTokens();
  if (!tokens) return null;

  try {
    return await apiFetch<User>("/users/me/", { token: tokens.access });
  } catch {
    clearTokens();
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const profile = await fetchCurrentUser();
    setUser(profile);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((profile) => {
      if (!active) return;
      setUser(profile);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiFetch<AuthResponse>("/auth/token/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    saveTokens({ access: data.access, refresh: data.refresh });
    setUser(data.user);
    return data.user;
  }, []);

  const loginWithGoogle = useCallback(
    async (idToken: string, role: UserRole = "customer") => {
      const data = await apiFetch<AuthResponse>("/users/google-login/", {
        method: "POST",
        body: JSON.stringify({ id_token: idToken, role }),
      });
      saveTokens({ access: data.access, refresh: data.refresh });
      setUser(data.user);
      return data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    const tokens = getStoredTokens();
    if (tokens) {
      await apiFetch("/users/logout/", {
        method: "POST",
        token: tokens.access,
        body: JSON.stringify({ refresh: tokens.refresh }),
      }).catch(() => undefined);
    }
    clearTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
