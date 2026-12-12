import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("immunitrack_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
const API_BASE_URL = "http://127.0.0.1:8000";

export async function predictImmunizationRisk(childData) {
  const response = await fetch(`${API_BASE_URL}/predict`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(childData),
  });

  if (!response.ok) {
    throw new Error("Failed to calculate prediction risk");
  }

  return response.json();
}