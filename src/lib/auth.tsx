import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, authApi, type AuthUser } from "./api";

/**
 * Session state for the app.
 *
 * "account" is a real user with an HttpOnly session cookie.
 * "demo" is a local-only tour: no cookie, no server data, no writes.
 */

export type AuthStatus = "loading" | "anon" | "account" | "demo";

const DEMO_FLAG = "bnm.demo.session";
/** The single-file export has no server, so it always runs the demo. */
const SINGLE_FILE = Boolean(import.meta.env.VITE_SINGLE_FILE);

function readDemoFlag() {
  try {
    return sessionStorage.getItem(DEMO_FLAG) === "1";
  } catch {
    return false;
  }
}

function writeDemoFlag(on: boolean) {
  try {
    if (on) sessionStorage.setItem(DEMO_FLAG, "1");
    else sessionStorage.removeItem(DEMO_FLAG);
  } catch {
    /* private mode */
  }
}

interface AuthValue {
  status: AuthStatus;
  user: AuthUser | null;
  demo: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<string>;
  recover: (email: string, recoveryCode: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  startDemo: () => void;
  exitDemo: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);

  const applyUser = useCallback((next: AuthUser | null) => {
    setUser(next);
    setStatus(next ? "account" : readDemoFlag() ? "demo" : "anon");
  }, []);

  useEffect(() => {
    if (SINGLE_FILE) {
      writeDemoFlag(true);
      setStatus("demo");
      return undefined;
    }
    let active = true;
    authApi
      .me()
      .then((next) => {
        if (active) applyUser(next);
      })
      .catch(() => {
        // A server problem must not look like a fake login: fall back to the
        // signed-out screen and let the user retry.
        if (active) applyUser(null);
      });
    return () => {
      active = false;
    };
  }, [applyUser]);

  const refresh = useCallback(async () => {
    const next = await authApi.me();
    applyUser(next);
  }, [applyUser]);

  const login = useCallback(async (email: string, password: string) => {
    const { user: next } = await authApi.login(email, password);
    writeDemoFlag(false);
    setUser(next);
    setStatus("account");
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const { user: next, recoveryCode } = await authApi.register(name, email, password);
    writeDemoFlag(false);
    setUser(next);
    setStatus("account");
    return recoveryCode;
  }, []);

  const recover = useCallback(async (email: string, recoveryCode: string, password: string) => {
    await authApi.recover(email, recoveryCode, password);
    setUser(null);
    setStatus("anon");
  }, []);

  const logout = useCallback(async () => {
    if (status === "account") {
      try {
        await authApi.logout();
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) {
          /* still clear the local view below */
        }
      }
    }
    writeDemoFlag(false);
    setUser(null);
    setStatus("anon");
  }, [status]);

  const startDemo = useCallback(() => {
    writeDemoFlag(true);
    setUser(null);
    setStatus("demo");
  }, []);

  const exitDemo = useCallback(() => {
    writeDemoFlag(false);
    setStatus("anon");
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ status, user, demo: status === "demo", login, register, recover, logout, startDemo, exitDemo, refresh }),
    [status, user, login, register, recover, logout, startDemo, exitDemo, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
