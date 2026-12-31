"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Building2,
  Clock3,
  Compass,
  FileText,
  Lightbulb,
  Network,
  Plus,
  TrendingUp,
  Users,
  Workflow,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";

type DashboardResponse = {
  authenticated: boolean;
  stats: {
    my_frameworks: number;
    published_proposals: number;
    interested_participants: number;
    pending_applications: number;
    my_businesses?: number;
    open_opportunities?: number;
  };
  frameworks: Array<{
    id: string;
    title: string;
    category: string;
    description: string;
    status: string;
    visibility: string;
    node_count: number;
    version: number;
  }>;
  platform: {
    businesses: number;
    open_opportunities: number;
    published_proposals: number;
  };
};

export default function Dashboard() {
  const { user } = useAuth();

  const { data } = useQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: () => apiRequest<DashboardResponse>("/api/dashboard"),
  });

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <AppShell breadcrumb="Dashboard">
      <section className="welcome-section">
        <div>
          <div className="eyebrow">
            {user ? `WELCOME BACK, ${user.full_name.toUpperCase()}` : "YOUR ENTREPRENEURIAL WORKSPACE"}
          </div>
          <h1>Build something meaningful.</h1>
          <p>
            Turn your ideas into modular blueprints. Connect rural micro-businesses, suppliers, and
            real commercial opportunities.
          </p>
        </div>

        <Link href="/frameworks/new" className="primary-button">
          <Plus size={18} /> Create framework
        </Link>
      </section>

      {user && user.onboarding_status === "pending" && (
        <div className="alert-banner alert-info" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span>Complete your quick 1-minute onboarding to personalize business matches and recommendations.</span>
          <Link href="/onboarding" className="secondary-compact">
            Start onboarding <ArrowUpRight size={14} />
          </Link>
        </div>
      )}

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>{user ? "My frameworks" : "Published proposals"}</span>
            <Workflow size={19} />
          </div>
          <div className="stat-value">{pad(data?.stats.my_frameworks ?? 0)}</div>
          <div className="stat-foot">
            <span className="stat-dot green-dot" /> {user ? "Blueprints you own or joined" : "Public ecosystem drafts"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Published proposals</span>
            <FileText size={19} />
          </div>
          <div className="stat-value">{pad(data?.stats.published_proposals ?? 0)}</div>
          <div className="stat-foot">Available for discovery</div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>{user ? "Active collaborators" : "Registered businesses"}</span>
            <Users size={19} />
          </div>
          <div className="stat-value">{pad(data?.stats.interested_participants ?? 0)}</div>
          <div className="stat-foot">
            {user ? "Across your owned blueprints" : "Connected rural enterprises"}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>{user ? "Pending reviews & invites" : "Open opportunities"}</span>
            <Clock3 size={19} />
          </div>
          <div className="stat-value">{pad(data?.stats.pending_applications ?? 0)}</div>
          <div className="stat-foot">
            <span className="stat-dot amber-dot" /> {user ? "Awaiting action" : "Accepting applications"}
          </div>
        </div>
      </section>

      <section className="content-grid">
        <div className="proposals-section">
          <div className="section-heading">
            <div>
              <h2>{user ? "Your frameworks" : "Featured public blueprints"}</h2>
              <p>
                {user
                  ? "Blueprints you are currently building or collaborating on."
                  : "Explore how rural businesses connect inside SEVA."}
              </p>
            </div>
            <Link href={user ? "/frameworks" : "/explore"} className="text-button" style={{ textDecoration: "none" }}>
              View all <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="proposal-list">
            {data?.frameworks.length ? (
              data.frameworks.map((bp) => (
                <article className="proposal-card" key={bp.id}>
                  <div className="proposal-main">
                    <div className="proposal-icon">
                      <Workflow size={19} color="#286b50" />
                    </div>
                    <div className="proposal-details">
                      <div className="proposal-meta">
                        <span>{bp.category}</span>
                        <span className="meta-separator">·</span>
                        <span>v{bp.version}</span>
                        <span className="meta-separator">·</span>
                        <span>{bp.node_count} modules</span>
                      </div>
                      <h3>{bp.title}</h3>
                      <p>{bp.description || "Modular business blueprint."}</p>
                      <div className="proposal-footer">
                        <span className="status-label">
                          <span className="stat-dot green-dot" />
                          {bp.status}
                        </span>
                        <span>{bp.visibility.replaceAll("_", " ")}</span>
                      </div>
                    </div>
                    <Link
                      href={`/frameworks/${bp.id}`}
                      className="card-arrow"
                      aria-label={`Open ${bp.title}`}
                    >
                      <ArrowUpRight size={19} />
                    </Link>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <h3>No blueprints yet</h3>
                <p>Start by creating a visual framework for your business idea or supply chain.</p>
                <Link href="/frameworks/new" className="primary-button">
                  <Plus size={16} /> Create framework
                </Link>
              </div>
            )}
          </div>

          <div className="activity-heading">
            <div>
              <h2>Continue building</h2>
              <p>Move from isolated operations to connected ecosystems.</p>
            </div>
          </div>

          <div className="continue-card">
            <div className="continue-icon">
              <TrendingUp size={21} />
            </div>
            <div className="continue-details">
              <strong>Develop your next framework</strong>
              <span>
                Add modules, discover compatible partners, and publish revisions with version history.
              </span>
            </div>
            <Link href="/frameworks/new" className="continue-action" style={{ textDecoration: "none" }}>
              Start <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>

        <aside className="right-column">
          <div className="quick-actions">
            <h2>Quick actions</h2>
            <p>What would you like to do?</p>

            <Link href="/frameworks/new" className="quick-action" style={{ textDecoration: "none" }}>
              <span className="quick-icon green-bg">
                <Plus size={19} />
              </span>
              <span>
                <strong>Create a framework</strong>
                <small>Turn an idea into a visual structure</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>

            <Link href="/explore" className="quick-action" style={{ textDecoration: "none" }}>
              <span className="quick-icon beige-bg">
                <Compass size={19} />
              </span>
              <span>
                <strong>Explore proposals</strong>
                <small>Discover published networks & apply</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>

            <Link href="/businesses/new" className="quick-action" style={{ textDecoration: "none" }}>
              <span className="quick-icon blue-bg">
                <Building2 size={19} />
              </span>
              <span>
                <strong>Register a business</strong>
                <small>Showcase capabilities & requirements</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>

            <Link href="/ecosystems" className="quick-action" style={{ textDecoration: "none" }}>
              <span className="quick-icon green-bg">
                <Network size={19} />
              </span>
              <span>
                <strong>View macro ecosystems</strong>
                <small>Link micro-blueprints into chains</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="insight-card">
            <div className="insight-icon">
              <Lightbulb size={20} />
            </div>
            <h3>Ideas grow through connections.</h3>
            <p>
              {data?.platform.businesses ?? 0} businesses and {data?.platform.open_opportunities ?? 0} open
              opportunities are active in SEVA right now.
            </p>
          </div>
        </aside>
      </section>

      <footer className="dashboard-footer">
        <span>SEVA · BUILD TOGETHER</span>
        <span>Entrepreneurial possibilities, connected.</span>
      </footer>
    </AppShell>
  );
}
