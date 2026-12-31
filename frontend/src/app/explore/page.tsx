"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Compass } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { apiRequest, formatRelativeDate } from "@/lib/api";
import type { BlueprintSummary } from "@/lib/types";

export default function ExplorePage() {
  const [q, setQ] = useState("");
  const params = new URLSearchParams({ scope: "public" });
  if (q.trim()) params.set("q", q.trim());

  const { data = [], isLoading } = useQuery({
    queryKey: ["explore-blueprints", q],
    queryFn: () => apiRequest<BlueprintSummary[]>(`/api/blueprints?${params.toString()}`),
  });

  return (
    <AppShell breadcrumb="Explore Proposals">
      <div className="page-header">
        <div>
          <div className="eyebrow">DISCOVER ECOSYSTEM PROPOSALS</div>
          <h1>Explore Proposals</h1>
          <p>Browse published business frameworks and request to participate with your business.</p>
        </div>
      </div>

      <div className="filter-bar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search published blueprints..."
        />
      </div>

      {isLoading ? (
        <div className="surface-card">Loading published proposals...</div>
      ) : data.length === 0 ? (
        <div className="empty-state">
          <Compass size={26} color="#286b50" />
          <h3>No published proposals found</h3>
          <p>Publish a blueprint from your workspace to invite compatible rural businesses.</p>
        </div>
      ) : (
        <div className="card-grid-2">
          {data.map((bp) => (
            <article key={bp.id} className="surface-card" style={{ display: "grid", gap: 10 }}>
              <div className="chip-list">
                <span className="badge badge-slate">{bp.category}</span>
                <span className="badge badge-green">Published v{bp.current_version_number}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 16 }}>{bp.title}</h3>
              <p style={{ margin: 0, fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
                {bp.description}
              </p>
              <div style={{ fontSize: 11, color: "var(--muted)" }}>
                Owner: <strong>{bp.owner_name}</strong> · {bp.node_count} modules · {bp.member_count} members ·{" "}
                {formatRelativeDate(bp.updated_at)}
              </div>
              <Link href={`/frameworks/${bp.id}`} className="secondary-compact" style={{ justifySelf: "start" }}>
                Open blueprint & join <ArrowUpRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
