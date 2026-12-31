"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { User } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await apiRequest<User>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setUser(user);
      router.push(user.onboarding_status === "pending" ? "/onboarding" : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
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
          <h1>Connect rural businesses into scalable ecosystems.</h1>
          <p>
            Build modular business blueprints, discover compatible suppliers, manage ownership and
            permissions securely, and grow commercial networks together.
          </p>
        </div>
        <div style={{ fontSize: 11, color: "#a7c3b2" }}>
          SEVA · Modular Entrepreneurial Ecosystem
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-card">
          <h2>Sign in</h2>
          <p>Access your workspace, blueprints, and collaborations.</p>

          {error && <div className="alert-banner alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <button className="primary-button" type="submit" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="alert-banner alert-info" style={{ marginTop: 18, marginBottom: 0 }}>
            <strong>Demo accounts</strong> (password: <code>SevaDemo!2026</code>):<br />
            <button
              type="button"
              className="text-button"
              style={{ marginTop: 6 }}
              onClick={() => {
                setEmail("demo@seva.org");
                setPassword("SevaDemo!2026");
              }}
            >
              Fill demo owner (demo@seva.org)
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setEmail("lakshmi@seva.org");
                setPassword("SevaDemo!2026");
              }}
            >
              Fill tailoring unit (lakshmi@seva.org)
            </button>
          </div>

          <p style={{ marginTop: 18, textAlign: "center", fontSize: 12, color: "var(--muted)" }}>
            New to SEVA?{" "}
            <Link href="/register" style={{ color: "var(--forest)", fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
