import axios from "axios";


const rawApiUrl =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const API_BASE = `${rawApiUrl.replace(/\/+$/, "").replace(/\/api$/i, "")}/api`;
const client = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("immunitrack_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem("immunitrack_token");
      if (window.location.pathname.startsWith("/app")) {
        window.location.assign("/login");
      }
    }
    return Promise.reject(error);
  }
);

export const childrenApi = {
  list: async (params) => (await client.get("/children", { params })).data,
  get: async (id) => (await client.get(`/children/${id}`)).data,
  create: async (data) => (await client.post("/children", data)).data,
  completeVaccination: async (id, data) =>
    (await client.post(`/children/${id}/vaccination-complete`, data)).data,
  importSvg: async (svgContent, filename) =>
    (await client.post("/children/import-svg", {
      svg_content: svgContent, filename: filename || "imported.svg",
    })).data,
  importFile: async (payload) => (await client.post("/children/import-file", payload)).data,
  cleanGarbled: async () => (await client.delete("/children/garbled")).data,
};

export const priorityApi = {
  list: async (filter = "All") =>
    (await client.get("/priority", { params: { filter } })).data,
};

export const tasksApi = {
  list: async (status = "All") =>
    (await client.get("/tasks", { params: { status } })).data,
  update: async (taskId, status) =>
    (await client.patch(`/tasks/${taskId}`, { status })).data,
};

export const analyticsApi = {
  summary: async () => (await client.get("/analytics/summary")).data,
};

export const vaccinesApi = {
  list: async () => (await client.get("/vaccines")).data,
  create: async (data) => (await client.post("/vaccines", data)).data,
  adjust: async (id, data) =>
    (await client.patch(`/vaccines/${encodeURIComponent(id)}`, data)).data,
  transfer: async (data) => (await client.post("/vaccines/transfer", data)).data,
};

export const authApi = {
  login: async (phone, password) =>
    (await client.post("/auth/login", { phone, password })).data,

  me: async () =>
    (await client.get("/auth/me")).data,

  changePassword: async (currentPassword, newPassword) =>
    (
      await client.post("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      })
    ).data,
};

export const chatbotApi = {
  ask: async (message) => (await client.post("/chat", { message })).data,
};

export default client;

export const adminApi = {
  listWorkers: async () => (await client.get("/auth/admin/asha")).data,

  createWorker: async (data) =>
    (await client.post("/auth/admin/asha", data)).data,

  uploadCsv: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return (await client.post("/auth/admin/asha/bulk-csv", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })).data;
  },

  setStatus: async (ashaId, isActive) =>
    (await client.patch(
      `/auth/admin/asha/${encodeURIComponent(ashaId)}/status`,
      null,
      { params: { is_active: isActive } }
    )).data,

  resetPassword: async (ashaId) =>
    (await client.post(
      `/auth/admin/asha/${encodeURIComponent(ashaId)}/reset-password`
    )).data,
};
