"use client";

import {
  LayoutDashboard,
  Workflow,
  Compass,
  Building2,
  BriefcaseBusiness,
  Users,
  Lightbulb,
  Settings,
  Bell,
  Plus,
  ArrowUpRight,
  Search,
  ChevronDown,
  FileText,
  Clock3,
  TrendingUp,
  Menu,
  X,
} from "lucide-react";
import { useState } from "react";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "My Frameworks", icon: Workflow },
  { label: "Explore Proposals", icon: Compass },
  { label: "My Businesses", icon: Building2 },
  { label: "Opportunities", icon: BriefcaseBusiness },
  { label: "Participants", icon: Users },
];

const proposals = [
  {
    title: "Rural Clothing Manufacturing Network",
    category: "Manufacturing",
    description:
      "A connected network of local fabric suppliers, tailoring units and distribution partners.",
    status: "Developing",
    participants: "6 interested",
    progress: "Framework development",
    icon: "✂",
  },
  {
    title: "Community Food Processing Network",
    category: "Food & Agriculture",
    description:
      "Connecting local agricultural producers with food processing and distribution opportunities.",
    status: "Early idea",
    participants: "3 interested",
    progress: "Initial concept",
    icon: "🌾",
  },
];

function Sidebar({
  mobileOpen,
  onClose,
}: {
  mobileOpen: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close navigation overlay"
          className="sidebar-overlay"
          onClick={onClose}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-symbol">S</div>
          <div>
            <div className="brand-name">seva</div>
            <div className="brand-caption">BUILD TOGETHER</div>
          </div>
          <button
            className="mobile-close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${item.active ? "nav-active" : ""}`}
              onClick={() => {
                if (!item.active) {
                  window.alert(`${item.label} is being developed.`);
                }
                onClose();
              }}
            >
              <item.icon size={19} strokeWidth={1.8} />
              <span>{item.label}</span>
              {item.active && <span className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">
              <Lightbulb size={20} />
            </div>
            <strong>Have an idea?</strong>
            <p>Start building your next business framework.</p>
            <button
              onClick={() =>
                window.alert("Framework Builder will be implemented next.")
              }
            >
              Start creating <ArrowUpRight size={15} />
            </button>
          </div>

          <button className="nav-item settings-item">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="user-profile">
            <div className="avatar">DJ</div>
            <div className="user-info">
              <strong>Workspace Owner</strong>
              <span>Personal account</span>
            </div>
            <ChevronDown size={16} />
          </div>
        </div>
      </aside>
    </>
  );
}

export default function Dashboard() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <main className="app-shell">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <section className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            Workspace <span>/</span> <strong>Dashboard</strong>
          </div>

          <div className="topbar-actions">
            <button className="icon-button" aria-label="Search">
              <Search size={19} />
            </button>
            <button className="icon-button notification-button" aria-label="Notifications">
              <Bell size={19} />
              <span />
            </button>
            <div className="topbar-avatar">DJ</div>
          </div>
        </header>

        <div className="dashboard-container">
          <section className="welcome-section">
            <div>
              <div className="eyebrow">YOUR ENTREPRENEURIAL WORKSPACE</div>
              <h1>Build something meaningful.</h1>
              <p>
                Turn your ideas into frameworks. Connect people, businesses
                and opportunities.
              </p>
            </div>

            <button
              className="primary-button"
              onClick={() =>
                window.alert("The interactive Framework Builder is coming next.")
              }
            >
              <Plus size={18} /> Create framework
            </button>
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-top">
                <span>My frameworks</span>
                <Workflow size={19} />
              </div>
              <div className="stat-value">02</div>
              <div className="stat-foot">
                <span className="stat-dot green-dot" /> Ideas in development
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Published proposals</span>
                <FileText size={19} />
              </div>
              <div className="stat-value">01</div>
              <div className="stat-foot">Available for discovery</div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Interested participants</span>
                <Users size={19} />
              </div>
              <div className="stat-value">09</div>
              <div className="stat-foot">Across your frameworks</div>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>Pending applications</span>
                <Clock3 size={19} />
              </div>
              <div className="stat-value">03</div>
              <div className="stat-foot">
                <span className="stat-dot amber-dot" /> Awaiting your review
              </div>
            </div>
          </section>

          <section className="content-grid">
            <div className="proposals-section">
              <div className="section-heading">
                <div>
                  <h2>Your frameworks</h2>
                  <p>Ideas you are currently developing.</p>
                </div>
                <button className="text-button">
                  View all <ArrowUpRight size={16} />
                </button>
              </div>

              <div className="proposal-list">
                {proposals.map((proposal) => (
                  <article className="proposal-card" key={proposal.title}>
                    <div className="proposal-main">
                      <div className="proposal-icon">{proposal.icon}</div>
                      <div className="proposal-details">
                        <div className="proposal-meta">
                          <span>{proposal.category}</span>
                          <span className="meta-separator">·</span>
                          <span>{proposal.progress}</span>
                        </div>
                        <h3>{proposal.title}</h3>
                        <p>{proposal.description}</p>
                        <div className="proposal-footer">
                          <span className="status-label">
                            <span className="stat-dot green-dot" />
                            {proposal.status}
                          </span>
                          <span>{proposal.participants}</span>
                        </div>
                      </div>
                      <button
                        className="card-arrow"
                        aria-label={`Open ${proposal.title}`}
                      >
                        <ArrowUpRight size={19} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="activity-heading">
                <div>
                  <h2>Continue building</h2>
                  <p>Pick up where your ideas begin.</p>
                </div>
              </div>

              <div className="continue-card">
                <div className="continue-icon">
                  <TrendingUp size={21} />
                </div>
                <div className="continue-details">
                  <strong>Develop your next framework</strong>
                  <span>
                    Add nodes, connect businesses and invite participants.
                  </span>
                </div>
                <button
                  className="continue-action"
                  onClick={() =>
                    window.alert("Framework Builder will be implemented next.")
                  }
                >
                  Start <ArrowUpRight size={16} />
                </button>
              </div>
            </div>

            <aside className="right-column">
              <div className="quick-actions">
                <h2>Quick actions</h2>
                <p>What would you like to do?</p>

                <button
                  className="quick-action"
                  onClick={() =>
                    window.alert("Framework Builder will be implemented next.")
                  }
                >
                  <span className="quick-icon green-bg">
                    <Plus size={19} />
                  </span>
                  <span>
                    <strong>Create a framework</strong>
                    <small>Turn an idea into a visual structure</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>

                <button
                  className="quick-action"
                  onClick={() =>
                    window.alert("Proposal discovery is coming soon.")
                  }
                >
                  <span className="quick-icon beige-bg">
                    <Compass size={19} />
                  </span>
                  <span>
                    <strong>Explore proposals</strong>
                    <small>Discover ideas from other entrepreneurs</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>

                <button
                  className="quick-action"
                  onClick={() =>
                    window.alert("Business registration is coming soon.")
                  }
                >
                  <span className="quick-icon blue-bg">
                    <Building2 size={19} />
                  </span>
                  <span>
                    <strong>Register a business</strong>
                    <small>Showcase your business capabilities</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              </div>

              <div className="insight-card">
                <div className="insight-icon">
                  <Lightbulb size={20} />
                </div>
                <h3>Ideas grow through connections.</h3>
                <p>
                  Build your framework, invite people with the right skills
                  and let your proposal find its potential.
                </p>
              </div>
            </aside>
          </section>

          <footer className="dashboard-footer">
            <span>SEVA · BUILD TOGETHER</span>
            <span>Entrepreneurial possibilities, connected.</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

