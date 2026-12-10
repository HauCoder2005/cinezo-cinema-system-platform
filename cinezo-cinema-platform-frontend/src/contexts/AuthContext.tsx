"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import {
  UserRole,
  isAdmin,
  isStaff,
  isClient,
  isManagementRole,
} from "@/types/role";
import { Auth, useLoginMutation } from "@/types/data/auth/auth";
import type { AuthContextType, User } from "@/types/data/auth/context";
import {
  bumpAuthEpoch,
  clearCsrfTokenCache,
  getAuthEpoch,
  isSessionRejected,
} from "@/lib/api-client";
import { clearPendingAuthRedirect } from "@/utils/auth-redirect";
export type { User } from "@/types/data/auth/context";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeUserPayload(userData: any): User {
  return {
    id: String(userData.id || userData.userId || ""),
    email: userData.email,
    fullName: userData.fullName || userData.full_name || userData.name,
    phone: userData.phone,
    role: userData.role || UserRole.CLIENT,
    position: userData.position,
    cinemaName:
      userData.cinemaName ||
      userData.cinema_name ||
      userData.cinema?.name,
    avatar: userData.avatarUrl || userData.avatar || "",
    createdAt: userData.createdAt || "",
    cinemaId: userData.cinemaId != null ? userData.cinemaId : undefined,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const { mutateAsync: loginAsync, isPending: isLoggingIn } = useLoginMutation();

  const verifySession = useCallback(async (): Promise<User | null> => {
    const epochAtStart = getAuthEpoch();
    try {
      const response = await Auth.getMe();
      const userData = response.data?.data || response.data;
      const normalized = userData ? normalizeUserPayload(userData) : null;
      // A login/logout finished while this check was in flight: its result wins.
      if (epochAtStart === getAuthEpoch()) setUser(normalized);
      return normalized;
    } catch (error) {
      // Only a definitive 401 ends the session; network errors, timeouts and
      // 5xx keep the current user so a transient failure does not log them out.
      if (epochAtStart === getAuthEpoch() && isSessionRejected(error)) {
        setUser(null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  useEffect(() => {
    const handleAuthRefreshFailed = () => {
      setUser(null);
    };

    window.addEventListener("authRefreshFailed", handleAuthRefreshFailed);
    return () => {
      window.removeEventListener("authRefreshFailed", handleAuthRefreshFailed);
    };
  }, []);

  const login = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ success: boolean; error?: string; user?: User }> => {
      try {
        await loginAsync({ email, password });
        // Invalidate refreshes/session checks started before this login.
        bumpAuthEpoch();

        const meResponse = await Auth.getMe();
        const userData = meResponse.data?.data || meResponse.data;

        if (userData) {
          const loggedInUser = normalizeUserPayload(userData);
          setUser(loggedInUser);
          return { success: true, user: loggedInUser };
        }

        return { success: false, error: "Không thể lấy thông tin tài khoản" };
      } catch (error: any) {
        return {
          success: false,
          error:
            error?.response?.data?.message ||
            error?.message ||
            "Đăng nhập thất bại",
        };
      }
    },
    [loginAsync],
  );

  const logout = useCallback(async () => {
    try {
      await Auth.logout();
    } catch (error) {
      console.error("Logout request error:", error);
    } finally {
      clearPendingAuthRedirect();
      clearCsrfTokenCache();
      bumpAuthEpoch();
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    await verifySession();
  }, [verifySession]);

  const contextValue = useMemo<AuthContextType>(
    () => ({
      user,
      loading,
      isAuthenticated: !!user,
      login,
      logout,
      isAdmin: user ? isAdmin(user.role) : false,
      isStaff: user ? isStaff(user.role) : false,
      isClient: user ? isClient(user.role) : false,
      isManagement: user ? isManagementRole(user.role) : false,
      refreshUser,
      verifySession,
      isLoggingIn,
    }),
    [user, loading, login, logout, refreshUser, verifySession, isLoggingIn],
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
