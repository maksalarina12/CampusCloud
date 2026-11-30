import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, Link, useLocation, Navigate } from "react-router-dom";
import {
  GraduationCap,
  LayoutDashboard,
  CalendarDays,
  ClipboardCheck,
  Wrench,
  Radio,
  Bell,
  Settings,
  ShieldCheck,
  ScrollText,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { labels } from "@campuscloud/shared";
import { useAuth } from "../lib/auth";
import { LOCAL, SHARED_DEMO, useData } from "../lib/api";
import { Loading } from "./ui";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand">
      <span className="brand-icon">
        <GraduationCap size={25} />
      </span>
      {!compact && (
        <span>
          Campus<span className="brand-light">Cloud</span>
          <small>CONNECTED CAMPUS</small>
        </span>
      )}
    </Link>
  );
}
const links = [
  {
    group: "RINGKASAN",
    items: [
      { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
    ],
  },
  {
    group: "AKADEMIK",
    items: [
      { to: "/app/attendance", label: "Kehadiran", icon: ClipboardCheck },
    ],
  },
  {
    group: "LAYANAN KAMPUS",
    items: [
      { to: "/app/rooms", label: "Jelajahi Ruangan", icon: CalendarDays },
      { to: "/app/bookings", label: "Reservasi", icon: ClipboardCheck },
      { to: "/app/facilities", label: "Fasilitas", icon: Wrench },
      { to: "/app/events", label: "Kegiatan Kampus", icon: CalendarDays },
    ],
  },
  {
    group: "SMART CAMPUS",
    items: [{ to: "/app/iot", label: "IoT Monitoring", icon: Radio }],
  },
  {
    group: "SISTEM",
    items: [
      { to: "/app/notifications", label: "Notifikasi", icon: Bell },
      { to: "/app/settings", label: "Profil & Bantuan", icon: Settings },
    ],
  },
];
export function Shell() {
  const { user, loading, logout } = useAuth(),
    [open, setOpen] = useState(false),
    location = useLocation();
  const { data: notifications } = useData<{ readAt?: string }[]>(
    user ? "/notifications" : undefined,
    true,
  );
  const closeNavigation = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    closeNavigation.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open]);
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const current =
    [
      ...links.flatMap((g) => g.items),
      { to: "/app/system", label: "System & AWS" },
      { to: "/app/audit", label: "Audit Aktivitas" },
    ]
      .filter((l) =>
        l.to === "/app"
          ? location.pathname === l.to
          : location.pathname.startsWith(l.to),
      )
      .at(-1)?.label ?? "Detail layanan";
  const unread = notifications?.filter((n) => !n.readAt).length ?? 0;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Lewati navigasi
      </a>
      {open && (
        <button
          className="nav-backdrop"
          aria-label="Tutup navigasi"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${open ? "is-open" : ""}`}
        aria-label="Navigasi utama"
        onKeyDown={(event) => {
          if (!open) return;
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
          }
          if (event.key !== "Tab") return;
          const elements = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
              "a[href], button:not([disabled])",
            ),
          ].filter((element) => element.offsetParent !== null);
          const first = elements[0],
            last = elements.at(-1);
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          }
          if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-button mobile-only"
            ref={closeNavigation}
            aria-label="Tutup navigasi"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <div className="campus-switch">
          <span className="campus-monogram">TK</span>
          <div>
            <strong>Teknik Komputer</strong>
            <small>Universitas Syiah Kuala</small>
          </div>
        </div>
        <nav>
          {links.map((g) => (
            <div className="nav-group" key={g.group}>
              <p>{g.group}</p>
              {g.items.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={"end" in l && l.end}
                  onClick={() => setOpen(false)}
                >
                  <l.icon size={18} />
                  <span>{l.label}</span>
                  {l.to.endsWith("notifications") && unread > 0 && (
                    <span className="nav-count">{unread}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
          {user.role === "Admin" && (
            <div className="nav-group">
              <p>ADMINISTRASI</p>
              <NavLink to="/app/system" onClick={() => setOpen(false)}>
                <ShieldCheck size={18} />
                System & AWS
              </NavLink>
              <NavLink to="/app/audit" onClick={() => setOpen(false)}>
                <ScrollText size={18} />
                Audit Aktivitas
              </NavLink>
            </div>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="demo-label">
            <span className="signal-dot" />
            {SHARED_DEMO ? "DEMO BERSAMA" : LOCAL ? "LOCAL DEMO" : "AWS MODE"}
          </div>
          <p>
            {SHARED_DEMO
              ? "Data bersama · Semua peran terbuka · AWS belum terhubung"
              : LOCAL
                ? "Data sintetis · layanan AWS disimulasikan"
                : "Status integrasi tersedia pada panel admin"}
          </p>
          <Link to="/app/settings" onClick={() => setOpen(false)}>
            Panduan penggunaan <ArrowUpRight size={14} />
          </Link>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="row">
            <button
              className="icon-button mobile-only"
              aria-label="Buka navigasi"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb">
              <span>Workspace</span>
              <ChevronRight size={14} />
              <strong>{current}</strong>
            </span>
          </div>
          <div className="header-actions">
            <span className="header-campus">Darussalam, Banda Aceh</span>
            <Link
              className="icon-button notification-button"
              to="/app/notifications"
              aria-label={`Notifikasi, ${unread} belum dibaca`}
            >
              <Bell size={20} />
              {unread > 0 && <i />}
            </Link>
            <Link to="/app/settings" className="profile-link">
              <span className="avatar">
                {user.displayName
                  .replace("Dr. ", "")
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </span>
              <span className="profile-name">
                <strong>{user.displayName}</strong>
                <small>{labels[user.role]}</small>
              </span>
            </Link>
            <button
              className="icon-button"
              title="Keluar"
              aria-label="Keluar"
              onClick={logout}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>
        {LOCAL && (
          <div className="mode-strip">
            {SHARED_DEMO ? (
              "Demo publik · Data bersama tersimpan di server · Semua pengunjung bisa menjadi Admin · Gunakan data sintetis"
            ) : (
              <>
                Prototipe akademik <span>·</span> Mode lokal dengan data
                sintetis <span>·</span> Tidak terhubung ke sistem resmi
                universitas
              </>
            )}
          </div>
        )}
        <main id="main" className="main-content" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>
            CampusCloud <span className="muted">/</span> One Campus. One
            Connected Platform.
          </span>
          <span>Waktu Indonesia Barat · UTC+7</span>
        </footer>
      </div>
    </div>
  );
}
