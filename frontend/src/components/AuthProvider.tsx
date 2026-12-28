"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ApiError, identityRequest, type AuthResult, type User, type UserPatch } from "@/lib/identity";

type Credentials = { email: string; password: string; display_name?: string; confirm_password?: string };
type AuthContextValue = {
  user: User | null; status: "loading" | "authenticated" | "guest" | "error";
  refresh: () => Promise<void>;
  authenticate: (mode: "login" | "register", data: Credentials) => Promise<void>;
  logout: () => Promise<void>;
  update: (data: UserPatch) => Promise<void>;
  request: <T>(path: string, options?: RequestInit) => Promise<T>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [csrf, setCsrf] = useState("");
  const [status, setStatus] = useState<AuthContextValue["status"]>("loading");

  const refresh = useCallback(async () => {
    setStatus("loading");
    try {
      const result = await identityRequest<AuthResult>("/api/auth/me");
      setUser(result.user); setCsrf(result.csrf_token); setStatus("authenticated");
    } catch (error) {
      setUser(null); setCsrf("");
      setStatus(error instanceof ApiError && error.status === 401 ? "guest" : "error");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const expired = () => { setUser(null); setCsrf(""); setStatus("guest"); };
    window.addEventListener("cosmiclens:session-expired", expired);
    return () => window.removeEventListener("cosmiclens:session-expired", expired);
  }, []);
  useEffect(() => {
    const preference = user?.preferences.theme;
    document.documentElement.dataset.theme = preference === "light" ? "cream" : preference === "dark" ? "lavender" : "sky";
  }, [user?.preferences.theme]);

  async function authenticate(mode: "login" | "register", data: Credentials) {
    const result = await identityRequest<AuthResult>(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(data) });
    setUser(result.user); setCsrf(result.csrf_token); setStatus("authenticated");
  }
  async function logout() {
    try { await identityRequest<void>("/api/auth/logout", { method: "POST" }, csrf); }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
    }
    setUser(null); setCsrf(""); setStatus("guest");
  }
  async function update(data: UserPatch) {
    try {
      const result = await identityRequest<User>("/api/users/me", { method: "PATCH", body: JSON.stringify(data) }, csrf);
      setUser(result);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null); setCsrf(""); setStatus("guest");
      }
      throw error;
    }
  }
  async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    return identityRequest<T>(path, options, options.method && options.method !== "GET" ? csrf : undefined);
  }
  return <AuthContext.Provider value={{ user, status, refresh, authenticate, logout, update, request }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth requires AuthProvider");
  return context;
}
