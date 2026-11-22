import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loginUser, logoutUser, refreshAuthSession } from "../api/authApi.js";
import { setAccessToken, setUnauthorizedHandler } from "../api/client.js";
import { DEMO_USERS_BY_ROLE } from "../mocks/mockUsers.js";

const AuthContext = createContext(null);
const PREVIEW_STORAGE_KEY = "sht_phase1_preview_role";
const SESSION_FLAG_KEY = "sht_session_active";
const ALLOW_PREVIEW_MODE = !import.meta.env.PROD;

function getInitialPreviewUser() {
  if (!ALLOW_PREVIEW_MODE) return null;
  const savedRole = localStorage.getItem(PREVIEW_STORAGE_KEY);
  return savedRole && DEMO_USERS_BY_ROLE[savedRole] ? DEMO_USERS_BY_ROLE[savedRole] : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getInitialPreviewUser());
  const [isPreviewMode, setIsPreviewMode] = useState(() => Boolean(getInitialPreviewUser()));
  const [isInitializing, setIsInitializing] = useState(() => {
    if (getInitialPreviewUser()) return false;
    return localStorage.getItem(SESSION_FLAG_KEY) === "true";
  });

  const clearAuthState = useCallback(() => {
    setAccessToken(null);
    localStorage.removeItem(PREVIEW_STORAGE_KEY);
    localStorage.removeItem(SESSION_FLAG_KEY);
    localStorage.removeItem("sht_access_token");
    setUser(null);
    setIsPreviewMode(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearAuthState);
    return () => setUnauthorizedHandler(null);
  }, [clearAuthState]);

  // Silently hydrate real session from HttpOnly refresh cookie on reload
  useEffect(() => {
    if (!isInitializing) return undefined;
    let active = true;

    refreshAuthSession()
      .then((res) => {
        if (!active) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
        setIsPreviewMode(false);
      })
      .catch(() => {
        if (!active) return;
        clearAuthState();
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [isInitializing, clearAuthState]);

  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    const res = await loginUser({ email, password, rememberMe });
    localStorage.removeItem(PREVIEW_STORAGE_KEY);
    localStorage.setItem(SESSION_FLAG_KEY, "true");
    setAccessToken(res.accessToken);
    setUser(res.user);
    setIsPreviewMode(false);
    return res.user;
  }, []);

  const loginAsPreviewRole = useCallback((targetRole) => {
    if (!ALLOW_PREVIEW_MODE || !DEMO_USERS_BY_ROLE[targetRole]) return;
    setAccessToken(null);
    localStorage.removeItem(SESSION_FLAG_KEY);
    localStorage.setItem(PREVIEW_STORAGE_KEY, targetRole);
    setUser(DEMO_USERS_BY_ROLE[targetRole]);
    setIsPreviewMode(true);
  }, []);

  const logout = useCallback(async () => {
    const wasRealSession = !isPreviewMode && localStorage.getItem(SESSION_FLAG_KEY) === "true";
    clearAuthState();
    if (wasRealSession) {
      try {
        await logoutUser();
      } catch {
        // Ignore network errors on logout after client state is cleared
      }
    }
  }, [isPreviewMode, clearAuthState]);

  const role = user?.role || null;

  const value = useMemo(
    () => ({
      user,
      role,
      isAuthenticated: Boolean(user),
      isPreviewMode,
      isInitializing,
      allowPreviewMode: ALLOW_PREVIEW_MODE,
      login,
      loginAsPreviewRole,
      logout,
    }),
    [user, role, isPreviewMode, isInitializing, login, loginAsPreviewRole, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
