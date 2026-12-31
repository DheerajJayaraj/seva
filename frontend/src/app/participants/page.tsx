"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";

type InvRow = {
  id: string;
  blueprint_id: string;
  blueprint_title: string;
  invited_by_name: string;
  proposed_role: string;
  status: string;
  message: string;
};

type AppRow = {
  id: string;
  blueprint_id: string;
  blueprint_title: string;
  applicant_name: string;
  applicant_business_name: string | null;
  message: string;
  status: string;
};

type ConnRow = {
  id: string;
  requester_business_name: string;
  target_business_name: string;
  direction: string;
  status: string;
  message: string;
};

export default function ParticipantsPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();

  const { data: invites = [] } = useQuery({
    queryKey: ["invitations-me", user?.id],
    queryFn: () => apiRequest<InvRow[]>("/api/invitations/me"),
    enabled: Boolean(user),
  });

  const { data: apps = [] } = useQuery({
    queryKey: ["applications-incoming", user?.id],
    queryFn: () => apiRequest<AppRow[]>("/api/applications/incoming"),
    enabled: Boolean(user),
  });

  const { data: conns = [] } = useQuery({
    queryKey: ["connections", user?.id],
    queryFn: () => apiRequest<ConnRow[]>("/api/connections"),
    enabled: Boolean(user),
  });

  const respondInvite = async (id: string, status: "accepted" | "declined") => {
    await apiRequest(`/api/invitations/${id}/respond`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    queryClient.invalidateQueries({ queryKey: ["invitations-me"] });
    queryClient.invalidateQueries({ queryKey: ["blueprints"] });
  };

  const reviewApp = async (id: string, status: "approved" | "rejected") => {
    await apiRequest(`/api/applications/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ status, granted_role: "collaborator" }),
    });
    queryClient.invalidateQueries({ queryKey: ["applications-incoming"] });
  };

  const respondConn = async (id: string, status: "accepted" | "declined") => {
    await apiRequest(`/api/connections/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    queryClient.invalidateQueries({ queryKey: ["connections"] });
  };

  return (
    <AppShell breadcrumb="Participants">
      <div className="page-header">
        <div>
          <div className="eyebrow">COLLABORATION & ACCESS CONTROL</div>
          <h1>Participants & Requests</h1>
          <p>
            Explicitly accept blueprint invitations, review incoming participation requests, and
            manage business connections.
          </p>
        </div>
      </div>

      {!loading && !user ? (
        <div className="empty-state">
          <Users size={26} color="#286b50" />
          <h3>Sign in to manage collaborations</h3>
          <Link href="/login" className="primary-button">Sign in</Link>
        </div>
      ) : (
        <div className="form-stack">
          <section className="surface-card form-stack">
            <h3 style={{ margin: 0 }}>Blueprint Invitations Received ({invites.length})</h3>
            {invites.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                No invitations received yet.
              </p>
            ) : (
              invites.map((i) => (
                <div key={i.id} style={{ padding: 12, border: "1px solid var(--border)", borderRadius: 8, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{i.blueprint_title}</strong>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>
                      From {i.invited_by_name} · Role: <strong>{i.proposed_role}</strong> · {i.message}
                    </div>
                  </div>
                  {i.status === "pending" ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="primary-button" style={{ padding: "7px 12px" }} onClick={() => respondInvite(i.id, "accepted")}>Accept</button>
                      <button className="danger-button" onClick={() => respondInvite(i.id, "declined")}>Decline</button>
                    </div>
                  ) : (
                    <span className="badge badge-slate">{i.status}</span>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="surface-card form-stack">
            <h3 style={{ margin: 0 }}>Incoming Blueprint Applications ({apps.length})</h3>
            {apps.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                No pending applications on your blueprints.
              </p>
            ) : (
              apps.map((a) => (
                <div key={a.id} style={{ padding: 12, border: "1px solid var(--border)", borderRadius: 8, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>
                      {a.applicant_business_name || a.applicant_name} → {a.blueprint_title}
                    </strong>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>{a.message}</div>
                  </div>
                  {a.status === "pending" ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="primary-button" style={{ padding: "7px 12px" }} onClick={() => reviewApp(a.id, "approved")}>Approve</button>
                      <button className="danger-button" onClick={() => reviewApp(a.id, "rejected")}>Reject</button>
                    </div>
                  ) : (
                    <span className="badge badge-slate">{a.status}</span>
                  )}
                </div>
              ))
            )}
          </section>

          <section className="surface-card form-stack">
            <h3 style={{ margin: 0 }}>Business Connections ({conns.length})</h3>
            {conns.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                No business connections yet. Discover partners in the directory.
              </p>
            ) : (
              conns.map((c) => (
                <div key={c.id} style={{ padding: 12, border: "1px solid var(--border)", borderRadius: 8, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>
                      {c.requester_business_name} ↔ {c.target_business_name}
                    </strong>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>
                      {c.direction} · {c.message || "Partnership connection"}
                    </div>
                  </div>
                  {c.status === "pending" && c.direction === "incoming" ? (
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="primary-button" style={{ padding: "7px 12px" }} onClick={() => respondConn(c.id, "accepted")}>Accept</button>
                      <button className="danger-button" onClick={() => respondConn(c.id, "declined")}>Decline</button>
                    </div>
                  ) : (
                    <span className="badge badge-green">{c.status}</span>
                  )}
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
