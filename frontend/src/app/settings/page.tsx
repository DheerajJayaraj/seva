"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest, formatRelativeDate } from "@/lib/api";

type SessionRow = {
  id: string;
  user_agent: string;
  created_at: string;
  expires_at: string;
  is_current: boolean;
};

export default function SettingsPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions", user?.id],
    queryFn: () => apiRequest<SessionRow[]>("/api/auth/sessions"),
    enabled: Boolean(user),
  });

  if (!loading && !user) {
    return (
      <AppShell breadcrumb="Settings">
        <div className="empty-state">
          <h3>Sign in to manage account security</h3>
          <Link href="/login" className="primary-button">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setMsg({ kind: "success", text: "Password updated and other sessions revoked." });
      queryClient.invalidateQueries({ queryKey: ["sessions"] });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not change password." });
    }
  };

  const revoke = async (id: string) => {
    await apiRequest(`/api/auth/sessions/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["sessions"] });
  };

  return (
    <AppShell breadcrumb="Settings">
      <div className="page-header">
        <div>
          <div className="eyebrow">SECURITY & ACCOUNT</div>
          <h1>Account Settings</h1>
          <p>Manage your password and active signed-in browser sessions.</p>
        </div>
      </div>

      <div className="card-grid-2">
        <form onSubmit={changePassword} className="surface-card form-stack">
          <h3 style={{ margin: 0 }}>Change Password</h3>
          {msg && (
            <div className={`alert-banner ${msg.kind === "error" ? "alert-error" : "alert-success"}`}>
              {msg.text}
            </div>
          )}
          <div className="field">
            <label>Current password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label>New password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button className="primary-button" type="submit">Update password</button>
        </form>

        <div className="surface-card form-stack">
          <h3 style={{ margin: 0 }}>Active Sessions</h3>
          {sessions.length === 0 ? (
            <p style={{ fontSize: 12, color: "var(--muted)" }}>No active sessions found.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                style={{
                  padding: 12,
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                  alignItems: "center",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>
                    {s.is_current ? "Current session" : "Signed-in session"}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {s.user_agent} · Created {formatRelativeDate(s.created_at)}
                  </div>
                </div>
                {!s.is_current && (
                  <button className="danger-button" onClick={() => revoke(s.id)}>
                    Revoke
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
