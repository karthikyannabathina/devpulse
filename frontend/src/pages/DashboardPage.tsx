import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import type { Incident, Monitor, NotificationItem } from "../types";
import { IncidentDetailModal } from "./IncidentDetailModal";

interface Props {
  onLogout: () => void;
}

type Tab = "monitors" | "incidents" | "notifications";

export function DashboardPage({ onLogout }: Props) {
  const [tab, setTab] = useState<Tab>("monitors");
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [m, i, n] = await Promise.all([
        api.listMonitors(),
        api.listIncidents(),
        api.listNotifications(),
      ]);
      setMonitors(m.monitors);
      setIncidents(i.incidents);
      setNotifications(n.notifications);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onLogout();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load data");
    }
  }, [onLogout]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (cancelled) return;
      await loadAll();
    };

    const initialTimer = window.setTimeout(() => void run(), 0);
    const pollTimer = window.setInterval(() => void run(), 15000);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(pollTimer);
    };
  }, [loadAll]);

  const handleCreateMonitor = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await api.createMonitor({
        name,
        url,
        intervalSeconds: 60,
        timeoutMs: 5000,
        expectedStatusCode: 200,
      });
      setName("");
      setUrl("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create monitor");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteMonitor = async (id: string) => {
    try {
      await api.deleteMonitor(id);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete monitor");
    }
  };

  const openIncidentsCount = incidents.filter((i) => i.status !== "RESOLVED").length;

  return (
    <div className="container">
      <div className="topbar">
        <div className="brand">
          Dev<span>Pulse</span>
        </div>
        <div className="row-actions">
          <button className="btn btn-secondary" onClick={() => void loadAll()}>
            Refresh
          </button>
          <button className="btn btn-secondary" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="stats">
        <div className="card">
          <div className="stat-label">Active Monitors</div>
          <div className="stat-value">{monitors.length}</div>
        </div>
        <div className="card">
          <div className="stat-label">Open Incidents</div>
          <div className="stat-value" style={{ color: openIncidentsCount > 0 ? "#fca5a5" : "#6ee7b7" }}>
            {openIncidentsCount}
          </div>
        </div>
        <div className="card">
          <div className="stat-label">Notifications Sent</div>
          <div className="stat-value">{notifications.length}</div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`btn ${tab === "monitors" ? "" : "btn-secondary"}`}
          onClick={() => setTab("monitors")}
        >
          Monitors ({monitors.length})
        </button>
        <button
          className={`btn ${tab === "incidents" ? "" : "btn-secondary"}`}
          onClick={() => setTab("incidents")}
        >
          Incidents ({incidents.length})
        </button>
        <button
          className={`btn ${tab === "notifications" ? "" : "btn-secondary"}`}
          onClick={() => setTab("notifications")}
        >
          Notifications ({notifications.length})
        </button>
      </div>

      {tab === "monitors" && (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <form className="form-grid" onSubmit={handleCreateMonitor}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>Monitor Name</label>
                <input
                  placeholder="Production API"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>URL</label>
                <input
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
              </div>
              <button className="btn" type="submit" disabled={creating}>
                {creating ? "Adding..." : "+ Add Monitor"}
              </button>
            </form>
          </div>

          <div className="card">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>URL</th>
                  <th>Interval</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {monitors.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.name}</strong></td>
                    <td className="muted">{m.url}</td>
                    <td>{m.intervalSeconds}s</td>
                    <td><span className="badge badge-active">{m.isActive ? "ACTIVE" : "PAUSED"}</span></td>
                    <td style={{ textAlign: "right" }}>
                      <button className="btn btn-danger" onClick={() => void handleDeleteMonitor(m.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {monitors.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted">No monitors yet. Add one above.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "incidents" && (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Monitor</th>
                <th>Status</th>
                <th>Started</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc) => (
                <tr key={inc.id}>
                  <td>
                    <strong>{inc.monitor.name}</strong>
                    <div className="muted">{inc.monitor.url}</div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        inc.status === "OPEN"
                          ? "badge-open"
                          : inc.status === "ACKNOWLEDGED"
                          ? "badge-ack"
                          : "badge-resolved"
                      }`}
                    >
                      {inc.status}
                    </span>
                  </td>
                  <td className="muted">{new Date(inc.startedAt).toLocaleString()}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      className="btn btn-secondary"
                      onClick={() => setSelectedIncidentId(inc.id)}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {incidents.length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">No incidents recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "notifications" && (
        <div className="card">
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Monitor</th>
                <th>Recipient</th>
                <th>Channel</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((n) => (
                <tr key={n.id}>
                  <td><strong>{n.eventType}</strong></td>
                  <td className="muted">{n.incident?.monitor.name ?? n.incidentId}</td>
                  <td>{n.recipient}</td>
                  <td>{n.channel}</td>
                  <td><span className="badge badge-resolved">{n.status}</span></td>
                </tr>
              ))}
              {notifications.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted">No notifications sent yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {selectedIncidentId && (
        <IncidentDetailModal
          incidentId={selectedIncidentId}
          onClose={() => setSelectedIncidentId(null)}
          onUpdated={() => void loadAll()}
        />
      )}
    </div>
  );
}