"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BadgeCheck, Building2, MapPin, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { apiRequest } from "@/lib/api";
import type { Business, Category } from "@/lib/types";

function BusinessesInner() {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiRequest<Category[]>("/api/categories"),
  });

  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (category) params.set("category", category);
  if (verifiedOnly) params.set("verified_only", "true");

  const { data: businesses = [], isLoading } = useQuery({
    queryKey: ["businesses", q, category, verifiedOnly],
    queryFn: () => apiRequest<Business[]>(`/api/businesses?${params.toString()}`),
  });

  return (
    <AppShell breadcrumb="Businesses">
      <div className="page-header">
        <div>
          <div className="eyebrow">ENTREPRENEURIAL NETWORKING</div>
          <h1>Business Directory</h1>
          <p>Discover rural micro-businesses, suppliers, manufacturers, and service providers.</p>
        </div>
        <Link href="/businesses/new" className="primary-button">
          <Plus size={17} /> Register business
        </Link>
      </div>

      <div className="filter-bar">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by business name, product, service, or district..."
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
          />
          Verified only
        </label>
      </div>

      {isLoading ? (
        <div className="surface-card">Loading businesses...</div>
      ) : businesses.length === 0 ? (
        <div className="empty-state">
          <Building2 size={26} color="#286b50" />
          <h3>No matching businesses</h3>
          <p>Try broadening your filters or register your own business to become discoverable.</p>
          <Link href="/businesses/new" className="primary-button">Register business</Link>
        </div>
      ) : (
        <div className="card-grid-3">
          {businesses.map((biz) => (
            <article key={biz.id} className="surface-card" style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span className="badge badge-slate">{biz.category_name}</span>
                {biz.verification_status === "verified" ? (
                  <span className="badge badge-green">
                    <BadgeCheck size={12} /> Verified
                  </span>
                ) : (
                  <span className="badge badge-amber">{biz.verification_status}</span>
                )}
              </div>
              <h3 style={{ margin: 0, fontSize: 15 }}>{biz.name}</h3>
              <p style={{ margin: 0, fontSize: 12, color: "var(--muted)", lineHeight: 1.55 }}>
                {biz.description || "Registered rural enterprise."}
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "var(--muted)" }}>
                <MapPin size={13} /> {biz.location_text || `${biz.district}, ${biz.state}`.trim() || "Location pending"}
              </div>
              {biz.capabilities.length > 0 && (
                <div className="chip-list">
                  {biz.capabilities.slice(0, 3).map((c) => (
                    <span key={c.id} className="badge badge-green">{c.name}</span>
                  ))}
                </div>
              )}
              <Link href={`/businesses/${biz.id}`} className="secondary-compact" style={{ justifySelf: "start", marginTop: 4 }}>
                View profile & matches <ArrowUpRight size={14} />
              </Link>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}

export default function BusinessesPage() {
  return (
    <Suspense fallback={<AppShell breadcrumb="Businesses"><div className="surface-card">Loading...</div></AppShell>}>
      <BusinessesInner />
    </Suspense>
  );
}
