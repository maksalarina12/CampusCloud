import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@campuscloud/shared";
import { accessToken, api, setAccessToken } from "./api";
interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}
const AuthContext = createContext<AuthValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(!!accessToken());
  const cache = useQueryClient();
  useEffect(() => {
    let active = true;
    if (accessToken())
      api<User>("/me")
        .then((u) => {
          if (active) setUser(u);
        })
        .catch(() => {
          setAccessToken();
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    const expired = () => {
      setUser(null);
      cache.clear();
    };
    window.addEventListener("campuscloud:expired", expired);
    return () => {
      active = false;
      window.removeEventListener("campuscloud:expired", expired);
    };
  }, [cache]);
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login: (token, u) => {
          setAccessToken(token);
          cache.clear();
          setUser(u);
        },
        logout: () => {
          setAccessToken();
          setUser(null);
          cache.clear();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider missing");
  return value;
}
