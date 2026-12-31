"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { Business, Opportunity } from "@/lib/types";

export default function OpportunityDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const { data: opp, isLoading } = useQuery({
    queryKey: ["opportunity", params.id, user?.id],
    queryFn: () => apiRequest<Opportunity>(`/api/opportunities/${params.id}`),
  });

  const { data: myBusinesses = [] } = useQuery({
    queryKey: ["my-businesses", user?.id],
    queryFn: () => apiRequest<Business[]>("/api/businesses?mine=true"),
    enabled: Boolean(user),
  });

  if (isLoading || !opp) {
    return (
      <AppShell breadcrumb="Opportunity">
        <div className="surface-card">{isLoading ? "Loading..." : "Opportunity not found."}</div>
      </AppShell>
    );
  }

  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest(`/api/opportunities/${opp.id}/apply`, {
        method: "POST",
        body: JSON.stringify({
          proposal_message: message,
          applicant_business_id: businessId || null,
        }),
      });
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ["opportunity", params.id] });
      setFeedback({ kind: "success", text: "Application submitted." });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Could not apply." });
    }
  };

  const review = async (appId: string, status: "shortlisted" | "accepted" | "rejected") => {
    await apiRequest(`/api/opportunities/${opp.id}/applications/${appId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    queryClient.invalidateQueries({ queryKey: ["opportunity", params.id] });
  };

  return (
    <AppShell breadcrumb="Opportunity">
      <div className="page-header">
        <div>
          <div className="chip-list" style={{ marginBottom: 8 }}>
            <span className="badge badge-blue">{opp.category}</span>
            <span className="badge badge-green">{opp.status.replaceAll("_", " ")}</span>
          </div>
          <h1>{opp.title}</h1>
          <p>{opp.description}</p>
        </div>
        <Link href="/opportunities" className="secondary-button">All opportunities</Link>
      </div>

      {feedback && (
        <div className={`alert-banner ${feedback.kind === "error" ? "alert-error" : "alert-success"}`}>
          {feedback.text}
        </div>
      )}

      <div className="card-grid-2" style={{ alignItems: "start" }}>
        <div className="surface-card form-stack">
          <h3 style={{ margin: 0 }}>Details</h3>
          <div style={{ fontSize: 12, display: "grid", gap: 6 }}>
            <div>Posted by: <strong>{opp.owner_name}</strong></div>
            {opp.business_name && <div>Business: <strong>{opp.business_name}</strong></div>}
            {opp.location_text && <div>Location: <strong>{opp.location_text}</strong></div>}
            {opp.capacity_needed && <div>Capacity / Volume: <strong>{opp.capacity_needed}</strong></div>}
            {opp.blueprint_id && opp.blueprint_title && (
              <div>
                Blueprint:{" "}
                <Link href={`/frameworks/${opp.blueprint_id}`} style={{ color: "var(--forest)", fontWeight: 600 }}>
                  {opp.blueprint_title}
                </Link>
              </div>
            )}
          </div>
          {opp.requirements.length > 0 && (
            <div className="chip-list">
              {opp.requirements.map((r) => (
                <span key={r} className="badge badge-slate">{r}</span>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card form-stack">
          {opp.is_owner ? (
            <>
              <h3 style={{ margin: 0 }}>Applications ({opp.applications?.length || 0})</h3>
              {!opp.applications?.length ? (
                <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>No applications received yet.</p>
              ) : (
                opp.applications.map((a) => (
                  <div key={a.id} style={{ padding: 12, border: "1px solid var(--border)", borderRadius: 8, display: "grid", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{a.applicant_business_name || a.applicant_name}</strong>
                      <span className="badge badge-slate">{a.status}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>{a.proposal_message}</p>
                    {a.status === "submitted" && (
                      <div style={{ display: "flex", gap: 8 }}>
                        <button className="secondary-compact" onClick={() => review(a.id, "shortlisted")}>Shortlist</button>
                        <button className="primary-button" style={{ padding: "6px 12px" }} onClick={() => review(a.id, "accepted")}>Accept</button>
                        <button className="danger-button" onClick={() => review(a.id, "rejected")}>Reject</button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </>
          ) : !user ? (
            <div className="form-stack">
              <h3 style={{ margin: 0 }}>Interested?</h3>
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>Sign in to submit a proposal.</p>
              <Link href="/login" className="primary-button">Sign in</Link>
            </div>
          ) : opp.my_application ? (
            <div className="alert-banner alert-info" style={{ marginBottom: 0 }}>
              You have already applied. Status: <strong>{opp.my_application.status}</strong>.
            </div>
          ) : (
            <form onSubmit={apply} className="form-stack">
              <h3 style={{ margin: 0 }}>Apply to Opportunity</h3>
              {myBusinesses.length > 0 && (
                <div className="field">
                  <label>Apply as business</label>
                  <select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
                    <option value="">Personal account</option>
                    {myBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label>Proposal message *</label>
                <textarea required minLength={3} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your supply capability, timeline, and pricing..." />
              </div>
              <button className="primary-button" type="submit">Submit application</button>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
