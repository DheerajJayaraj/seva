"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Network, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";

type EcosystemSummary = {
  id: string;
  title: string;
  description: string;
  blueprint_count: number;
  link_count: number;
};

type EcosystemDetail = {
  id: string;
  title: string;
  description: string;
  blueprints: Array<{
    id: string;
    title: string;
    category: string;
    node_count: number;
    restricted: boolean;
  }>;
  links: Array<{
    id: string;
    source_blueprint_id: string;
    source_title: string;
    target_blueprint_id: string;
    target_title: string;
    relationship_type: string;
    label: string;
    status: string;
    can_approve: boolean;
  }>;
  insights: string[];
};

export default function EcosystemsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const { data: ecosystems = [] } = useQuery({
    queryKey: ["ecosystems", user?.id],
    queryFn: () => apiRequest<EcosystemSummary[]>("/api/ecosystems"),
  });

  const activeId = selectedId || ecosystems[0]?.id || null;

  const { data: detail } = useQuery({
    queryKey: ["ecosystem", activeId, user?.id],
    queryFn: () => apiRequest<EcosystemDetail>(`/api/ecosystems/${activeId}`),
    enabled: Boolean(activeId),
  });

  const createEco = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ id: string }>("/api/ecosystems", {
      method: "POST",
      body: JSON.stringify({ title: newTitle, description: newDesc, visibility: "public" }),
    });
    setNewTitle("");
    setNewDesc("");
    setShowCreate(false);
    setSelectedId(res.id);
    queryClient.invalidateQueries({ queryKey: ["ecosystems"] });
  };

  const approveLink = async (linkId: string) => {
    await apiRequest(`/api/ecosystems/links/${linkId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "active" }),
    });
    queryClient.invalidateQueries({ queryKey: ["ecosystem", activeId] });
  };

  const flowNodes: Node[] = (detail?.blueprints || []).map((bp, idx) => ({
    id: bp.id,
    position: { x: 80 + idx * 300, y: 140 },
    data: {
      label: bp.restricted ? "Private Blueprint (Restricted)" : `${bp.title}\n(${bp.category} · ${bp.node_count} modules)`,
    },
    style: {
      width: 230,
      padding: 14,
      borderRadius: 10,
      border: bp.restricted ? "1px dashed #a8b5ac" : "1.5px solid #286b50",
      background: bp.restricted ? "#f3f5f3" : "#ffffff",
      fontSize: 12,
      fontWeight: 600,
      color: "#174c38",
      whiteSpace: "pre-line",
    },
  }));

  const flowEdges: Edge[] = (detail?.links || []).map((l) => ({
    id: l.id,
    source: l.source_blueprint_id,
    target: l.target_blueprint_id,
    label: l.label || l.relationship_type,
    animated: l.status === "active",
    style: { stroke: l.status === "active" ? "#286b50" : "#b58b42", strokeWidth: 2 },
  }));

  return (
    <AppShell breadcrumb="Ecosystems">
      <div className="page-header">
        <div>
          <div className="eyebrow">MICRO-TO-MACRO SCALING</div>
          <h1>Interconnected Ecosystems</h1>
          <p>
            Connect individual business blueprints into regional production chains while preserving
            every owner&apos;s privacy and permissions.
          </p>
        </div>
        {user && (
          <button className="primary-button" onClick={() => setShowCreate((v) => !v)}>
            <Plus size={16} /> New ecosystem
          </button>
        )}
      </div>

      {showCreate && (
        <form onSubmit={createEco} className="surface-card form-stack" style={{ marginBottom: 18, maxWidth: 640 }}>
          <div className="field">
            <label>Ecosystem title</label>
            <input required minLength={3} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea rows={2} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
          </div>
          <button className="primary-button" type="submit">Create ecosystem</button>
        </form>
      )}

      <div className="tabs-row">
        {ecosystems.map((eco) => (
          <button
            key={eco.id}
            className={`tab-btn ${activeId === eco.id ? "tab-btn-active" : ""}`}
            onClick={() => setSelectedId(eco.id)}
          >
            <Network size={13} style={{ marginRight: 5 }} /> {eco.title}
          </button>
        ))}
      </div>

      {!detail ? (
        <div className="empty-state">
          <Network size={28} color="#286b50" />
          <h3>No ecosystems yet</h3>
          <p>Create an ecosystem to connect upstream suppliers, manufacturers, and distributors.</p>
        </div>
      ) : (
        <div className="form-stack">
          <div className="surface-card">
            <h3 style={{ margin: "0 0 6px" }}>{detail.title}</h3>
            <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>{detail.description}</p>
          </div>

          <div className="ecosystem-canvas-wrap">
            <ReactFlow nodes={flowNodes} edges={flowEdges} fitView fitViewOptions={{ padding: 0.35 }}>
              <Background color="#dfe7df" gap={20} />
              <Controls />
            </ReactFlow>
          </div>

          <div className="card-grid-2">
            <div className="surface-card form-stack">
              <h3 style={{ margin: 0 }}>Scaling Insights</h3>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: "var(--muted)", display: "grid", gap: 6 }}>
                {detail.insights.map((ins, i) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            </div>

            <div className="surface-card form-stack">
              <h3 style={{ margin: 0 }}>Inter-Blueprint Links ({detail.links.length})</h3>
              {detail.links.map((l) => (
                <div key={l.id} style={{ padding: 10, border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <div>
                    <strong>{l.source_title}</strong> → <strong>{l.target_title}</strong>
                    <div style={{ fontSize: 10, color: "var(--muted)" }}>{l.label || l.relationship_type}</div>
                  </div>
                  {l.can_approve ? (
                    <button className="primary-button" style={{ padding: "5px 10px" }} onClick={() => approveLink(l.id)}>
                      Approve
                    </button>
                  ) : (
                    <span className="badge badge-green">{l.status}</span>
                  )}
                </div>
              ))}
              <Link href="/explore" className="text-button" style={{ textDecoration: "none" }}>
                Browse blueprints to link →
              </Link>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
