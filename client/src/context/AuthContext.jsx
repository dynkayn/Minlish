import { createContext, useContext, useEffect, useState, useCallback } from "react";
import api, { setToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const t = localStorage.getItem("minlish_token");
    if (!t) {
      setUser(null);
      setLoading(false);
      return;
    }
    setToken(t);
    try {
      const { data } = await api.get("/users/me");
      setUser(data.profile);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    setToken(data.token);
    setUser(data.profile);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    setToken(data.token);
    setUser(data.profile);
    return data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const updateProfileLocal = (profile) => setUser(profile);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshProfile, updateProfileLocal }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside provider");
  return ctx;
}
