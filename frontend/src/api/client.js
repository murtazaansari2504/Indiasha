
import axios from "axios";

const rawApiUrl =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const API_BASE = `${rawApiUrl.replace(/\/+$/, "").replace(/\/api$/i, "")}/api`;

const api = axios.create({
  baseURL: API_BASE,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("immunitrack_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;

const API_ROOT = API_BASE.replace(/\/api$/i, "");

export async function predictImmunizationRisk(childData) {
  const token = localStorage.getItem("immunitrack_token");
  const response = await fetch(`${API_ROOT}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(childData),
  });

  if (!response.ok) {
    throw new Error("Failed to calculate prediction risk");
  }

  return response.json();
}
