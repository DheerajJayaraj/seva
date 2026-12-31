"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [locationText, setLocationText] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await apiRequest<User>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          email,
          location_text: locationText,
          password,
        }),
      });
      setUser(user);
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Link href="/" className="brand-link">
          <div className="brand-symbol">S</div>
          <div>
            <div className="brand-name">seva</div>
            <div className="brand-caption">BUILD TOGETHER</div>
          </div>
        </Link>
        <div>
          <h1>Start your entrepreneurial ecosystem.</h1>
          <p>
            Whether you are exploring your first business idea or operating an established workshop,
            SEVA helps you map needs, find reliable partners, and scale together.
          </p>
        </div>
        <div style={{ fontSize: 11, color: "#a7c3b2" }}>
          Secure Argon2id password protection · Private-by-default blueprints
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <h2>Create account</h2>
          <p>Establish your owner identity to register businesses and blueprints.</p>

          {error && <div className="alert-banner alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email</label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-loc">District / Location</label>
              <input
                id="reg-loc"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="e.g., Erode, Tamil Nadu"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-pass">Password (min 8 characters)</label>
              <input
                id="reg-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
              />
            </div>

            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p style={{ marginTop: 18, textAlign: "center", fontSize: 12, color: "var(--muted)" }}>
            Already have an account?{" "}
            <Link href="/login" style={{ color: "var(--forest)", fontWeight: 700 }}>
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
