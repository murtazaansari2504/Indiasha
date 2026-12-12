import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const client = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

export const childrenApi = {
  list: async (params) => {
    const response = await client.get("/children", { params });
    return response.data;
  },
  get: async (id) => {
    const response = await client.get(`/children/${id}`);
    return response.data;
  },
  create: async (data) => {
    const response = await client.post("/children", data);
    return response.data;
  },
  completeVaccination: async (id, data) => {
    const response = await client.post(`/children/${id}/vaccination-complete`, data);
    return response.data;
  },
  importSvg: async (svgContent, filename) => {
    const response = await client.post("/children/import-svg", {
      svg_content: svgContent,
      filename: filename || "imported.svg",
    });
    return response.data;
  },
  importFile: async (payload) => {
    const response = await client.post("/children/import-file", payload);
    return response.data;
  },
  cleanGarbled: async () => {
    const response = await client.delete("/children/garbled");
    return response.data;
  },
};

export const priorityApi = {
  list: async (filter = "All") => {
    const response = await client.get("/priority", { params: { filter } });
    return response.data;
  },
};

export const tasksApi = {
  list: async (status = "All") => {
    const response = await client.get("/tasks", { params: { status } });
    return response.data;
  },
  update: async (taskId, status) => {
    const response = await client.patch(`/tasks/${taskId}`, { status });
    return response.data;
  },
};

export const analyticsApi = {
  summary: async () => {
    const response = await client.get("/analytics/summary");
    return response.data;
  },
};

export const vaccinesApi = {
  list: async () => {
    const response = await client.get("/vaccines");
    return response.data;
  },
  create: async (data) => {
    const response = await client.post("/vaccines", data);
    return response.data;
  },
};

export const authApi = {
  login: async (identifier, password) => {
    const response = await client.post("/auth/login", { identifier, password });
    return response.data;
  },
  register: async (data) => {
    const response = await client.post("/auth/register", data);
    return response.data;
  },
  me: async () => {
    const response = await client.get("/auth/me");
    return response.data;
  },
};

export const chatbotApi = {
  ask: async (message) => {
    const response = await client.post("/chat", { message });
    return response.data;
  },
};

export default client;