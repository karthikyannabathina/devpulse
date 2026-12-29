import type { Incident, Monitor, NotificationItem, User } from "../types";

const TOKEN_KEY = "devpulse_access_token";

export const getStoredToken = (): string | null =>
  localStorage.getItem(TOKEN_KEY);

export const setStoredToken = (token: string | null): void => {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
};

const request = async <T>(
  path: string,
  options: RequestInit = {}
): Promise<T> => {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && path !== "/api/v1/auth/login") {
    throw new Error("UNAUTHORIZED");
  }

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data;
};

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User; accessToken: string }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string) =>
    request<{ user: User; accessToken: string }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  listMonitors: () => request<{ monitors: Monitor[] }>("/api/v1/monitors"),

  createMonitor: (payload: {
    name: string;
    url: string;
    intervalSeconds: number;
    timeoutMs: number;
    expectedStatusCode: number;
  }) =>
    request<{ monitor: Monitor }>("/api/v1/monitors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteMonitor: (id: string) =>
    request<{ message?: string }>(`/api/v1/monitors/${id}`, {
      method: "DELETE",
    }),

  listIncidents: () => request<{ incidents: Incident[] }>("/api/v1/incidents"),

  getIncident: (id: string) =>
    request<{ incident: Incident }>(`/api/v1/incidents/${id}`),

  acknowledgeIncident: (id: string) =>
    request<{ incident: Incident }>(`/api/v1/incidents/${id}/acknowledge`, {
      method: "PATCH",
    }),

  resolveIncident: (id: string) =>
    request<{ incident: Incident }>(`/api/v1/incidents/${id}/resolve`, {
      method: "PATCH",
    }),

  listNotifications: () =>
    request<{ notifications: NotificationItem[] }>("/api/v1/notifications"),
};