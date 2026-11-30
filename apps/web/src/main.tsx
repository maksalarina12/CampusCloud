import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./lib/auth";
import { Shell } from "./components/shell";
import { Landing, Login, AuthCallback } from "./pages/public";
import { Dashboard } from "./pages/dashboard";
import { Rooms, RoomDetail } from "./pages/rooms";
import { Bookings } from "./pages/bookings";
import { Facilities, TicketDetail } from "./pages/facilities";
import { Loading } from "./components/ui";
const AttendancePage = lazy(() =>
  import("./pages/attendance").then((m) => ({ default: m.AttendancePage })),
);
const Monitoring = lazy(() =>
  import("./pages/monitoring").then((m) => ({ default: m.Monitoring })),
);
import {
  NotificationsPage,
  SettingsPage,
  SystemPage,
  AuditPage,
} from "./pages/system";
import { EventsPage, EventDetail } from "./pages/events";
import "./styles.css";
const query = new QueryClient();
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <main className="callback">
        <h1>Tampilan belum dapat dimuat</h1>
        <p>Muat ulang halaman untuk mencoba kembali.</p>
        <button className="button" onClick={() => window.location.reload()}>
          Muat ulang
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={query}>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/app" element={<Shell />}>
                  <Route index element={<Dashboard />} />
                  <Route path="rooms" element={<Rooms />} />
                  <Route path="rooms/:id" element={<RoomDetail />} />
                  <Route path="bookings" element={<Bookings />} />
                  <Route path="attendance" element={<AttendancePage />} />
                  <Route path="facilities" element={<Facilities />} />
                  <Route path="facilities/:id" element={<TicketDetail />} />
                  <Route path="iot" element={<Monitoring />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="system" element={<SystemPage />} />
                  <Route path="audit" element={<AuditPage />} />
                  <Route path="events" element={<EventsPage />} />
                  <Route path="events/:id" element={<EventDetail />} />
                </Route>
                <Route
                  path="*"
                  element={
                    <main className="callback">
                      <h1>Halaman tidak ditemukan</h1>
                      <Link to="/app">Kembali ke dashboard</Link>
                    </main>
                  }
                />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
