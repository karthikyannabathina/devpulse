import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Incident } from "../types";

interface Props {
  incidentId: string;
  onClose: () => void;
  onUpdated: () => void;
}

export function IncidentDetailModal({ incidentId, onClose, onUpdated }: Props) {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getIncident(incidentId);
      setIncident(data.incident);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load incident");
    }
  }, [incidentId]);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void load();
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [load]);

  const handleAck = async () => {
    setBusy(true);
    try {
      await api.acknowledgeIncident(incidentId);
      await load();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Acknowledge failed");
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async () => {
    setBusy(true);
    try {
      await api.resolveIncident(incidentId);
      await load();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resolve failed");
    } finally {
      setBusy(false);
    }
  };

  const latestAI = incident?.aiAnalyses?.[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0 }}>{incident?.monitor.name ?? "Loading..."}</h3>
            <div className="muted">{incident?.monitor.url}</div>
          </div>
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>

        {error && <div className="error-box">{error}</div>}

        {incident && (
          <>
            <div className="row-actions" style={{ marginBottom: 18 }}>
              <span
                className={`badge ${
                  incident.status === "OPEN"
                    ? "badge-open"
                    : incident.status === "ACKNOWLEDGED"
                    ? "badge-ack"
                    : "badge-resolved"
                }`}
              >
                {incident.status}
              </span>
              {incident.status === "OPEN" && (
                <button className="btn btn-secondary" disabled={busy} onClick={handleAck}>
                  Acknowledge
                </button>
              )}
              {incident.status !== "RESOLVED" && (
                <button className="btn btn-success" disabled={busy} onClick={handleResolve}>
                  Resolve
                </button>
              )}
            </div>

            {latestAI && (
              <div className="card" style={{ marginBottom: 16, background: "#0f1626" }}>
                <div className="stat-label" style={{ marginBottom: 6 }}>
                  AI Root-Cause Analysis ({latestAI.model})
                </div>
                <p style={{ margin: "0 0 8px", fontSize: 14 }}>{latestAI.summary}</p>
                {Array.isArray(latestAI.possibleCauses) && latestAI.possibleCauses.length > 0 && (
                  <p className="muted" style={{ margin: "0 0 6px" }}>
                    <strong>Possible cause:</strong> {latestAI.possibleCauses.join(", ")}
                  </p>
                )}
                {Array.isArray(latestAI.recommendedChecks) && latestAI.recommendedChecks.length > 0 && (
                  <p className="muted" style={{ margin: 0 }}>
                    <strong>Recommended check:</strong> {latestAI.recommendedChecks.join(", ")}
                  </p>
                )}
              </div>
            )}

            <div className="stat-label" style={{ marginBottom: 8 }}>Event Timeline</div>
            <ul style={{ margin: "0 0 16px", paddingLeft: 18, fontSize: 13 }}>
              {incident.events?.map((ev) => (
                <li key={ev.id} style={{ marginBottom: 6 }}>
                  <strong>{ev.eventType}</strong> — {ev.metadata?.message ?? "State updated"}{" "}
                  <span className="muted">({new Date(ev.createdAt).toLocaleString()})</span>
                </li>
              ))}
            </ul>

            <div className="stat-label" style={{ marginBottom: 8 }}>Notifications</div>
            {incident.notifications && incident.notifications.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {incident.notifications.map((n) => (
                  <li key={n.id}>
                    {n.eventType} via {n.channel} to <strong>{n.recipient}</strong> ({n.status})
                  </li>
                ))}
              </ul>
            ) : (
              <div className="muted">No notifications recorded.</div>
            )}
          </>
        )}
      </div>
    </div>
  );
}