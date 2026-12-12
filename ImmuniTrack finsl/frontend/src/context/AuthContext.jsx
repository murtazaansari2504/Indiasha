import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api";

const AuthContext = createContext(null);

const DEMO_USER = {
  name: "Priya Sharma",
  asha_id: "demo-asha-001",
  phone: "9876543210",
  state: "Maharashtra",
  district: "Pune",
  assigned_area: "Ward 4",
};

export function AuthProvider({ children }) {
  const [asha, setAsha] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("immunitrack_token");

    // No real login? Automatically use demo user.
    if (!token) {
      setAsha(DEMO_USER);
      setLoading(false);
      return;
    }

    authApi
      .me()
      .then(setAsha)
      .catch(() => {
        localStorage.removeItem("immunitrack_token");
        setAsha(DEMO_USER);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (identifier, password) => {
    const data = await authApi.login(identifier, password);

    localStorage.setItem("immunitrack_token", data.access_token);

    setAsha({
      name: data.name,
      asha_id: data.asha_id,
    });

    return data;
  };

  const logout = () => {
    localStorage.removeItem("immunitrack_token");
    setAsha(null);
  };

  return (
    <AuthContext.Provider
      value={{
        asha,
        login,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);