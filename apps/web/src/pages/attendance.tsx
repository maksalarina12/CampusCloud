import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Camera, Copy, RefreshCw, Plus, Download } from "lucide-react";
import {
  wibDate,
  wibTime,
  labels,
  type Course,
  type Session,
  type Attendance,
} from "@campuscloud/shared";
import { api, useAction, useData } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { TokenResult, RosterRow } from "../lib/types";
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
  saveCsv,
} from "../components/ui";
const Scanner = lazy(() =>
  import("../components/scanner").then((m) => ({ default: m.Scanner })),
);
export function AttendancePage() {
  const { user } = useAuth();
  return user?.role === "Student" ? (
    <StudentAttendance />
  ) : (
    <LecturerAttendance />
  );
}
function StudentAttendance() {
  const history = useData<Attendance[]>("/attendance/me"),
    [camera, setCamera] = useState(false),
    [token, setToken] = useState(""),
    [success, setSuccess] = useState<string | null>(null);
  const check = useAction(
    (value: string) =>
      api<Attendance>("/attendance/check-in", {
        method: "POST",
        body: { token: value.trim() },
      }),
    () => {
      setSuccess("Kehadiran berhasil dicatat oleh server.");
      setToken("");
      setCamera(false);
    },
  );
  const onToken = useCallback((value: string) => {
    setCamera(false);
    setToken(value);
  }, []);
  return (
    <>
      <PageTitle
        eyebrow="AKADEMIK / KEHADIRAN"
        title="Hadir, tercatat."
        description="Gunakan QR atau token aktif dari dosen pengajar mata kuliah Anda."
      />
      <div className="detail-grid">
        <Panel
          title="Check-in perkuliahan"
          subtitle="Token berlaku singkat dan diverifikasi oleh server."
        >
          <div className="padded">
            {camera ? (
              <Suspense fallback={<p>Menyiapkan kamera…</p>}>
                <Scanner onToken={onToken} onClose={() => setCamera(false)} />
              </Suspense>
            ) : (
              <button className="scan-trigger" onClick={() => setCamera(true)}>
                <Camera size={32} />
                <strong>Pindai QR dengan kamera</strong>
                <span>Izinkan akses kamera saat diminta</span>
              </button>
            )}
            <div className="divider-label">atau masukkan token</div>
            <Form
              onSubmit={() => {
                setSuccess(null);
                check.mutate(token);
              }}
            >
              <Field
                label="Token sesi aktif"
                hint="Tempel token lengkap dari QR dosen. Jangan membagikannya."
              >
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Tempel token sesi di sini…"
                />
              </Field>
              <Notice error={check.error} success={success} />
              <Submit pending={check.isPending}>Konfirmasi kehadiran</Submit>
            </Form>
          </div>
        </Panel>
        <Panel title="Catatan kehadiran">
          <div className="padded prose">
            <p>
              Anda harus terdaftar pada mata kuliah dan sesi harus masih
              terbuka.
            </p>
            <p>
              Token yang kedaluwarsa, dipalsukan, atau berasal dari sesi yang
              ditutup akan ditolak.
            </p>
            <p>
              QR tidak membuktikan kehadiran fisik. Jika ada kekeliruan, hubungi
              pengajar; koreksi harus disertai alasan dan dicatat pada audit.
            </p>
          </div>
        </Panel>
      </div>
      <Panel title="Riwayat saya" subtitle="Hanya catatan kehadiran Anda.">
        <QueryState loading={history.isLoading} error={history.error}>
          {history.data?.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Waktu check-in / WIB</th>
                    <th>Sesi</th>
                    <th>Metode</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{wibDate(r.checkedAt)}</strong>
                        <small>{wibTime(r.checkedAt)} WIB</small>
                      </td>
                      <td>
                        <code>{r.sessionId.slice(0, 8)}</code>
                      </td>
                      <td>
                        {r.method === "QR" ? "QR / token" : "Koreksi pengajar"}
                        {r.reason && <small>{r.reason}</small>}
                      </td>
                      <td>
                        <Status value={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Belum ada riwayat kehadiran">
              Check-in pertama Anda akan tampil di sini.
            </Empty>
          )}
        </QueryState>
      </Panel>
    </>
  );
}
function LecturerAttendance() {
  const courses = useData<Course[]>("/courses"),
    sessions = useData<Omit<Session, "nonce">[]>("/attendance/sessions"),
    [active, setActive] = useState<TokenResult | null>(null),
    [selectedId, setSelectedId] = useState(""),
    [qr, setQr] = useState(""),
    [now, setNow] = useState(() => Date.now()),
    [closeSession, setCloseSession] = useState<string | null>(null),
    [correction, setCorrection] = useState<RosterRow | null>(null),
    [correctionStatuses, setCorrectionStatuses] = useState<
      Record<string, string>
    >({}),
    [copied, setCopied] = useState(false);
  const roster = useData<RosterRow[]>(
    selectedId ? `/attendance/sessions/${selectedId}/roster` : undefined,
    true,
  );
  const create = useAction(
    (courseId: string) =>
      api<TokenResult>("/attendance/sessions", {
        method: "POST",
        body: { courseId, durationMinutes: 15 },
      }),
    (value) => {
      setActive(value);
      setSelectedId(value.session.id);
    },
  );
  const rotate = useAction(
    (sessionId: string) =>
      api<TokenResult>(`/attendance/sessions/${sessionId}/token`, {
        method: "POST",
      }),
    (value) => {
      setActive(value);
      setSelectedId(value.session.id);
    },
  );
  const close = useAction(
    (sessionId: string) =>
      api(`/attendance/sessions/${sessionId}/close`, { method: "POST" }),
    () => {
      if (closeSession === active?.session.id) setActive(null);
      setCloseSession(null);
    },
  );
  const correct = useAction(
    (reason: string) =>
      api(
        `/attendance/sessions/${selectedId}/records/${correction?.studentId}`,
        {
          method: "PATCH",
          body: {
            status: correction
              ? (correctionStatuses[correction.studentId] ?? "PRESENT")
              : "PRESENT",
            reason,
          },
        },
      ),
    () => setCorrection(null),
  );
  const rotateToken = rotate.mutate;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let valid = true;
    if (active)
      QRCode.toDataURL(active.token, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#102844", light: "#FFFFFF" },
      }).then((value) => {
        if (valid) setQr(value);
      });
    return () => {
      valid = false;
    };
  }, [active]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(
      () => {
        if (Date.parse(active.session.openUntil) > Date.now())
          rotateToken(active.session.id);
        else setActive(null);
      },
      Math.max(1000, Date.parse(active.expiresAt) - Date.now() - 5000),
    );
    return () => window.clearTimeout(timer);
  }, [active, rotateToken]);
  const countdown = active
    ? Math.max(0, Math.ceil((Date.parse(active.expiresAt) - now) / 1000))
    : 0;
  return (
    <>
      <PageTitle
        eyebrow="AKADEMIK / SESI ABSENSI"
        title="Mulai kelas. Catat kehadiran."
        description="Kelola sesi pada mata kuliah yang Anda ajar. QR dirotasi otomatis sebelum kedaluwarsa."
      />
      <div className="detail-grid">
        <Panel
          title="Buka sesi baru"
          subtitle="Jendela check-in demo: 15 menit."
        >
          <div className="padded">
            <QueryState loading={courses.isLoading} error={courses.error}>
              <Form
                onSubmit={(fd) => create.mutate(String(fd.get("courseId")))}
              >
                <Field label="Mata kuliah">
                  <select name="courseId" required>
                    <option value="">Pilih mata kuliah</option>
                    {courses.data?.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Notice error={create.error} />
                <Submit pending={create.isPending}>
                  <Plus size={17} />
                  Buka sesi & buat QR
                </Submit>
              </Form>
            </QueryState>
          </div>
          <div className="session-list">
            <QueryState loading={sessions.isLoading} error={sessions.error}>
              {sessions.data?.length ? (
                sessions.data.map((s) => (
                  <article key={s.id} className="session-row">
                    <button
                      className="session-select"
                      onClick={() => setSelectedId(s.id)}
                    >
                      <strong>
                        {courses.data?.find((c) => c.id === s.courseId)?.name ??
                          s.courseId}
                      </strong>
                      <small>
                        {wibDate(s.createdAt)} · {wibTime(s.createdAt)} WIB
                      </small>
                    </button>
                    <Status
                      value={
                        s.status === "OPEN" && Date.parse(s.openUntil) < now
                          ? "CLOSED"
                          : s.status
                      }
                    />
                    {s.status === "OPEN" && Date.parse(s.openUntil) > now && (
                      <div className="row">
                        <button
                          className="button secondary small"
                          onClick={() => rotate.mutate(s.id)}
                        >
                          Tampilkan QR
                        </button>
                        <button
                          className="text-button danger"
                          onClick={() => {
                            close.reset();
                            setCloseSession(s.id);
                          }}
                        >
                          Tutup
                        </button>
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <Empty title="Belum ada sesi" />
              )}
            </QueryState>
          </div>
        </Panel>
        <Panel
          title="QR sesi aktif"
          subtitle="Token berumur pendek, tanpa data mahasiswa."
        >
          {active ? (
            <div className="qr-panel">
              {qr && (
                <img
                  src={qr}
                  width={280}
                  height={280}
                  alt="QR untuk check-in sesi aktif"
                />
              )}
              <div className="row">
                <span className="status status-fresh">
                  Token berakhir {countdown} detik
                </span>
                <button
                  className="icon-button"
                  aria-label="Perbarui QR"
                  disabled={rotate.isPending}
                  onClick={() => rotate.mutate(active.session.id)}
                >
                  <RefreshCw size={18} />
                </button>
              </div>
              <p className="caption muted">
                Sesi berakhir {wibTime(active.session.openUntil)} WIB
              </p>
              <button
                className="button secondary"
                onClick={() =>
                  navigator.clipboard
                    .writeText(active.token)
                    .then(() => setCopied(true))
                    .catch(() => setCopied(false))
                }
              >
                <Copy size={16} />
                {copied ? "Token disalin" : "Salin token untuk input manual"}
              </button>
              <details>
                <summary>Lihat token untuk disalin manual</summary>
                <textarea
                  className="token-area"
                  readOnly
                  aria-label="Token QR aktif"
                  value={active.token}
                />
              </details>
            </div>
          ) : (
            <Empty title="Tidak ada QR yang ditampilkan">
              Buka sesi baru atau pilih “Tampilkan QR”.
            </Empty>
          )}
          <Notice error={rotate.error} />
        </Panel>
      </div>
      {selectedId && (
        <Panel
          title="Daftar kehadiran"
          subtitle={`${roster.data?.filter((r) => r.record?.status === "PRESENT").length ?? 0} hadir / ${roster.data?.length ?? 0} mahasiswa dalam tampilan`}
          action={
            <button
              className="button secondary small"
              onClick={() =>
                saveCsv(
                  "kehadiran",
                  ["Nama sintetis", "Status", "Metode", "Waktu UTC"],
                  (roster.data ?? []).map((r) => [
                    r.displayName,
                    r.record?.status ?? "BELUM_CHECK_IN",
                    r.record?.method ?? "",
                    r.record?.checkedAt ?? "",
                  ]),
                )
              }
            >
              <Download size={15} />
              CSV
            </button>
          }
        >
          <QueryState loading={roster.isLoading} error={roster.error}>
            {roster.data?.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mahasiswa</th>
                      <th>Check-in / WIB</th>
                      <th>Status</th>
                      <th>Koreksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.data.map((r) => (
                      <tr key={r.studentId}>
                        <td>
                          <strong>{r.displayName}</strong>
                        </td>
                        <td>{r.record ? wibTime(r.record.checkedAt) : "—"}</td>
                        <td>
                          {r.record ? (
                            <Status value={r.record.status} />
                          ) : (
                            <span className="muted">Belum check-in</span>
                          )}
                        </td>
                        <td>
                          <select
                            aria-label={`Status koreksi ${r.displayName}`}
                            value={correctionStatuses[r.studentId] ?? "PRESENT"}
                            onChange={(e) =>
                              setCorrectionStatuses((previous) => ({
                                ...previous,
                                [r.studentId]: e.target.value,
                              }))
                            }
                          >
                            {["PRESENT", "ABSENT", "EXCUSED"].map((s) => (
                              <option key={s} value={s}>
                                {labels[s]}
                              </option>
                            ))}
                          </select>
                          <button
                            className="text-button"
                            onClick={() => {
                              correct.reset();
                              setCorrection(r);
                            }}
                          >
                            Koreksi dengan alasan
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="Belum ada mahasiswa pada roster" />
            )}
          </QueryState>
        </Panel>
      )}
      {closeSession && (
        <ActionDialog
          title="Tutup sesi absensi?"
          description="Token sesi akan langsung tidak berlaku. Koreksi manual tetap memerlukan alasan dan jejak audit."
          confirmLabel="Tutup sesi"
          pending={close.isPending}
          error={close.error}
          onClose={() => setCloseSession(null)}
          onConfirm={() => close.mutate(closeSession)}
        />
      )}
      {correction && (
        <ActionDialog
          title={`Koreksi ${correction.displayName}`}
          description={`Status akan diubah menjadi ${labels[correctionStatuses[correction.studentId] ?? "PRESENT"]}. Alasan akan disimpan pada audit.`}
          requireReason
          confirmLabel="Simpan koreksi"
          pending={correct.isPending}
          error={correct.error}
          onClose={() => setCorrection(null)}
          onConfirm={(reason) => correct.mutate(reason)}
        />
      )}
    </>
  );
}
