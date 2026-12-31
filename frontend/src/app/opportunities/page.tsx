"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, BriefcaseBusiness, MapPin, Plus, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { Business, Opportunity } from "@/lib/types";

export default function OpportunitiesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [oppCat, setOppCat] = useState("supplier");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [locationText, setLocationText] = useState("");
  const [capacityNeeded, setCapacityNeeded] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [error, setError] = useState("");

  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category) params.set("category", category);

  const { data: opps = [], isLoading } = useQuery({
    queryKey: ["opportunities", q, category],
    queryFn: () => apiRequest<Opportunity[]>(`/api/opportunities?${params.toString()}`),
  });

  const { data: myBusinesses = [] } = useQuery({
    queryKey: ["my-businesses", user?.id],
    queryFn: () => apiRequest<Business[]>("/api/businesses?mine=true"),
    enabled: Boolean(user && createOpen),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiRequest("/api/opportunities", {
        method: "POST",
        body: JSON.stringify({
          title,
          category: oppCat,
          description,
          requirements: requirements.split(",").map((s) => s.trim()).filter(Boolean),
          location_text: locationText,
          capacity_needed: capacityNeeded,
          business_id: businessId || null,
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setRequirements("");
      queryClient.invalidateQueries({ queryKey: ["opportunities"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post opportunity.");
    }
  };

  return (
    <AppShell breadcrumb="Opportunities">
      <div className="page-header">
        <div>
          <div className="eyebrow">OPPORTUNITY BOARD</div>
          <h1>Commercial Opportunities</h1>
          <p>Find supplier needs, distributor partnerships, transport contracts, and collaborators.</p>
        </div>
        {user ? (
          <button className="primary-button" onClick={() => setCreateOpen(true)}>
            <Plus size={17} /> Post opportunity
          </button>
        ) : (
          <Link href="/login" className="primary-button">Sign in to post</Link>
        )}
      </div>

      <div className="filter-bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search opportunities..." />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All types</option>
          <option value="supplier">Seeking Supplier</option>
          <option value="distributor">Seeking Distributor</option>
          <option value="transport">Transport Contract</option>
          <option value="collaborator">Collaborator</option>
          <option value="capacity">Production Capacity</option>
        </select>
      </div>

      {isLoading ? (
        <div className="surface-card">Loading opportunities...</div>
      ) : opps.length === 0 ? (
        <div className="empty-state">
          <BriefcaseBusiness size={26} color="#286b50" />
          <h3>No opportunities found</h3>
          <p>Publish your first requirement so compatible businesses can apply directly.</p>
        </div>
      ) : (
        <div className="card-grid-2">
          {opps.map((o) => (
            <article key={o.id} className="surface-card" style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <div className="chip-list">
                  <span className="badge badge-blue">{o.category}</span>
                  <span className={`badge ${o.status === "open" ? "badge-green" : "badge-slate"}`}>
                    {o.status.replaceAll("_", " ")}
                  </span>
                </div>
                <span style={{ fontSize: 11, color: "var(--muted)" }}>{o.application_count} applied</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 15 }}>{o.title}</h3>
              <p style={{ margin: 0, fontSize: 12, color: "var(--muted)", lineHeight: 1.55 }}>{o.description}</p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: "var(--muted)" }}>
                {o.location_text && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <MapPin size={12} /> {o.location_text}
                  </span>
                )}
                {o.capacity_needed && <span>Need: {o.capacity_needed}</span>}
              </div>
              {o.requirements.length > 0 && (
                <div className="chip-list">
                  {o.requirements.slice(0, 4).map((r) => (
                    <span key={r} className="badge badge-slate">{r}</span>
                  ))}
                </div>
              )}
              <Link href={`/opportunities/${o.id}`} className="secondary-compact" style={{ justifySelf: "start" }}>
                View details & apply <ArrowUpRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      )}

      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Post Commercial Opportunity</h3>
              <button className="property-close" onClick={() => setCreateOpen(false)}>
                <X size={17} />
              </button>
            </div>
            {error && <div className="alert-banner alert-error">{error}</div>}
            <form onSubmit={handleCreate} className="form-stack">
              <div className="field">
                <label>Title *</label>
                <input required minLength={3} value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Category</label>
                  <select value={oppCat} onChange={(e) => setOppCat(e.target.value)}>
                    <option value="supplier">Seeking Supplier</option>
                    <option value="distributor">Seeking Distributor</option>
                    <option value="transport">Transport Contract</option>
                    <option value="collaborator">Collaborator</option>
                    <option value="capacity">Production Capacity</option>
                  </select>
                </div>
                <div className="field">
                  <label>Attach your business</label>
                  <select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
                    <option value="">None</option>
                    {myBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Description *</label>
                <textarea required minLength={5} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="form-row-2">
                <div className="field">
                  <label>Location</label>
                  <input value={locationText} onChange={(e) => setLocationText(e.target.value)} placeholder="District / route" />
                </div>
                <div className="field">
                  <label>Capacity / Volume</label>
                  <input value={capacityNeeded} onChange={(e) => setCapacityNeeded(e.target.value)} placeholder="e.g., 2,000 units/mo" />
                </div>
              </div>
              <div className="field">
                <label>Requirements (comma-separated)</label>
                <input value={requirements} onChange={(e) => setRequirements(e.target.value)} placeholder="Cotton, Weekly delivery" />
              </div>
              <button className="primary-button" type="submit">Publish opportunity</button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
