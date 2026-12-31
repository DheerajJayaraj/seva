"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { Business, Category } from "@/lib/types";

export default function NewBusinessPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiRequest<Category[]>("/api/categories"),
  });

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState("");
  const [capabilitiesText, setCapabilitiesText] = useState("");
  const [requirementsText, setRequirementsText] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && !user) {
    return (
      <AppShell breadcrumb="Register Business">
        <div className="empty-state">
          <h3>Sign in required</h3>
          <p>Every business must have an identifiable owner account.</p>
          <Link href="/login" className="primary-button">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const capabilities = capabilitiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => ({ kind: "service" as const, name: item, is_marketplace_listed: true }));
      const requirements = requirementsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((item) => ({ kind: "material" as const, name: item, urgency: "medium" as const }));

      const created = await apiRequest<Business>("/api/businesses", {
        method: "POST",
        body: JSON.stringify({
          name,
          category_id: categoryId || null,
          custom_category: customCategory,
          description,
          location_text: locationText,
          district,
          state: stateName,
          production_capacity: capacity,
          contact_email: contactEmail,
          contact_phone: contactPhone,
          capabilities,
          requirements,
        }),
      });
      router.push(`/businesses/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register business.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell breadcrumb="Register Business">
      <div className="page-header">
        <div>
          <div className="eyebrow">BUSINESS IDENTITY</div>
          <h1>Register Your Business</h1>
          <p>
            List what you offer and what you need so compatible businesses and blueprints can
            discover you automatically.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="surface-card form-stack" style={{ maxWidth: 760 }}>
        {error && <div className="alert-banner alert-error">{error}</div>}

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="biz-name">Business name *</label>
            <input id="biz-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Kaveri Tailoring Collective" />
          </div>
          <div className="field">
            <label htmlFor="biz-cat">Category</label>
            <select id="biz-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select category (or type custom)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="biz-custom">Custom category (optional)</label>
            <input id="biz-custom" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="e.g., Bamboo Craft" />
          </div>
          <div className="field">
            <label htmlFor="biz-cap">Production capacity</label>
            <input id="biz-cap" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="e.g., 1,000 units / week" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="biz-desc">Description</label>
          <textarea id="biz-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does your business produce, supply, or deliver?" />
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="biz-district">District</label>
            <input id="biz-district" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g., Erode" />
          </div>
          <div className="field">
            <label htmlFor="biz-state">State</label>
            <input id="biz-state" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="e.g., Tamil Nadu" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="biz-loc">Full address / hub description</label>
          <input id="biz-loc" value={locationText} onChange={(e) => setLocationText(e.target.value)} placeholder="Town / industrial cluster / block" />
        </div>

        <div className="form-row-2">
          <div className="field">
            <label htmlFor="biz-email">Contact email</label>
            <input id="biz-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="biz-phone">Contact phone</label>
            <input id="biz-phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="biz-caps">Capabilities / Products / Services offered (comma-separated)</label>
          <input id="biz-caps" value={capabilitiesText} onChange={(e) => setCapabilitiesText(e.target.value)} placeholder="e.g., Garment Tailoring, Cotton Uniforms" />
        </div>

        <div className="field">
          <label htmlFor="biz-reqs">Resources / Suppliers needed (comma-separated)</label>
          <input id="biz-reqs" value={requirementsText} onChange={(e) => setRequirementsText(e.target.value)} placeholder="e.g., Cotton Fabric, Eco Packaging Boxes, Regional Transportation" />
        </div>

        <div className="alert-banner alert-info" style={{ marginBottom: 0 }}>
          New businesses start as <strong>unverified</strong>. You can submit verification evidence
          from your business profile page.
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button type="submit" className="primary-button" disabled={submitting}>
            {submitting ? "Registering..." : "Register business"}
          </button>
          <Link href="/businesses" className="secondary-button">Cancel</Link>
        </div>
      </form>
    </AppShell>
  );
}
