import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

export function setToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    localStorage.setItem("minlish_token", token);
  } else {
    delete api.defaults.headers.common.Authorization;
    localStorage.removeItem("minlish_token");
  }
}

const saved = localStorage.getItem("minlish_token");
if (saved) setToken(saved);

export default api;
