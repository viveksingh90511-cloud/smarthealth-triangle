import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { loginUser, logoutUser, refreshAuthSession } from "../api/authApi.js";
import { setAccessToken, setUnauthorizedHandler } from "../api/client.js";
import { fetchMyAvatarBlobUrl } from "../api/usersApi.js";
import { DEMO_USERS_BY_ROLE } from "../mocks/mockUsers.js";

const AuthContext = createContext(null);
const PREVIEW_STORAGE_KEY = "sht_phase1_preview_role";
const PREVIEW_AVATAR_PREFIX = "sht_preview_avatar_";
const SESSION_FLAG_KEY = "sht_session_active";
const ALLOW_PREVIEW_MODE = !import.meta.env.PROD;

function getPreviewAvatarKey(role) {
  return role ? `${PREVIEW_AVATAR_PREFIX}${role}` : null;
}

function readPreviewAvatar(role) {
  const key = getPreviewAvatarKey(role);
  if (!key) return null;
  try {
    return localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

function getInitialPreviewUser() {
  if (!ALLOW_PREVIEW_MODE) return null;
  const savedRole = localStorage.getItem(PREVIEW_STORAGE_KEY);
  const baseUser = savedRole && DEMO_USERS_BY_ROLE[savedRole] ? DEMO_USERS_BY_ROLE[savedRole] : null;
  if (!baseUser) return null;
  const savedAvatar = readPreviewAvatar(savedRole);
  return savedAvatar ? { ...baseUser, profilePhotoUrl: savedAvatar } : baseUser;
}

function safeRevokeObjectUrl(url) {
  if (
    url &&
    typeof url === "string" &&
    url.startsWith("blob:") &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore cleanup errors
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getInitialPreviewUser());
  const [isPreviewMode, setIsPreviewMode] = useState(() => Boolean(getInitialPreviewUser()));
  const [isInitializing, setIsInitializing] = useState(() => {
    if (getInitialPreviewUser()) return false;
    return localStorage.getItem(SESSION_FLAG_KEY) === "true";
  });
  const [avatarUrl, setAvatarUrl] = useState(() => {
    const initial = getInitialPreviewUser();
    return initial?.profilePhotoUrl || null;
  });
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarReloadTick, setAvatarReloadTick] = useState(0);
  const activeBlobUrlRef = useRef(null);

  const role = user?.role || null;

  const replaceAvatarUrl = useCallback((nextUrl) => {
    if (activeBlobUrlRef.current && activeBlobUrlRef.current !== nextUrl) {
      safeRevokeObjectUrl(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    if (nextUrl && typeof nextUrl === "string" && nextUrl.startsWith("blob:")) {
      activeBlobUrlRef.current = nextUrl;
    }
    setAvatarUrl(nextUrl || null);
  }, []);

  const clearAuthState = useCallback(() => {
    setAccessToken(null);
    localStorage.removeItem(PREVIEW_STORAGE_KEY);
    localStorage.removeItem(SESSION_FLAG_KEY);
    localStorage.removeItem("sht_access_token");
    replaceAvatarUrl(null);
    setUser(null);
    setIsPreviewMode(false);
  }, [replaceAvatarUrl]);

  useEffect(() => {
    setUnauthorizedHandler(clearAuthState);
    return () => setUnauthorizedHandler(null);
  }, [clearAuthState]);

  useEffect(() => () => {
    safeRevokeObjectUrl(activeBlobUrlRef.current);
  }, []);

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

  // Synchronize authenticated or preview profile photo across Navbar & Portals
  useEffect(() => {
    let active = true;

    if (!user) {
      replaceAvatarUrl(null);
      setAvatarLoading(false);
      return undefined;
    }

    if (isPreviewMode) {
      const stored = readPreviewAvatar(role);
      replaceAvatarUrl(stored || (user.profilePhotoUrl?.startsWith("data:") ? user.profilePhotoUrl : null));
      setAvatarLoading(false);
      return undefined;
    }

    const photoRef = user.profilePhotoUrl || "";
    if (!photoRef) {
      replaceAvatarUrl(null);
      setAvatarLoading(false);
      return undefined;
    }

    if (photoRef.startsWith("data:") || photoRef.startsWith("blob:")) {
      replaceAvatarUrl(photoRef);
      setAvatarLoading(false);
      return undefined;
    }

    setAvatarLoading(true);
    fetchMyAvatarBlobUrl(user.profilePhotoUpdatedAt || photoRef)
      .then((objectUrl) => {
        if (!active) {
          safeRevokeObjectUrl(objectUrl);
          return;
        }
        replaceAvatarUrl(objectUrl);
      })
      .catch(() => {
        if (active) replaceAvatarUrl(null);
      })
      .finally(() => {
        if (active) setAvatarLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    user,
    user?.profilePhotoUrl,
    user?.profilePhotoUpdatedAt,
    isPreviewMode,
    role,
    avatarReloadTick,
    replaceAvatarUrl,
  ]);

  const updateUser = useCallback((nextUserOrUpdater) => {
    setUser((prev) => {
      if (!prev && typeof nextUserOrUpdater === "function") return prev;
      if (typeof nextUserOrUpdater === "function") {
        return nextUserOrUpdater(prev);
      }
      if (!nextUserOrUpdater) return prev;
      return prev ? { ...prev, ...nextUserOrUpdater } : nextUserOrUpdater;
    });
  }, []);

  const setPreviewAvatar = useCallback(
    (dataUrl) => {
      const key = getPreviewAvatarKey(role);
      if (key && dataUrl) {
        try {
          localStorage.setItem(key, dataUrl);
        } catch {
          // Ignore quota issues in restricted browsers
        }
      }
      replaceAvatarUrl(dataUrl || null);
      setUser((prev) => (prev ? { ...prev, profilePhotoUrl: dataUrl || "" } : prev));
    },
    [role, replaceAvatarUrl]
  );

  const clearPreviewAvatar = useCallback(() => {
    const key = getPreviewAvatarKey(role);
    if (key) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
    replaceAvatarUrl(null);
    setUser((prev) => (prev ? { ...prev, profilePhotoUrl: "" } : prev));
  }, [role, replaceAvatarUrl]);

  const refreshAvatar = useCallback(() => {
    setAvatarReloadTick((n) => n + 1);
  }, []);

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
    const savedAvatar = readPreviewAvatar(targetRole);
    const nextUser = savedAvatar
      ? { ...DEMO_USERS_BY_ROLE[targetRole], profilePhotoUrl: savedAvatar }
      : DEMO_USERS_BY_ROLE[targetRole];
    setUser(nextUser);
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

  const value = useMemo(
    () => ({
      user,
      role,
      avatarUrl,
      avatarLoading,
      isAuthenticated: Boolean(user),
      isPreviewMode,
      isInitializing,
      allowPreviewMode: ALLOW_PREVIEW_MODE,
      login,
      loginAsPreviewRole,
      logout,
      updateUser,
      setPreviewAvatar,
      clearPreviewAvatar,
      refreshAvatar,
    }),
    [
      user,
      role,
      avatarUrl,
      avatarLoading,
      isPreviewMode,
      isInitializing,
      login,
      loginAsPreviewRole,
      logout,
      updateUser,
      setPreviewAvatar,
      clearPreviewAvatar,
      refreshAvatar,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
