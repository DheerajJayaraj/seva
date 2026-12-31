"use client";

import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";

export default function ProfilePage() {
  const { user, setUser, loading } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [locationText, setLocationText] = useState(user?.location_text || "");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  if (!loading && !user) {
    return (
      <AppShell breadcrumb="Profile">
        <div className="empty-state">
          <h3>Sign in to view your profile</h3>
          <Link href="/login" className="primary-button">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const updated = await apiRequest<User>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: fullName || user?.full_name,
          bio,
          phone,
          location_text: locationText,
        }),
      });
      setUser(updated);
      setMsg({ kind: "success", text: "Profile updated." });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not update profile." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumb="Profile">
      <div className="page-header">
        <div>
          <div className="eyebrow">USER IDENTITY</div>
          <h1>Your Profile</h1>
          <p>Maintain your owner identity across registered businesses and blueprints.</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="surface-card form-stack" style={{ maxWidth: 640 }}>
        {msg && <div className={`alert-banner ${msg.kind === "error" ? "alert-error" : "alert-success"}`}>{msg.text}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div className="avatar" style={{ width: 52, height: 52, fontSize: 16 }}>
            {user?.avatar_initials || "SU"}
          </div>
          <div>
            <strong>{user?.full_name}</strong>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{user?.email} · {user?.system_role}</div>
          </div>
        </div>

        <div className="field">
          <label>Full name</label>
          <input value={fullName || user?.full_name || ""} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="form-row-2">
          <div className="field">
            <label>Phone</label>
            <input value={phone || user?.phone || ""} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label>Location</label>
            <input value={locationText || user?.location_text || ""} onChange={(e) => setLocationText(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>Bio</label>
          <textarea rows={4} value={bio || user?.bio || ""} onChange={(e) => setBio(e.target.value)} />
        </div>
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </AppShell>
  );
}
