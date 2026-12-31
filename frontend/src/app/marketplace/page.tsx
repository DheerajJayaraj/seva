"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Send, Store, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";

type SupplyItem = {
  id: string;
  name: string;
  kind: string;
  capacity_note: string;
  unit_price_note: string;
  business_id: string;
  business_name: string;
  category_name: string;
  location_text: string;
  verification_status: string;
};

type DemandItem = {
  id: string;
  name: string;
  kind: string;
  quantity_note: string;
  urgency: string;
  business_id: string;
  business_name: string;
  location_text: string;
};

type EnquiryRow = {
  id: string;
  subject: string;
  message: string;
  quantity_note: string;
  status: string;
  reply_message: string;
  sender_name: string;
  target_business_name: string;
  is_incoming: boolean;
};

export default function MarketplacePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"supply" | "demand" | "enquiries">("supply");
  const [q, setQ] = useState("");
  const [enqTarget, setEnqTarget] = useState<SupplyItem | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [qty, setQty] = useState("");
  const [feedback, setFeedback] = useState("");

  const { data } = useQuery({
    queryKey: ["marketplace", q],
    queryFn: () =>
      apiRequest<{ supply: SupplyItem[]; demand: DemandItem[] }>(
        `/api/marketplace/listings?q=${encodeURIComponent(q.trim())}`
      ),
  });

  const { data: enquiries = [] } = useQuery({
    queryKey: ["marketplace-enquiries", user?.id],
    queryFn: () => apiRequest<EnquiryRow[]>("/api/marketplace/enquiries"),
    enabled: Boolean(user && tab === "enquiries"),
  });

  const sendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enqTarget) return;
    await apiRequest("/api/marketplace/enquiries", {
      method: "POST",
      body: JSON.stringify({
        target_business_id: enqTarget.business_id,
        capability_id: enqTarget.id,
        subject,
        message,
        quantity_note: qty,
      }),
    });
    setEnqTarget(null);
    setSubject("");
    setMessage("");
    setQty("");
    setFeedback("B2B enquiry sent to supplier.");
    queryClient.invalidateQueries({ queryKey: ["marketplace-enquiries"] });
  };

  return (
    <AppShell breadcrumb="Marketplace">
      <div className="page-header">
        <div>
          <div className="eyebrow">B2B SUPPLY & DEMAND</div>
          <h1>Ecosystem Marketplace</h1>
          <p>
            Discover real products, services, and unmet demand from registered rural businesses —
            designed for commercial collaboration, not generic retail.
          </p>
        </div>
      </div>

      {feedback && <div className="alert-banner alert-success">{feedback}</div>}

      <div className="tabs-row">
        <button className={`tab-btn ${tab === "supply" ? "tab-btn-active" : ""}`} onClick={() => setTab("supply")}>
          Supply & Capabilities ({data?.supply.length ?? 0})
        </button>
        <button className={`tab-btn ${tab === "demand" ? "tab-btn-active" : ""}`} onClick={() => setTab("demand")}>
          Active Demand ({data?.demand.length ?? 0})
        </button>
        <button className={`tab-btn ${tab === "enquiries" ? "tab-btn-active" : ""}`} onClick={() => setTab("enquiries")}>
          My Enquiries
        </button>
      </div>

      {tab !== "enquiries" && (
        <div className="filter-bar">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search materials, services, or district..." />
        </div>
      )}

      {tab === "supply" && (
        <div className="card-grid-3">
          {(data?.supply || []).map((item) => (
            <article key={item.id} className="surface-card" style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span className="badge badge-slate">{item.kind}</span>
                {item.verification_status === "verified" && (
                  <span className="badge badge-green"><BadgeCheck size={12} /> Verified</span>
                )}
              </div>
              <h3 style={{ margin: 0, fontSize: 15 }}>{item.name}</h3>
              <Link href={`/businesses/${item.business_id}`} style={{ fontSize: 12, color: "var(--forest)", fontWeight: 600 }}>
                {item.business_name}
              </Link>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                {[item.capacity_note, item.unit_price_note, item.location_text].filter(Boolean).join(" · ")}
              </div>
              {user && (
                <button
                  className="secondary-compact"
                  style={{ justifySelf: "start", marginTop: 4 }}
                  onClick={() => {
                    setEnqTarget(item);
                    setSubject(`Enquiry: ${item.name}`);
                  }}
                >
                  <Send size={13} /> Send enquiry
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === "demand" && (
        <div className="card-grid-3">
          {(data?.demand || []).map((item) => (
            <article key={item.id} className="surface-card" style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span className="badge badge-amber">{item.urgency} urgency</span>
                <span className="badge badge-slate">{item.kind}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 15 }}>{item.name}</h3>
              <Link href={`/businesses/${item.business_id}`} style={{ fontSize: 12, color: "var(--forest)", fontWeight: 600 }}>
                Needed by {item.business_name}
              </Link>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                {[item.quantity_note, item.location_text].filter(Boolean).join(" · ")}
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "enquiries" && (
        !user ? (
          <div className="empty-state">
            <Store size={26} color="#286b50" />
            <h3>Sign in to view B2B enquiries</h3>
            <Link href="/login" className="primary-button">Sign in</Link>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="empty-state">
            <h3>No enquiries yet</h3>
            <p>Send a supply enquiry from any listed capability to start a B2B conversation.</p>
          </div>
        ) : (
          <div className="form-stack">
            {enquiries.map((e) => (
              <div key={e.id} className="surface-card" style={{ display: "grid", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{e.subject}</strong>
                  <span className="badge badge-green">{e.status}</span>
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  {e.is_incoming ? `From ${e.sender_name}` : `To ${e.target_business_name}`} {e.quantity_note && `· Qty: ${e.quantity_note}`}
                </div>
                <p style={{ margin: 0, fontSize: 12 }}>{e.message}</p>
                {e.reply_message && (
                  <div className="alert-banner alert-info" style={{ marginBottom: 0 }}>
                    <strong>Reply:</strong> {e.reply_message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {enqTarget && (
        <div className="modal-backdrop" onClick={() => setEnqTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>B2B Enquiry to {enqTarget.business_name}</h3>
              <button className="property-close" onClick={() => setEnqTarget(null)}>
                <X size={17} />
              </button>
            </div>
            <form onSubmit={sendEnquiry} className="form-stack">
              <div className="field">
                <label>Subject</label>
                <input required value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
              <div className="field">
                <label>Estimated quantity / schedule</label>
                <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g., 1,000 meters/month" />
              </div>
              <div className="field">
                <label>Message</label>
                <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share delivery location, quality needs, and timeline..." />
              </div>
              <button className="primary-button" type="submit">Send enquiry</button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
