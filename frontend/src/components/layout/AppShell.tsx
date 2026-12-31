"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Building2,
  Compass,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  Network,
  Search,
  Settings,
  Store,
  UserRound,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest } from "@/lib/api";
import type { NotificationItem } from "@/lib/types";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/frameworks", label: "My Frameworks", icon: Workflow },
  { href: "/explore", label: "Explore Proposals", icon: Compass },
  { href: "/businesses", label: "Businesses", icon: Building2 },
  { href: "/opportunities", label: "Opportunities", icon: BriefcaseBusiness },
  { href: "/participants", label: "Participants", icon: Users },
  { href: "/ecosystems", label: "Ecosystems", icon: Network },
  { href: "/marketplace", label: "Marketplace", icon: Store },
];

export function AppShell({
  breadcrumb,
  children,
}: {
  breadcrumb: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: () =>
      apiRequest<{ unread_count: number; items: NotificationItem[] }>(
        "/api/notifications"
      ),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const markAllRead = async () => {
    await apiRequest("/api/notifications/read-all", { method: "POST" });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      await apiRequest(`/api/notifications/${item.id}/read`, { method: "POST" });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }
    setNotifOpen(false);
    if (item.link_path) router.push(item.link_path);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchText.trim();
    if (!trimmed) return;
    setSearchOpen(false);
    router.push(`/businesses?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <main className="app-shell">
      {mobileOpen && (
        <button
          aria-label="Close navigation overlay"
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <Link href="/" className="brand-link" onClick={() => setMobileOpen(false)}>
            <div className="brand-symbol">S</div>
            <div>
              <div className="brand-name">seva</div>
              <div className="brand-caption">BUILD TOGETHER</div>
            </div>
          </Link>
          <button
            className="mobile-close"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? "nav-active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                <item.icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {active && <span className="active-indicator" />}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">
              <Lightbulb size={18} />
            </div>
            <strong>Have an idea?</strong>
            <p>Start building your next business framework.</p>
            <Link
              href="/frameworks/new"
              className="sidebar-help-link"
              onClick={() => setMobileOpen(false)}
            >
              Start creating <ArrowUpRight size={15} />
            </Link>
          </div>

          <Link
            href="/settings"
            className={`nav-item settings-item ${
              pathname.startsWith("/settings") ? "nav-active" : ""
            }`}
            onClick={() => setMobileOpen(false)}
          >
            <Settings size={18} />
            <span>Settings</span>
          </Link>

          {user ? (
            <div className="user-profile">
              <Link
                href="/profile"
                className="user-profile-link"
                onClick={() => setMobileOpen(false)}
              >
                <div className="avatar">{user.avatar_initials}</div>
                <div className="user-info">
                  <strong>{user.full_name}</strong>
                  <span>{user.location_text || "Personal account"}</span>
                </div>
              </Link>
              <button
                className="sidebar-logout"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="user-profile guest-profile">
              <Link
                href="/login"
                className="guest-auth-link"
                onClick={() => setMobileOpen(false)}
              >
                <UserRound size={15} /> Sign in
              </Link>
              <Link
                href="/register"
                className="guest-auth-link guest-primary"
                onClick={() => setMobileOpen(false)}
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </aside>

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
            Workspace <span>/</span> <strong>{breadcrumb}</strong>
          </div>

          <div className="topbar-actions">
            {searchOpen ? (
              <form onSubmit={handleSearch} className="topbar-search-form">
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search businesses..."
                  autoFocus
                  aria-label="Search businesses"
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                >
                  <X size={16} />
                </button>
              </form>
            ) : (
              <button
                className="icon-button"
                aria-label="Search"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={19} />
              </button>
            )}

            <div className="notif-wrapper">
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((o) => !o)}
              >
                <Bell size={19} />
                {(notifData?.unread_count || 0) > 0 && <span />}
              </button>

              {notifOpen && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <strong>Notifications</strong>
                    {user && (notifData?.unread_count || 0) > 0 && (
                      <button className="text-button" onClick={markAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  {!user ? (
                    <div className="notif-empty">
                      <p>Sign in to receive invitations and collaboration alerts.</p>
                      <Link href="/login" className="text-button" onClick={() => setNotifOpen(false)}>
                        Sign in <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  ) : !notifData?.items.length ? (
                    <div className="notif-empty">No notifications yet.</div>
                  ) : (
                    <div className="notif-list">
                      {notifData.items.map((item) => (
                        <button
                          key={item.id}
                          className={`notif-item ${item.is_read ? "" : "notif-unread"}`}
                          onClick={() => handleNotificationClick(item)}
                        >
                          <strong>{item.title}</strong>
                          <span>{item.body}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {user ? (
              <Link href="/profile" className="topbar-avatar" title={user.full_name}>
                {user.avatar_initials}
              </Link>
            ) : (
              <Link href="/login" className="secondary-compact">
                Sign in
              </Link>
            )}
          </div>
        </header>

        <div className="dashboard-container">{children}</div>
      </section>
    </main>
  );
}
