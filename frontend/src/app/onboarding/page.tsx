"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";

const INTEREST_OPTIONS = [
  "Tailoring & Apparel",
  "Agriculture & Produce",
  "Packaging",
  "Transportation",
  "Manufacturing",
  "Electronics",
  "Construction",
  "Raw Material Supply",
  "Distribution",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [experience, setExperience] = useState<"beginner" | "experienced">("beginner");
  const [interests, setInterests] = useState<string[]>([]);
  const [locationText, setLocationText] = useState(user?.location_text || "");
  const [saving, setSaving] = useState(false);

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const finish = async (status: "completed" | "skipped", goTo = "/") => {
    setSaving(true);
    try {
      const updated = await apiRequest<User>("/api/auth/onboarding", {
        method: "PATCH",
        body: JSON.stringify({
          status,
          experience_level: status === "completed" ? experience : null,
          interests,
          location_text: locationText,
        }),
      });
      setUser(updated);
      router.push(goTo);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <AppShell breadcrumb="Onboarding">
        <div className="empty-state">
          <h3>Sign in to personalize your workspace</h3>
          <Link href="/login" className="primary-button">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumb="Onboarding">
      <div className="page-header">
        <div>
          <div className="eyebrow">HYBRID ONBOARDING</div>
          <h1>Welcome to SEVA, {user.full_name}</h1>
          <p>
            Tell us a little about where you are starting from — or skip right to your dashboard
            anytime.
          </p>
        </div>
        <button className="secondary-button" disabled={saving} onClick={() => finish("skipped", "/")}>
          Skip for now
        </button>
      </div>

      <div className="surface-card form-stack" style={{ maxWidth: 720 }}>
        <div>
          <strong style={{ fontSize: 13 }}>Which best describes you?</strong>
          <div className="card-grid-2" style={{ marginTop: 10 }}>
            <button
              type="button"
              className="surface-card"
              onClick={() => setExperience("beginner")}
              style={{
                textAlign: "left",
                borderColor: experience === "beginner" ? "var(--green)" : "var(--border)",
                background: experience === "beginner" ? "#f2f8f4" : "white",
              }}
            >
              <strong>Exploring entrepreneurship</strong>
              <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--muted)" }}>
                Start by sketching a simple blueprint and discovering local partners.
              </p>
            </button>
            <button
              type="button"
              className="surface-card"
              onClick={() => setExperience("experienced")}
              style={{
                textAlign: "left",
                borderColor: experience === "experienced" ? "var(--green)" : "var(--border)",
                background: experience === "experienced" ? "#f2f8f4" : "white",
              }}
            >
              <strong>Operating an existing business</strong>
              <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--muted)" }}>
                Register your capabilities, post requirements, and connect with supply chains.
              </p>
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ob-location">Your district / region</label>
          <input
            id="ob-location"
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            placeholder="e.g., Erode, Tamil Nadu"
          />
        </div>

        <div>
          <strong style={{ fontSize: 13 }}>Areas of interest</strong>
          <div className="chip-list" style={{ marginTop: 10 }}>
            {INTEREST_OPTIONS.map((item) => {
              const active = interests.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={`tab-btn ${active ? "tab-btn-active" : ""}`}
                  style={{ border: "1px solid var(--border)" }}
                  onClick={() => toggleInterest(item)}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", paddingTop: 8 }}>
          <button
            className="primary-button"
            disabled={saving}
            onClick={() =>
              finish(
                "completed",
                experience === "experienced" ? "/businesses/new" : "/frameworks/new"
              )
            }
          >
            {experience === "experienced"
              ? "Continue to register business"
              : "Continue to blueprint builder"}
          </button>
          <button
            className="secondary-button"
            disabled={saving}
            onClick={() => finish("completed", "/")}
          >
            Go to dashboard
          </button>
        </div>
      </div>
    </AppShell>
  );
}
