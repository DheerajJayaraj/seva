"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, MapPin, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { Business, MatchResult } from "@/lib/types";

type ReputationData = {
  verification_status: string;
  profile_completeness: number;
  active_collaborations: number;
  accepted_opportunities: number;
  feedback_count: number;
  average_reliability: number | null;
  trust_score: number;
  trust_note: string;
  feedback: Array<{
    id: string;
    author_name: string;
    reliability_score: number;
    comment: string;
  }>;
};

export default function BusinessDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [verifyNote, setVerifyNote] = useState("");
  const [connMsg, setConnMsg] = useState("");
  const [selectedMyBiz, setSelectedMyBiz] = useState("");

  const { data: biz, isLoading } = useQuery({
    queryKey: ["business", params.id],
    queryFn: () => apiRequest<Business>(`/api/businesses/${params.id}`),
  });

  const { data: myBusinesses = [] } = useQuery({
    queryKey: ["my-businesses", user?.id],
    queryFn: () => apiRequest<Business[]>("/api/businesses?mine=true"),
    enabled: Boolean(user),
  });

  const { data: matchData } = useQuery({
    queryKey: ["matches-business", params.id],
    queryFn: () =>
      apiRequest<{ matches: MatchResult[]; note: string }>(
        `/api/matching/businesses/${params.id}`
      ),
  });

  const { data: rep } = useQuery({
    queryKey: ["reputation", params.id],
    queryFn: () => apiRequest<ReputationData>(`/api/reputation/businesses/${params.id}`),
  });

  if (isLoading || !biz) {
    return (
      <AppShell breadcrumb="Business Profile">
        <div className="surface-card">{isLoading ? "Loading business..." : "Business not found."}</div>
      </AppShell>
    );
  }

  const isOwner = Boolean(user && user.id === biz.owner_user_id);

  const requestConnect = async () => {
    setMsg(null);
    const reqId = selectedMyBiz || myBusinesses[0]?.id;
    if (!reqId) {
      setMsg({ kind: "error", text: "Register one of your own businesses first to send a connection request." });
      return;
    }
    try {
      await apiRequest("/api/connections", {
        method: "POST",
        body: JSON.stringify({
          requester_business_id: reqId,
          target_business_id: biz.id,
          message: connMsg,
        }),
      });
      setConnMsg("");
      setMsg({ kind: "success", text: "Connection request sent." });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Request failed." });
    }
  };

  const requestVerification = async () => {
    setMsg(null);
    try {
      await apiRequest(`/api/reputation/businesses/${biz.id}/verify-request`, {
        method: "POST",
        body: JSON.stringify({ evidence_note: verifyNote }),
      });
      setVerifyNote("");
      queryClient.invalidateQueries({ queryKey: ["business", params.id] });
      queryClient.invalidateQueries({ queryKey: ["reputation", params.id] });
      setMsg({ kind: "success", text: "Verification request submitted for review." });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Submission failed." });
    }
  };

  return (
    <AppShell breadcrumb={biz.name}>
      <div className="page-header">
        <div>
          <div className="chip-list" style={{ marginBottom: 8 }}>
            <span className="badge badge-slate">{biz.category_name}</span>
            {biz.verification_status === "verified" ? (
              <span className="badge badge-green">
                <BadgeCheck size={12} /> Verified identity
              </span>
            ) : (
              <span className="badge badge-amber">{biz.verification_status}</span>
            )}
          </div>
          <h1>{biz.name}</h1>
          <p>{biz.description || "Rural micro-business registered on SEVA."}</p>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 10, fontSize: 12, color: "var(--muted)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <MapPin size={14} /> {biz.location_text || `${biz.district}, ${biz.state}`}
            </span>
            <span>Owner: <strong>{biz.owner_name}</strong></span>
            {biz.production_capacity && <span>Capacity: <strong>{biz.production_capacity}</strong></span>}
          </div>
        </div>
        <Link href="/marketplace" className="secondary-button">Browse marketplace</Link>
      </div>

      {msg && (
        <div className={`alert-banner ${msg.kind === "error" ? "alert-error" : "alert-success"}`}>
          {msg.text}
        </div>
      )}

      <div className="card-grid-2" style={{ alignItems: "start" }}>
        <div className="form-stack">
          <div className="surface-card form-stack">
            <h3 style={{ margin: 0 }}>Capabilities & Services Offered</h3>
            {biz.capabilities.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>No capabilities listed yet.</p>
            ) : (
              <div className="form-stack" style={{ gap: 8 }}>
                {biz.capabilities.map((c) => (
                  <div key={c.id} style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{c.name}</strong>
                      <span className="badge badge-green">{c.kind}</span>
                    </div>
                    {(c.capacity_note || c.unit_price_note) && (
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                        {[c.capacity_note, c.unit_price_note].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card form-stack">
            <h3 style={{ margin: 0 }}>Resources & Partners Needed</h3>
            {biz.requirements.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>No requirements listed yet.</p>
            ) : (
              <div className="chip-list">
                {biz.requirements.map((r) => (
                  <span key={r.id} className="badge badge-amber">
                    {r.name} ({r.urgency})
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card form-stack">
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}>
              <Sparkles size={17} color="#286b50" /> Compatible Partners
            </h3>
            <p style={{ margin: 0, fontSize: 11, color: "var(--muted)" }}>{matchData?.note}</p>
            {!matchData?.matches.length ? (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                No matches computed yet.
              </p>
            ) : (
              matchData.matches.map((m) => (
                <div key={m.business_id} style={{ padding: 12, border: "1px solid var(--border)", borderRadius: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <Link href={`/businesses/${m.business_id}`} style={{ fontWeight: 700, fontSize: 13, color: "var(--forest)" }}>
                      {m.business_name}
                    </Link>
                    <span className="badge badge-green">{m.score}% match</span>
                  </div>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                    {m.reasons.join(" · ")}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="form-stack">
          <div className="surface-card form-stack">
            <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}>
              <ShieldCheck size={17} color="#286b50" /> Digital Trust & Reputation
            </h3>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span>Computed trust score</span>
              <strong>{rep?.trust_score ?? 0} / 100</strong>
            </div>
            <div className="score-bar">
              <div className="score-bar-fill" style={{ width: `${rep?.trust_score ?? 0}%` }} />
            </div>
            <div className="card-grid-2" style={{ gap: 10, fontSize: 11 }}>
              <div>Profile completeness: <strong>{rep?.profile_completeness ?? 0}%</strong></div>
              <div>Active collaborations: <strong>{rep?.active_collaborations ?? 0}</strong></div>
              <div>Accepted opportunities: <strong>{rep?.accepted_opportunities ?? 0}</strong></div>
              <div>Verified feedback: <strong>{rep?.feedback_count ?? 0}</strong></div>
            </div>
            <p style={{ margin: 0, fontSize: 10, color: "var(--muted)" }}>{rep?.trust_note}</p>
          </div>

          {!isOwner && user && (
            <div className="surface-card form-stack">
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}>
                <UserPlus size={16} color="#286b50" /> Connect With This Business
              </h3>
              {myBusinesses.length > 0 && (
                <div className="field">
                  <label>From your business</label>
                  <select value={selectedMyBiz || myBusinesses[0].id} onChange={(e) => setSelectedMyBiz(e.target.value)}>
                    {myBusinesses.map((mb) => (
                      <option key={mb.id} value={mb.id}>{mb.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label>Message</label>
                <textarea rows={2} value={connMsg} onChange={(e) => setConnMsg(e.target.value)} placeholder="Introduce your partnership idea..." />
              </div>
              <button className="primary-button" onClick={requestConnect}>
                Send connection request
              </button>
            </div>
          )}

          {isOwner && biz.verification_status === "unverified" && (
            <div className="surface-card form-stack">
              <h3 style={{ margin: 0 }}>Request Identity Verification</h3>
              <div className="field">
                <label>Verification evidence / registration note</label>
                <textarea
                  rows={3}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  placeholder="Provide Udyam / panchayat / local workshop reference..."
                />
              </div>
              <button className="secondary-button" onClick={requestVerification}>
                Submit verification request
              </button>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
