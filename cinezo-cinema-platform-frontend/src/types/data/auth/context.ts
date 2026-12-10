import type { Role } from "@/types/role";

export interface User {
  id: string;
  email: string;
  fullName?: string;
  phone?: string;
  role: Role;
  position?: string;
  cinemaName?: string;
  avatar: string;
  createdAt: string;
  cinemaId?: number | string;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (_email: string, _password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  logout: () => Promise<void>;
  isAdmin: boolean;
  isStaff: boolean;
  isClient: boolean;
  isManagement: boolean;
  refreshUser: () => Promise<void>;
  verifySession: () => Promise<User | null>;
  isLoggingIn: boolean;
}
