import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Wrench,
  Radio,
  Plus,
  ChevronRight,
  ClipboardCheck,
} from "lucide-react";
import { wibDate, wibTime, type Room } from "@campuscloud/shared";
import { useAuth } from "../lib/auth";
import { useData } from "../lib/api";
import type { DashboardData } from "../lib/types";
import { PageTitle, Panel, Status, QueryState, Empty } from "../components/ui";
export function Dashboard() {
  const { user } = useAuth(),
    data = useData<DashboardData>("/dashboard", true),
    rooms = useData<Room[]>("/rooms");
  const admin = user?.role === "Admin",
    lecturer = user?.role === "Lecturer";
  const name = user?.displayName.replace("Dr. ", "").split(" ")[0];
  return (
    <>
      <PageTitle
        eyebrow={wibDate(new Date(), { weekday: "long" }) + " / WIB"}
        title={`Selamat datang, ${name}.`}
        description={
          admin
            ? "Pantau operasional kampus dan tindak lanjuti yang membutuhkan perhatian."
            : "Rencanakan aktivitas, temukan ruang, dan tetap terhubung dengan kampus."
        }
        action={
          <Link className="button" to="/app/rooms">
            <Plus size={18} />
            Reservasi ruangan
          </Link>
        }
      />
      <QueryState
        loading={data.isLoading}
        error={data.error}
        retry={() => data.refetch()}
      >
        {data.data && (
          <>
            <div className="stats-grid">
              {[
                {
                  label: "Ruangan aktif",
                  value: data.data.rooms,
                  icon: CalendarDays,
                  detail: "Dalam direktori kampus",
                  to: "/app/rooms",
                },
                {
                  label: admin ? "Perlu persetujuan" : "Reservasi saya",
                  value: admin ? data.data.pending : data.data.bookings,
                  icon: Clock3,
                  detail: admin
                    ? "Permintaan menunggu keputusan"
                    : "Semua status permintaan",
                  to: "/app/bookings",
                },
                {
                  label: admin ? "Laporan terbuka" : "Laporan saya terbuka",
                  value: data.data.tickets,
                  icon: Wrench,
                  detail: "Belum selesai atau ditutup",
                  to: "/app/facilities",
                },
                {
                  label: "Perangkat terpantau",
                  value: data.data.devices.length,
                  icon: Radio,
                  detail: `${data.data.devices.filter((d) => d.freshness === "FRESH").length} dengan data terkini`,
                  to: "/app/iot",
                },
              ].map((s) => (
                <Link className="stat" key={s.label} to={s.to}>
                  <div className="row between">
                    <span>{s.label}</span>
                    <s.icon size={19} />
                  </div>
                  <strong>{s.value.toString().padStart(2, "0")}</strong>
                  <p>
                    {s.detail}
                    <ChevronRight size={14} />
                  </p>
                </Link>
              ))}
            </div>
            <div className="dashboard-grid">
              <div>
                <Panel
                  title={admin ? "Antrean persetujuan" : "Agenda reservasi"}
                  subtitle={
                    admin
                      ? "Reservasi belum mengunci jadwal sebelum disetujui."
                      : "Reservasi yang telah disetujui dan belum berakhir."
                  }
                  action={
                    <Link className="text-link" to="/app/bookings">
                      Lihat semua <ArrowRight size={15} />
                    </Link>
                  }
                >
                  <div className="agenda-list">
                    {(admin
                      ? data.data.pendingBookings
                      : data.data.upcoming
                    ).map((b) => (
                      <Link
                        key={b.id}
                        className="agenda-item"
                        to="/app/bookings"
                      >
                        <div className="date-tile">
                          <strong>
                            {new Date(b.startAt).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              timeZone: "Asia/Jakarta",
                            })}
                          </strong>
                          <span>
                            {new Date(b.startAt).toLocaleDateString("id-ID", {
                              month: "short",
                              timeZone: "Asia/Jakarta",
                            })}
                          </span>
                        </div>
                        <div className="agenda-content">
                          <span className="eyebrow">
                            {wibTime(b.startAt)}–{wibTime(b.endAt)} WIB
                          </span>
                          <h3>
                            {rooms.data?.find((r) => r.id === b.roomId)
                              ?.label ?? b.roomId}
                          </h3>
                          <p>{b.purpose}</p>
                        </div>
                        <Status value={b.status} />
                        <ChevronRight size={17} />
                      </Link>
                    ))}
                    {(admin ? data.data.pendingBookings : data.data.upcoming)
                      .length === 0 && (
                      <Empty title="Belum ada agenda">
                        Reservasi yang disetujui akan tampil di sini.
                      </Empty>
                    )}
                  </div>
                </Panel>
                <Panel
                  title="Kondisi ruangan"
                  subtitle="Kondisi sensor terpisah dari ketersediaan jadwal."
                  action={
                    <Link to="/app/iot" className="text-link">
                      Monitor <ArrowRight size={15} />
                    </Link>
                  }
                >
                  <div className="monitor-summary">
                    {data.data.devices.map((dev) => (
                      <Link
                        key={dev.id}
                        to={`/app/rooms/${dev.roomId}`}
                        className="monitor-row"
                      >
                        <span className="sensor-symbol">
                          <Radio size={20} />
                        </span>
                        <div>
                          <strong>
                            {rooms.data?.find((r) => r.id === dev.roomId)
                              ?.label ?? dev.label}
                          </strong>
                          <small>
                            {dev.latest
                              ? `Sampel ${wibTime(dev.latest.sample.recordedAt)} WIB`
                              : "Belum ada sampel"}
                          </small>
                        </div>
                        <span className="sensor-reading">
                          {dev.latest
                            ? `${dev.latest.sample.temperatureC.toFixed(1)}°`
                            : "—"}
                        </span>
                        <Status value={dev.freshness} />
                      </Link>
                    ))}
                  </div>
                </Panel>
              </div>
              <div className="dashboard-aside">
                <section className="campus-note">
                  <span className="eyebrow">WORKSPACE ANDA</span>
                  <h2>
                    {lecturer
                      ? "Kelas dimulai dari kehadiran yang tercatat."
                      : admin
                        ? "Operasional yang jelas, keputusan lebih terarah."
                        : "Ide besar membutuhkan ruang yang tepat."}
                  </h2>
                  <p>
                    {lecturer
                      ? "Buka sesi untuk mata kuliah Anda. QR diperbarui setiap 60 detik."
                      : admin
                        ? "Tinjau reservasi, tangani laporan, dan pastikan kesegaran data perangkat."
                        : "Temukan laboratorium, ruang kelas, atau tempat diskusi untuk aktivitas berikutnya."}
                  </p>
                  <Link
                    className="note-link"
                    to={
                      lecturer
                        ? "/app/attendance"
                        : admin
                          ? "/app/system"
                          : "/app/rooms"
                    }
                  >
                    {lecturer
                      ? "Buka sesi kehadiran"
                      : admin
                        ? "Periksa status sistem"
                        : "Jelajahi ruangan"}
                    <ArrowUp />
                  </Link>
                  <div className="note-grid" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </section>
                <Panel
                  title="Pembaruan terbaru"
                  action={
                    <span className="mini-count">{data.data.unread}</span>
                  }
                >
                  <div className="updates-list">
                    {data.data.recentNotifications.map((n) => (
                      <Link to={n.target} key={n.id}>
                        <span className="update-dot" />
                        <div>
                          <strong>{n.title}</strong>
                          <p>{n.summary}</p>
                          <small>
                            {wibDate(n.createdAt)} · {wibTime(n.createdAt)}
                          </small>
                        </div>
                      </Link>
                    ))}
                    {!data.data.recentNotifications.length && (
                      <Empty title="Semua sudah terpantau">
                        Pembaruan layanan akan muncul di sini.
                      </Empty>
                    )}
                  </div>
                  <Link to="/app/notifications" className="panel-bottom-link">
                    Semua notifikasi <ArrowRight size={15} />
                  </Link>
                </Panel>
                <Link to="/app/attendance" className="quick-link">
                  <ClipboardCheck size={22} />
                  <span>
                    <strong>
                      {lecturer || admin
                        ? "Kelola kehadiran"
                        : "Check-in perkuliahan"}
                    </strong>
                    <small>Sesi, QR, dan riwayat kehadiran</small>
                  </span>
                  <ChevronRight size={18} />
                </Link>
              </div>
            </div>
            <p className="data-footnote">
              {data.data.scope}
              {data.data.truncated
                ? " · Ringkasan dipotong; gunakan halaman modul untuk detail."
                : ""}
            </p>
          </>
        )}
      </QueryState>
    </>
  );
}
function ArrowUp() {
  return <ArrowRight size={18} />;
}
