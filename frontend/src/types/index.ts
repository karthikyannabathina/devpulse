export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Monitor {
  id: string;
  organizationId: string;
  name: string;
  url: string;
  method: string;
  intervalSeconds: number;
  timeoutMs: number;
  expectedStatusCode: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type IncidentStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

export interface IncidentEvent {
  id: string;
  incidentId: string;
  eventType: string;
  metadata?: { message?: string } | null;
  createdAt: string;
}

export interface AIAnalysis {
  id: string;
  incidentId: string;
  status: string;
  summary: string | null;
  possibleCauses: string[];
  recommendedChecks: string[];
  confidence: string | null;
  provider: string;
  model: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  incidentId: string;
  eventType: string;
  channel: string;
  recipient: string;
  status: string;
  sentAt: string | null;
  createdAt: string;
  incident?: {
    id: string;
    status: IncidentStatus;
    monitor: { id: string; name: string; url: string };
  };
}

export interface Incident {
  id: string;
  monitorId: string;
  status: IncidentStatus;
  startedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  monitor: {
    id: string;
    name: string;
    url: string;
  };
  events?: IncidentEvent[];
  aiAnalyses?: AIAnalysis[];
  notifications?: NotificationItem[];
}