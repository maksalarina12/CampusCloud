import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Paperclip,
  ArrowRight,
  AlertTriangle,
  Download,
} from "lucide-react";
import {
  wibDate,
  wibTime,
  labels,
  type Room,
  type Ticket,
} from "@campuscloud/shared";
import {
  api,
  useAction,
  useData,
  uploadFile,
  downloadAttachment,
  SHARED_DEMO,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import type { TicketData } from "../lib/types";
import {
  PageTitle,
  Panel,
  QueryState,
  Empty,
  Form,
  Field,
  Submit,
  Notice,
  Status,
  ActionDialog,
} from "../components/ui";
export function Facilities() {
  const { user } = useAuth(),
    reports = useData<Ticket[]>(
      user?.role === "Admin" ? "/admin/tickets" : "/tickets/mine",
    ),
    rooms = useData<Room[]>("/rooms"),
    [show, setShow] = useState(false),
    [filter, setFilter] = useState(""),
    navigate = useNavigate();
  const create = useAction(
    (fd: FormData) =>
      api<Ticket>("/tickets", {
        method: "POST",
        body: {
          roomId: fd.get("roomId"),
          title: fd.get("title"),
          description: fd.get("description"),
          category: fd.get("category"),
          severity: fd.get("severity"),
        },
      }),
    (t) => navigate(`/app/facilities/${t.id}`),
  );
  const rows =
    reports.data?.filter((t) => !filter || t.status === filter) ?? [];
  return (
    <>
      <PageTitle
        eyebrow="CAMPUS SERVICES / FASILITAS"
        title={
          user?.role === "Admin"
            ? "Tindak lanjuti. Pulihkan fasilitas."
            : "Kampus yang terawat, bersama."
        }
        description="Laporkan kendala dan ikuti perkembangan penanganannya."
        action={
          <button className="button" onClick={() => setShow(!show)}>
            <Plus size={18} />
            {show ? "Tutup formulir" : "Buat laporan"}
          </button>
        }
      />
      <div className="notice warning">
        <AlertTriangle size={18} />
        <span>
          Untuk situasi darurat, hubungi petugas atau kanal darurat kampus yang
          berlaku. Aplikasi ini bukan layanan respons darurat.
        </span>
      </div>
      {show && (
        <Panel title="Laporan fasilitas baru">
          <Form className="padded" onSubmit={(fd) => create.mutate(fd)}>
            <div className="form-two">
              <Field label="Lokasi ruangan">
                <select name="roomId" required>
                  <option value="">Pilih ruangan</option>
                  {rooms.data?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Kategori">
                <select name="category">
                  <option value="NETWORK">Jaringan</option>
                  <option value="AC">Pendingin ruangan</option>
                  <option value="ELECTRICAL">Kelistrikan</option>
                  <option value="FURNITURE">Perabot</option>
                  <option value="OTHER">Lainnya</option>
                </select>
              </Field>
            </div>
            <div className="form-two">
              <Field label="Judul laporan">
                <input
                  name="title"
                  required
                  minLength={5}
                  maxLength={120}
                  placeholder="Contoh: proyektor tidak menyala"
                />
              </Field>
              <Field label="Tingkat prioritas">
                <select name="severity">
                  <option value="LOW">Rendah</option>
                  <option value="MEDIUM">Sedang</option>
                  <option value="HIGH">Tinggi</option>
                </select>
              </Field>
            </div>
            <Field
              label="Deskripsi masalah"
              hint="Jelaskan lokasi dan gejala. Foto opsional dapat ditambahkan setelah laporan tersimpan."
            >
              <textarea
                name="description"
                required
                minLength={10}
                maxLength={2000}
              />
            </Field>
            <Notice error={create.error} />
            <Submit pending={create.isPending}>
              Simpan laporan <ArrowRight size={16} />
            </Submit>
          </Form>
        </Panel>
      )}
      <div className="toolbar">
        <p className="muted">{rows.length} laporan dalam tampilan</p>
        <select
          aria-label="Filter status laporan"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Semua status</option>
          {["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((s) => (
            <option key={s} value={s}>
              {labels[s]}
            </option>
          ))}
        </select>
      </div>
      <Panel>
        <QueryState
          loading={reports.isLoading}
          error={reports.error}
          retry={() => reports.refetch()}
        >
          {rows.length ? (
            rows.map((t) => (
              <Link
                className="ticket-row"
                to={`/app/facilities/${t.id}`}
                key={t.id}
              >
                <span
                  className={`ticket-severity severity-${t.severity.toLowerCase()}`}
                >
                  !
                </span>
                <div>
                  <div className="row">
                    <span className="eyebrow">{t.category}</span>
                    <span className="caption muted">
                      {wibDate(t.createdAt)}
                    </span>
                  </div>
                  <h2>{t.title}</h2>
                  <p>
                    {rooms.data?.find((r) => r.id === t.roomId)?.label ??
                      t.roomId}
                    {user?.role === "Admin" ? ` · ${t.reporterName}` : ""}
                  </p>
                </div>
                <Status value={t.severity} />
                <Status value={t.status} />
                <ArrowRight size={18} />
              </Link>
            ))
          ) : (
            <Empty title="Tidak ada laporan pada filter ini">
              Laporan Anda akan muncul setelah disimpan.
            </Empty>
          )}
        </QueryState>
      </Panel>
    </>
  );
}
export function TicketDetail() {
  const { id } = useParams(),
    { user } = useAuth(),
    detail = useData<TicketData>(`/tickets/${id}`),
    [nextStatus, setNextStatus] = useState<string | null>(null),
    [file, setFile] = useState<File | null>(null),
    [feedback, setFeedback] = useState<string | null>(null);
  const upload = useAction(
    () => {
      if (!file)
        return Promise.reject(new Error("Pilih gambar terlebih dahulu."));
      return uploadFile(id!, file);
    },
    () => {
      setFile(null);
      setFeedback("Lampiran privat berhasil disimpan.");
    },
  );
  const status = useAction(
    (reason: string) =>
      api(`/tickets/${id}/status`, {
        method: "PATCH",
        body: {
          version: detail.data?.ticket.version,
          status: nextStatus,
          reason,
        },
      }),
    () => setNextStatus(null),
  );
  const download = useAction(({ aid, mime }: { aid: string; mime: string }) =>
    downloadAttachment(id!, aid, mime === "image/png" ? "png" : "jpg"),
  );
  const t = detail.data?.ticket,
    transitions: Record<Ticket["status"], string[]> = {
      OPEN: ["IN_PROGRESS"],
      IN_PROGRESS: ["RESOLVED"],
      RESOLVED: ["CLOSED", "OPEN"],
      CLOSED: ["OPEN"],
    };
  return (
    <>
      <Link className="text-link back-link" to="/app/facilities">
        <ArrowLeft size={16} />
        Daftar laporan
      </Link>
      <QueryState
        loading={detail.isLoading}
        error={detail.error}
        retry={() => detail.refetch()}
      >
        {t && (
          <>
            <PageTitle
              eyebrow={`LAPORAN / ${t.id.slice(0, 8).toUpperCase()}`}
              title={t.title}
              description={`${wibDate(t.createdAt)} · Pelapor ${t.reporterName}`}
              action={<Status value={t.status} />}
            />
            <div className="detail-grid">
              <div>
                <Panel title="Detail kendala">
                  <div className="padded">
                    <div className="row">
                      <Status value={t.severity} />
                      <span className="caption muted">{t.category}</span>
                    </div>
                    <p className="ticket-description">{t.description}</p>
                    <Link className="text-link" to={`/app/rooms/${t.roomId}`}>
                      Lihat ruangan <ArrowRight size={15} />
                    </Link>
                  </div>
                </Panel>
                <Panel
                  title="Lampiran privat"
                  subtitle={`JPG/PNG, maksimal ${SHARED_DEMO ? 2 : 5} MiB per gambar. ${SHARED_DEMO ? "Demo publik: semua pengunjung dapat memilih Admin. Gunakan foto sintetis." : "Hanya pelapor dan admin."}`}
                >
                  <div className="padded">
                    <div className="attachment-list">
                      {detail.data?.attachments.map((a) => (
                        <button
                          key={a.id}
                          className="attachment-item"
                          onClick={() =>
                            download.mutate({ aid: a.id, mime: a.mime })
                          }
                        >
                          <Paperclip size={20} />
                          <span>
                            Gambar {a.id.slice(0, 8)}
                            <small>
                              {(a.size / 1024).toFixed(1)} KiB · {a.mime}
                            </small>
                          </span>
                          <Download size={18} />
                        </button>
                      ))}
                    </div>
                    <Form
                      onSubmit={() => {
                        setFeedback(null);
                        upload.mutate();
                      }}
                    >
                      <Field
                        label="Tambahkan foto"
                        hint="Maksimal 5 lampiran. Isi file akan diverifikasi oleh server."
                      >
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                          required
                        />
                      </Field>
                      <Notice
                        error={upload.error ?? download.error}
                        success={feedback}
                      />
                      <Submit pending={upload.isPending}>
                        {upload.isPending
                          ? "Mengunggah & memverifikasi…"
                          : "Unggah foto"}
                      </Submit>
                    </Form>
                  </div>
                </Panel>
              </div>
              <div>
                <Panel title="Riwayat penanganan">
                  <ol className="timeline">
                    <li>
                      <span />
                      <div>
                        <strong>Laporan dibuat</strong>
                        <small>
                          {wibDate(t.createdAt)} · {wibTime(t.createdAt)} WIB
                        </small>
                      </div>
                    </li>
                    {detail.data?.history
                      .slice()
                      .reverse()
                      .map((h) => (
                        <li key={h.id}>
                          <span />
                          <div>
                            <strong>{labels[h.to] ?? h.to}</strong>
                            <p>{h.reason}</p>
                            <small>
                              {wibDate(h.createdAt)} · {wibTime(h.createdAt)}{" "}
                              WIB
                            </small>
                          </div>
                        </li>
                      ))}
                  </ol>
                </Panel>
                {user?.role === "Admin" && (
                  <Panel title="Tindakan pengelola">
                    <div className="padded form-stack">
                      {transitions[t.status].map((s) => (
                        <button
                          key={s}
                          className="button secondary"
                          onClick={() => {
                            status.reset();
                            setNextStatus(s);
                          }}
                        >
                          Ubah ke {labels[s]}
                        </button>
                      ))}
                    </div>
                  </Panel>
                )}
              </div>
            </div>
          </>
        )}
      </QueryState>
      {nextStatus && (
        <ActionDialog
          title={`Ubah status ke ${labels[nextStatus]}?`}
          description="Perubahan akan dicatat pada riwayat dan pelapor akan menerima notifikasi."
          requireReason
          confirmLabel="Simpan status"
          pending={status.isPending}
          error={status.error}
          onClose={() => setNextStatus(null)}
          onConfirm={(reason) => status.mutate(reason)}
        />
      )}
    </>
  );
}
