import { useState } from "react";
import { useNow } from "../lib/clock";
import { Link, useLocation } from "react-router-dom";
import { Plus, Download } from "lucide-react";
import { wibDate, wibTime, type Booking, type Room } from "@campuscloud/shared";
import { useAuth } from "../lib/auth";
import { api, useAction, useData } from "../lib/api";
import {
  PageTitle,
  Panel,
  QueryState,
  Status,
  Empty,
  Notice,
  ActionDialog,
  saveCsv,
} from "../components/ui";
export function Bookings() {
  const now = useNow();
  const { user } = useAuth(),
    admin = user?.role === "Admin",
    [own, setOwn] = useState(false),
    [status, setStatus] = useState(""),
    [selected, setSelected] = useState<{
      b: Booking;
      action: "approve" | "reject" | "cancel";
    } | null>(null),
    location = useLocation();
  const bookings = useData<Booking[]>(
      admin && !own ? "/admin/bookings" : "/bookings/mine",
    ),
    rooms = useData<Room[]>("/rooms");
  const [message, setMessage] = useState<string | null>(
    location.state?.message ?? null,
  );
  const action = useAction(
    ({ b, action, reason }: { b: Booking; action: string; reason: string }) =>
      api(`/bookings/${b.id}/${action}`, {
        method: "POST",
        body: { version: b.version, ...(reason ? { reason } : {}) },
      }),
    () => {
      setSelected(null);
      setMessage("Status reservasi berhasil diperbarui.");
    },
  );
  const rows =
    bookings.data?.filter((b) => !status || b.status === status) ?? [];
  return (
    <>
      <PageTitle
        eyebrow="CAMPUS SERVICES / RESERVASI"
        title={admin && !own ? "Kelola reservasi." : "Reservasi saya."}
        description="Satu jadwal yang jelas. Permintaan menunggu belum mengunci slot ruangan."
        action={
          <Link to="/app/rooms" className="button">
            <Plus size={18} />
            Reservasi baru
          </Link>
        }
      />
      <Notice success={message} />
      <div className="toolbar">
        <div className="tabs">
          {admin && (
            <>
              <button
                className={!own ? "active" : ""}
                onClick={() => setOwn(false)}
              >
                Semua permintaan
              </button>
              <button
                className={own ? "active" : ""}
                onClick={() => setOwn(true)}
              >
                Reservasi saya
              </button>
            </>
          )}
        </div>
        <div className="row">
          <select
            aria-label="Filter status reservasi"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Semua status</option>
            <option value="PENDING">Menunggu persetujuan</option>
            <option value="APPROVED">Disetujui</option>
            <option value="REJECTED">Ditolak</option>
            <option value="CANCELLED">Dibatalkan</option>
          </select>
          <button
            className="button secondary"
            disabled={!rows.length}
            onClick={() =>
              saveCsv(
                "reservasi-terfilter",
                ["Ruangan", "Mulai UTC", "Selesai UTC", "Keperluan", "Status"],
                rows.map((b) => [
                  rooms.data?.find((r) => r.id === b.roomId)?.label ?? b.roomId,
                  b.startAt,
                  b.endAt,
                  b.purpose,
                  b.status,
                ]),
              )
            }
          >
            <Download size={16} />
            <span className="hide-mobile">Ekspor CSV</span>
          </button>
        </div>
      </div>
      <Panel>
        <QueryState
          loading={bookings.isLoading}
          error={bookings.error}
          retry={() => bookings.refetch()}
        >
          {rows.length ? (
            <div
              className="table-scroll"
              role="region"
              aria-label="Daftar reservasi"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>Ruangan & keperluan</th>
                    <th>Jadwal / WIB</th>
                    {admin && !own && <th>Pemohon</th>}
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <Link
                          className="cell-title"
                          to={`/app/rooms/${b.roomId}`}
                        >
                          {rooms.data?.find((r) => r.id === b.roomId)?.label ??
                            b.roomId}
                        </Link>
                        <small>
                          {b.purpose} · {b.count} peserta
                        </small>
                        {b.reason && <small>Alasan: {b.reason}</small>}
                      </td>
                      <td>
                        <strong>{wibDate(b.startAt)}</strong>
                        <small>
                          {wibTime(b.startAt)}–{wibTime(b.endAt)}
                        </small>
                      </td>
                      {admin && !own && <td>{b.requesterName}</td>}
                      <td>
                        <Status value={b.status} />
                      </td>
                      <td>
                        <div className="actions compact">
                          {Date.parse(b.startAt) > now && (
                            <>
                              {admin && b.status === "PENDING" && (
                                <>
                                  <button
                                    className="button small"
                                    onClick={() => {
                                      action.reset();
                                      setSelected({ b, action: "approve" });
                                    }}
                                  >
                                    Setujui
                                  </button>
                                  <button
                                    className="button small secondary"
                                    onClick={() => {
                                      action.reset();
                                      setSelected({ b, action: "reject" });
                                    }}
                                  >
                                    Tolak
                                  </button>
                                </>
                              )}
                              {["PENDING", "APPROVED"].includes(b.status) &&
                                (admin || b.requesterId === user?.id) && (
                                  <button
                                    className="text-button danger"
                                    onClick={() => {
                                      action.reset();
                                      setSelected({ b, action: "cancel" });
                                    }}
                                  >
                                    Batalkan
                                  </button>
                                )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Belum ada reservasi pada filter ini">
              Pilih ruangan lalu ajukan jadwal kegiatan Anda.
            </Empty>
          )}
        </QueryState>
      </Panel>
      <p className="data-footnote">
        Maksimal 100 data terbaru. Akhir interval bersifat eksklusif; jadwal
        bersebelahan diperbolehkan.
      </p>
      {selected && (
        <ActionDialog
          title={
            selected.action === "approve"
              ? "Setujui reservasi?"
              : selected.action === "reject"
                ? "Tolak permintaan?"
                : "Batalkan reservasi?"
          }
          description={`${selected.b.purpose} · ${wibDate(selected.b.startAt)} ${wibTime(selected.b.startAt)} WIB. ${selected.action === "approve" ? "Server akan memeriksa bentrok dan mengunci seluruh slot secara atomik." : selected.action === "cancel" ? "Slot yang disetujui akan dilepas." : "Pemohon akan menerima notifikasi."}`}
          requireReason={selected.action === "reject"}
          confirmLabel={
            selected.action === "approve"
              ? "Ya, setujui"
              : selected.action === "reject"
                ? "Tolak permintaan"
                : "Ya, batalkan"
          }
          pending={action.isPending}
          error={action.error}
          onClose={() => setSelected(null)}
          onConfirm={(reason) => action.mutate({ ...selected, reason })}
        />
      )}
    </>
  );
}
