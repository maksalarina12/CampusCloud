import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CheckCheck,
  ShieldCheck,
  Server,
  Cloud,
  Settings,
  Info,
} from "lucide-react";
import {
  wibDate,
  wibTime,
  labels,
  type Notification,
  type Audit,
  type Outbox,
} from "@campuscloud/shared";
import { useAuth } from "../lib/auth";
import { api, LOCAL, SHARED_DEMO, useAction, useData } from "../lib/api";
import {
  PageTitle,
  Panel,
  QueryState,
  Empty,
  Notice,
  Status,
} from "../components/ui";
export function NotificationsPage() {
  const data = useData<Notification[]>("/notifications", true),
    read = useAction((id: string) =>
      api(`/notifications/${id}/read`, { method: "PATCH" }),
    );
  return (
    <>
      <PageTitle
        eyebrow="SISTEM / NOTIFIKASI"
        title="Tetap terhubung."
        description="Pembaruan layanan yang ditujukan untuk akun Anda."
      />
      <Notice error={read.error} />
      <Panel>
        <QueryState
          loading={data.isLoading}
          error={data.error}
          retry={() => data.refetch()}
        >
          {data.data?.length ? (
            data.data.map((n) => (
              <article
                className={`notification-row ${!n.readAt ? "unread" : ""}`}
                key={n.id}
              >
                <span className="notification-symbol">
                  <Bell size={20} />
                </span>
                <div>
                  <div className="row">
                    <h2>{n.title}</h2>
                    {!n.readAt && <span className="new-label">Baru</span>}
                  </div>
                  <p>{n.summary}</p>
                  <small>
                    {wibDate(n.createdAt)} · {wibTime(n.createdAt)} WIB
                  </small>
                  <Link className="text-link" to={n.target}>
                    Buka detail <ArrowRight size={14} />
                  </Link>
                </div>
                {!n.readAt && (
                  <button
                    className="button secondary small"
                    disabled={read.isPending}
                    onClick={() => read.mutate(n.id)}
                  >
                    <CheckCheck size={16} />
                    Tandai dibaca
                  </button>
                )}
              </article>
            ))
          ) : (
            <Empty title="Belum ada notifikasi">
              Pembaruan reservasi dan layanan akan tampil di sini.
            </Empty>
          )}
        </QueryState>
      </Panel>
    </>
  );
}
export function SettingsPage() {
  const { user } = useAuth();
  return (
    <>
      <PageTitle
        eyebrow="SISTEM / PROFIL"
        title="Workspace Anda."
        description="Identitas dan panduan penggunaan CampusCloud."
      />
      <div className="detail-grid">
        <Panel title="Profil akun">
          <dl className="definition-list">
            <div>
              <dt>Nama</dt>
              <dd>{user?.displayName}</dd>
            </div>
            <div>
              <dt>Peran</dt>
              <dd>{user ? labels[user.role] : "—"}</dd>
            </div>
            <div>
              <dt>Kampus</dt>
              <dd>Universitas Syiah Kuala · konteks contoh</dd>
            </div>
            <div>
              <dt>Email tersamar</dt>
              <dd>{user?.email}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>
                {SHARED_DEMO
                  ? "Demo bersama · Vercel + PostgreSQL"
                  : LOCAL
                    ? "Lokal · akun sintetis"
                    : "AWS · Cognito"}
              </dd>
            </div>
            <div>
              <dt>Zona waktu</dt>
              <dd>Asia/Jakarta (WIB / UTC+7)</dd>
            </div>
          </dl>
        </Panel>
        <Panel title="Panduan singkat">
          <div className="padded prose">
            <h3>Reservasi ruangan</h3>
            <p>
              Pilih ruangan, tanggal, interval 30 menit, dan keperluan.
              Permintaan menunggu sampai admin memutuskan. Pembatalan hanya
              sebelum mulai.
            </p>
            <h3>Kehadiran</h3>
            <p>
              Dosen membuka sesi mata kuliah. Mahasiswa terdaftar menggunakan QR
              atau token yang masih aktif.
            </p>
            <h3>Laporan fasilitas</h3>
            <p>
              Simpan laporan lalu unggah foto JPG/PNG maksimal{" "}
              {SHARED_DEMO ? 2 : 5} MiB. Pelapor dan admin dapat mengakses
              lampiran.
            </p>
            <h3>Privasi</h3>
            <p>
              {SHARED_DEMO
                ? "Semua pengunjung dapat memilih peran Admin. Data bersama terlihat antarperangkat dan tetap tersimpan setelah keluar; jangan masukkan data pribadi. Token login kedaluwarsa otomatis."
                : "Gunakan data sintetis untuk demo. Token hanya bertahan pada tab/sesi browser dan akan kedaluwarsa. Keluar menghapus sesi lokal."}
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
interface SystemData {
  mode: string;
  observedAt: string;
  services: {
    name: string;
    description: string;
    status: string;
    verifiedAt: string | null;
    message: string;
  }[];
  outbox: Outbox[];
}
export function SystemPage() {
  const { user } = useAuth(),
    data = useData<SystemData>(
      user?.role === "Admin" ? "/admin/system" : undefined,
      true,
    ),
    process = useAction(
      LOCAL
        ? () => api("/local/outbox/process", { method: "POST" })
        : () => Promise.reject(new Error("Aksi tidak tersedia pada mode ini.")),
    );
  if (user?.role !== "Admin") return <PermissionDenied />;
  return (
    <>
      <PageTitle
        eyebrow="ADMINISTRASI / SYSTEM & AWS"
        title="Status yang bisa dipertanggungjawabkan."
        description="Konfigurasi dan simulasi tidak sama dengan bukti integrasi cloud."
      />
      <div className="notice warning">
        <ShieldCheck size={18} />
        <span>
          {SHARED_DEMO
            ? "Preview bersama berjalan di Vercel dengan database Neon PostgreSQL. Seluruh layanan AWS berikut belum terhubung atau terverifikasi. Notifikasi email dan data sensor tetap simulasi."
            : LOCAL
              ? "Tidak ada layanan AWS yang diverifikasi pada mode lokal. Semua kartu berikut menjelaskan tanggung jawab target, dengan pengganti lokal."
              : "Mode AWS aktif. Status tetap belum diverifikasi sampai bukti uji layanan direkam."}
        </span>
      </div>
      <QueryState
        loading={data.isLoading}
        error={data.error}
        retry={() => data.refetch()}
      >
        <div className="services-grid">
          {data.data?.services.map((s, i) => (
            <Panel key={s.name}>
              <div className="service-card">
                <div className="row between">
                  <span className="service-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Status value={s.status} />
                </div>
                <h2>{s.name}</h2>
                <p>{s.description}</p>
                <small>{s.message}</small>
                <span className="verification">
                  Bukti uji:{" "}
                  {s.verifiedAt ? wibDate(s.verifiedAt) : "Belum tersedia"}
                </span>
              </div>
            </Panel>
          ))}
        </div>
        <Panel
          title="Arsitektur layanan"
          subtitle="Diagram target; bukan bukti deployment."
        >
          <div className="system-architecture">
            <span>
              <Cloud />
              Browser / Cognito PKCE
            </span>
            <ArrowRight />
            <span>
              <Server />
              EC2 / Nginx SPA
            </span>
            <ArrowRight />
            <span>
              <ShieldCheck />
              API Gateway JWT
            </span>
            <ArrowRight />
            <span>
              <Settings />
              Lambda
            </span>
            <div>
              DynamoDB · Private S3 · SNS · IoT Core → Ingestion Lambda ·
              CloudWatch
            </div>
          </div>
        </Panel>
        <Panel
          title="Notification outbox"
          subtitle="Status publish tidak membuktikan email diterima."
          action={
            LOCAL && (
              <button
                className="button secondary small"
                disabled={process.isPending}
                onClick={() => process.mutate()}
              >
                Proses simulasi outbox
              </button>
            )
          }
        >
          <Notice error={process.error} />
          {data.data?.outbox.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Peristiwa</th>
                    <th>Status</th>
                    <th>Percobaan</th>
                    <th>Pengiriman</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.outbox.map((o) => (
                    <tr key={o.id}>
                      <td>{o.summary}</td>
                      <td>
                        <Status value={o.status} />
                      </td>
                      <td>{o.attempts}</td>
                      <td>
                        {o.publishedAt
                          ? `${wibTime(o.publishedAt)} WIB`
                          : (o.lastError ?? "Menunggu worker")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Belum ada pesan outbox" />
          )}
        </Panel>
      </QueryState>
    </>
  );
}
export function AuditPage() {
  const { user } = useAuth(),
    data = useData<Audit[]>(
      user?.role === "Admin" ? "/admin/audit" : undefined,
    );
  if (user?.role !== "Admin") return <PermissionDenied />;
  return (
    <>
      <PageTitle
        eyebrow="ADMINISTRASI / AUDIT"
        title="Jejak aktivitas."
        description="Tindakan, pelaku, target, dan waktu. Isi sensitif dan token tidak dicatat."
      />
      <Panel>
        <QueryState
          loading={data.isLoading}
          error={data.error}
          retry={() => data.refetch()}
        >
          {data.data?.length ? (
            <div
              className="table-scroll"
              role="region"
              aria-label="Audit aktivitas"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>Waktu / WIB</th>
                    <th>Tindakan</th>
                    <th>Pelaku</th>
                    <th>Target</th>
                    <th>Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <strong>{wibDate(a.createdAt)}</strong>
                        <small>{wibTime(a.createdAt)}</small>
                      </td>
                      <td>
                        <code>{a.action}</code>
                      </td>
                      <td>{a.actorId}</td>
                      <td>
                        <code>{a.targetId.slice(0, 24)}</code>
                      </td>
                      <td>{a.reason ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Belum ada aktivitas tercatat">
              Tindakan penting akan muncul setelah dilakukan.
            </Empty>
          )}
        </QueryState>
      </Panel>
      <div className="info-footnote">
        <Info size={18} />
        Maksimal 100 peristiwa terbaru. Audit bukan log token atau payload
        pribadi.
      </div>
    </>
  );
}
function PermissionDenied() {
  return (
    <>
      <PageTitle
        title="Akses terbatas"
        description="Halaman ini memerlukan peran administrator."
      />
      <Link className="button secondary" to="/app">
        Kembali ke dashboard
      </Link>
    </>
  );
}
