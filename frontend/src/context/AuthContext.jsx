import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [asha, setAsha] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("immunitrack_token");
    if (!token) {
      setAsha(null);
      setLoading(false);
      return;
    }

    authApi.me()
      .then(setAsha)
      .catch(() => {
        localStorage.removeItem("immunitrack_token");
        setAsha(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (phone, password) => {
    const data = await authApi.login(phone, password);
    localStorage.setItem("immunitrack_token", data.access_token);
    const profile = { ...data };
    delete profile.access_token;
    delete profile.token_type;
    setAsha(profile);
    return data;
  };

  const logout = () => {
    localStorage.removeItem("immunitrack_token");
    setAsha(null);
  };

  return (
    <AuthContext.Provider value={{ asha, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
