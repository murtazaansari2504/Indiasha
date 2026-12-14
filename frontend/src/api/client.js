import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("immunitrack_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;

const API_ROOT = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api").replace(/\/api\/?$/, "");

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
