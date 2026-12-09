// Centralized REST API client for the Flask backend.
// Never store or pass Telegram/SMTP secrets in frontend code.

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";

async function request(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.detail || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getDashboard: () => request("/dashboard"),

  getMovies: ({ search = "", status = "ALL", city = "ALL" } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status && status !== "ALL") params.set("status", status);
    if (city && city !== "ALL") params.set("city", city);
    const qs = params.toString();
    return request(`/movies${qs ? `?${qs}` : ""}`);
  },

  createMovie: (payload) =>
    request("/movies", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  inspectUrl: (bookingUrl) =>
    request("/movies/inspect-url", {
      method: "POST",
      body: JSON.stringify({ booking_url: bookingUrl }),
    }),

  updateMovie: (id, payload) =>
    request(`/movies/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteMovie: (id) =>
    request(`/movies/${id}`, {
      method: "DELETE",
    }),

  pauseMovie: (id) =>
    request(`/movies/${id}/pause`, {
      method: "POST",
    }),

  resumeMovie: (id) =>
    request(`/movies/${id}/resume`, {
      method: "POST",
    }),

  checkMovie: (id) =>
    request(`/movies/${id}/check`, {
      method: "POST",
    }),

  checkAllMovies: () =>
    request("/movies/check-all", {
      method: "POST",
    }),

  getHistory: (movieId = null, limit = 100) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (movieId) params.set("movie_id", String(movieId));
    return request(`/history?${params.toString()}`);
  },

  getNotifications: (movieId = null, limit = 100) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (movieId) params.set("movie_id", String(movieId));
    return request(`/notifications?${params.toString()}`);
  },

  clearHistory: (keep = null) =>
    request(`/history${keep !== null ? `?keep=${keep}` : ""}`, {
      method: "DELETE",
    }),

  clearNotifications: (keep = null) =>
    request(`/notifications${keep !== null ? `?keep=${keep}` : ""}`, {
      method: "DELETE",
    }),

  getSettings: () => request("/settings"),

  updateSettings: (payload) =>
    request("/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  testNotification: (channel) =>
    request("/settings/test-notification", {
      method: "POST",
      body: JSON.stringify({ channel }),
    }),

  saveEmailCredentials: (payload) =>
    request("/settings/email-credentials", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadBackdrop: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(`${API_BASE}/settings/backdrop`, {
      method: "POST",
      body: formData,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Upload failed (${response.status})`);
    }
    return data;
  },

  deleteBackdrop: () =>
    request("/settings/backdrop", {
      method: "DELETE",
    }),
};

export function formatTimestamp(isoString) {
  if (!isoString) return "Never";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
