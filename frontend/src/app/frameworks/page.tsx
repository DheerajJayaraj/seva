"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Plus, Trash2, Workflow } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest, formatRelativeDate } from "@/lib/api";
import type { BlueprintSummary } from "@/lib/types";

export default function FrameworksPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<"mine" | "shared">("mine");

  const { data = [], isLoading } = useQuery({
    queryKey: ["blueprints", scope, user?.id],
    queryFn: () => apiRequest<BlueprintSummary[]>(`/api/blueprints?scope=${scope}`),
    enabled: Boolean(user),
  });

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this blueprint and its version history?")) return;
    await apiRequest(`/api/blueprints/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["blueprints"] });
  };

  return (
    <AppShell breadcrumb="My Frameworks">
      <div className="page-header">
        <div>
          <div className="eyebrow">MODULAR BUSINESS BLUEPRINTING</div>
          <h1>My Frameworks</h1>
          <p>Construct, version, publish, and govern visual business structures with controlled access.</p>
        </div>
        <Link href="/frameworks/new" className="primary-button">
          <Plus size={17} /> Create framework
        </Link>
      </div>

      {!loading && !user ? (
        <div className="empty-state">
          <Workflow size={28} color="#286b50" />
          <h3>Sign in to manage persistent blueprints</h3>
          <p>
            You can try the local canvas without an account, or sign in to save blueprints to the
            database with Git-style versioning and private permissions.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <Link href="/login" className="primary-button">Sign in</Link>
            <Link href="/frameworks/new" className="secondary-button">Open local builder</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="tabs-row">
            <button
              className={`tab-btn ${scope === "mine" ? "tab-btn-active" : ""}`}
              onClick={() => setScope("mine")}
            >
              Owned & Active
            </button>
            <button
              className={`tab-btn ${scope === "shared" ? "tab-btn-active" : ""}`}
              onClick={() => setScope("shared")}
            >
              Shared with Me
            </button>
          </div>

          {isLoading ? (
            <div className="surface-card">Loading blueprints...</div>
          ) : data.length === 0 ? (
            <div className="empty-state">
              <Workflow size={26} color="#286b50" />
              <h3>No frameworks here yet</h3>
              <p>Create your first business blueprint to map suppliers, services, and resources.</p>
              <Link href="/frameworks/new" className="primary-button">
                <Plus size={16} /> New framework
              </Link>
            </div>
          ) : (
            <div className="card-grid-2">
              {data.map((bp) => (
                <article key={bp.id} className="surface-card" style={{ display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                    <div className="chip-list">
                      <span className="badge badge-slate">{bp.category}</span>
                      <span className={`badge ${bp.status === "published" ? "badge-green" : "badge-amber"}`}>
                        {bp.status}
                      </span>
                      <span className="badge badge-blue">{bp.visibility.replaceAll("_", " ")}</span>
                    </div>
                    <span className="badge badge-slate">v{bp.current_version_number}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>{bp.title}</h3>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
                    {bp.description || "No description yet."}
                  </p>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>
                    {bp.node_count} nodes · {bp.edge_count} links · Role: <strong>{bp.user_role}</strong> · Updated{" "}
                    {formatRelativeDate(bp.updated_at)}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                    <Link href={`/frameworks/${bp.id}`} className="secondary-compact">
                      Open builder <ArrowUpRight size={14} />
                    </Link>
                    {bp.user_role === "owner" && (
                      <button className="danger-button" onClick={() => handleDelete(bp.id)}>
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
