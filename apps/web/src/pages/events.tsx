import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useNow } from "../lib/clock";
import { CalendarDays, MapPin, Users, Plus } from "lucide-react";
import { wibDate, wibTime, type Registration } from "@campuscloud/shared";
import { api, useAction, useData } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { EventData } from "../lib/types";
import {
  PageTitle,
  Panel,
  QueryState,
  Empty,
  Status,
  Notice,
  Form,
  Field,
  Submit,
  ActionDialog,
  saveCsv,
} from "../components/ui";
export function EventsPage() {
  const now = useNow();
  const { user } = useAuth(),
    data = useData<EventData[]>("/events"),
    [show, setShow] = useState(false),
    [editing, setEditing] = useState<EventData | null>(null),
    [participantEvent, setParticipantEvent] = useState(""),
    [selected, setSelected] = useState<{
      e: EventData;
      cancel: boolean;
    } | null>(null);
  const action = useAction(
    ({ e, cancel }: { e: EventData; cancel: boolean }) =>
      api(`/events/${e.id}/${cancel ? "cancel" : "register"}`, {
        method: "POST",
      }),
    () => setSelected(null),
  );
  const participants = useData<(Registration & { displayName: string })[]>(
    participantEvent ? `/events/${participantEvent}/participants` : undefined,
  );
  const localDate = (value?: string) =>
    value
      ? new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 16)
      : "";
  const create = useAction(
    (fd: FormData) =>
      api(editing ? `/events/${editing.id}` : "/events", {
        method: editing ? "PATCH" : "POST",
        body: (() => {
          const event = {
            title: fd.get("title"),
            description: fd.get("description"),
            venue: fd.get("venue"),
            startAt: new Date(
              String(fd.get("startAt")) + ":00+07:00",
            ).toISOString(),
            endAt: new Date(
              String(fd.get("endAt")) + ":00+07:00",
            ).toISOString(),
            capacity: Number(fd.get("capacity")),
            category: fd.get("category"),
            state: fd.get("state"),
          };
          return editing ? { version: editing.version, event } : event;
        })(),
      }),
    () => {
      setShow(false);
      setEditing(null);
    },
  );
  return (
    <>
      <PageTitle
        eyebrow="CAMPUS SERVICES / KEGIATAN"
        title="Belajar melampaui ruang kelas."
        description="Temukan kegiatan kampus dan kelola pendaftaran dengan kuota yang terjaga."
        action={
          user?.role === "Admin" && (
            <button
              className="button"
              onClick={() => {
                setEditing(null);
                setShow(!show);
                create.reset();
              }}
            >
              <Plus size={18} />
              {show ? "Tutup formulir" : "Buat kegiatan"}
            </button>
          )
        }
      />
      {show && (
        <Panel
          key={editing?.id ?? "new"}
          title={editing ? "Edit kegiatan" : "Kegiatan baru"}
        >
          <Form className="padded" onSubmit={(fd) => create.mutate(fd)}>
            <div className="form-two">
              <Field label="Judul">
                <input
                  name="title"
                  defaultValue={editing?.title}
                  minLength={5}
                  maxLength={150}
                  required
                />
              </Field>
              <Field label="Kategori">
                <input
                  name="category"
                  defaultValue={editing?.category ?? "Seminar"}
                  minLength={2}
                  maxLength={40}
                  required
                />
              </Field>
              <Field label="Mulai (WIB)">
                <input
                  type="datetime-local"
                  name="startAt"
                  defaultValue={localDate(editing?.startAt)}
                  required
                />
              </Field>
              <Field label="Selesai (WIB)">
                <input
                  type="datetime-local"
                  name="endAt"
                  defaultValue={localDate(editing?.endAt)}
                  required
                />
              </Field>
              <Field label="Lokasi">
                <input
                  name="venue"
                  defaultValue={editing?.venue}
                  required
                  minLength={2}
                />
              </Field>
              <Field label="Kapasitas">
                <input
                  name="capacity"
                  defaultValue={editing?.capacity}
                  type="number"
                  min={1}
                  max={10000}
                  required
                />
              </Field>
            </div>
            <Field label="Status publikasi">
              <select name="state" defaultValue={editing?.state ?? "PUBLISHED"}>
                <option value="DRAFT">Draf</option>
                <option value="PUBLISHED">Dipublikasikan</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
            </Field>
            <Field label="Deskripsi">
              <textarea
                name="description"
                defaultValue={editing?.description}
                minLength={10}
                maxLength={2000}
                required
              />
            </Field>
            <Notice error={create.error} />
            <Submit pending={create.isPending}>
              {editing ? "Simpan perubahan" : "Simpan kegiatan"}
            </Submit>
          </Form>
        </Panel>
      )}
      <QueryState
        loading={data.isLoading}
        error={data.error}
        retry={() => data.refetch()}
      >
        <div className="events-list">
          {data.data?.map((e) => {
            const registered = e.registration?.status === "REGISTERED",
              past = Date.parse(e.startAt) <= now;
            return (
              <Panel key={e.id}>
                <article className="event-item">
                  <div className="event-date">
                    <CalendarDays size={24} />
                    <strong>
                      {new Date(e.startAt).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        timeZone: "Asia/Jakarta",
                      })}
                    </strong>
                    <span>
                      {new Date(e.startAt).toLocaleDateString("id-ID", {
                        month: "short",
                        timeZone: "Asia/Jakarta",
                      })}
                    </span>
                  </div>
                  <div>
                    <div className="row">
                      <span className="eyebrow">{e.category}</span>
                      <Status value={e.state} />
                    </div>
                    <h2>
                      <Link to={`/app/events/${e.id}`}>{e.title}</Link>
                    </h2>
                    <p>{e.description}</p>
                    <div className="event-meta">
                      <span>
                        <CalendarDays size={15} />
                        {wibDate(e.startAt)} · {wibTime(e.startAt)} WIB
                      </span>
                      <span>
                        <MapPin size={15} />
                        {e.venue}
                      </span>
                      <span>
                        <Users size={15} />
                        {e.count}/{e.capacity} peserta
                      </span>
                    </div>
                  </div>
                  <div className="event-cta">
                    {user?.role === "Admin" && (
                      <>
                        <button
                          className="text-button"
                          disabled={past || e.state === "CANCELLED"}
                          onClick={() => {
                            setEditing(e);
                            setShow(true);
                            create.reset();
                            window.scrollTo({ top: 0, behavior: "instant" });
                          }}
                        >
                          Edit kegiatan
                        </button>
                        <button
                          className="text-button"
                          onClick={() => setParticipantEvent(e.id)}
                        >
                          Lihat peserta
                        </button>
                      </>
                    )}
                    {registered && <Status value="REGISTERED" />}
                    <button
                      className={`button ${registered ? "secondary" : ""}`}
                      disabled={
                        past ||
                        e.state !== "PUBLISHED" ||
                        (!registered && e.count >= e.capacity)
                      }
                      onClick={() => {
                        action.reset();
                        setSelected({ e, cancel: registered });
                      }}
                    >
                      {past
                        ? "Sudah dimulai"
                        : registered
                          ? "Batalkan pendaftaran"
                          : e.count >= e.capacity
                            ? "Kuota penuh"
                            : "Daftar kegiatan"}
                    </button>
                  </div>
                </article>
              </Panel>
            );
          })}
          {data.data?.length === 0 && (
            <Empty title="Belum ada kegiatan dipublikasikan" />
          )}
        </div>
      </QueryState>
      {participantEvent && (
        <Panel
          title="Peserta kegiatan"
          subtitle="Maksimal 100 pendaftaran pada halaman ini; hanya admin."
          action={
            <button
              className="button secondary small"
              disabled={!participants.data?.length}
              onClick={() =>
                saveCsv(
                  "peserta-kegiatan",
                  ["Nama sintetis", "Status"],
                  (participants.data ?? []).map((r) => [
                    r.displayName,
                    r.status,
                  ]),
                )
              }
            >
              Ekspor CSV
            </button>
          }
        >
          <QueryState
            loading={participants.isLoading}
            error={participants.error}
          >
            {participants.data?.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participants.data.map((r) => (
                      <tr key={r.id}>
                        <td>{r.displayName}</td>
                        <td>
                          <Status value={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="Belum ada peserta" />
            )}
          </QueryState>
        </Panel>
      )}
      {selected && (
        <ActionDialog
          title={
            selected.cancel ? "Batalkan pendaftaran?" : "Daftar kegiatan ini?"
          }
          description={`${selected.e.title}. Kuota diperiksa server saat permintaan diproses.`}
          confirmLabel={
            selected.cancel ? "Ya, batalkan" : "Konfirmasi pendaftaran"
          }
          pending={action.isPending}
          error={action.error}
          onClose={() => setSelected(null)}
          onConfirm={() => action.mutate(selected)}
        />
      )}
    </>
  );
}

export function EventDetail() {
  const { id } = useParams();
  const now = useNow();
  const event = useData<EventData>(`/events/${id}`);
  const [confirm, setConfirm] = useState(false);
  const registered = event.data?.registration?.status === "REGISTERED";
  const change = useAction(
    () =>
      api(`/events/${id}/${registered ? "cancel" : "register"}`, {
        method: "POST",
      }),
    () => setConfirm(false),
  );
  return (
    <>
      <Link className="text-button" to="/app/events">
        ← Semua kegiatan
      </Link>
      <QueryState
        loading={event.isLoading}
        error={event.error}
        retry={() => event.refetch()}
      >
        {event.data && (
          <>
            <PageTitle
              eyebrow={`KEGIATAN / ${event.data.category.toUpperCase()}`}
              title={event.data.title}
              description="Informasi dan status pendaftaran dari server."
            />
            <Panel
              title="Informasi kegiatan"
              action={<Status value={event.data.state} />}
            >
              <div className="padded">
                <p>{event.data.description}</p>
                <dl className="event-meta">
                  <div>
                    <dt>Waktu (WIB)</dt>
                    <dd>
                      {wibDate(event.data.startAt)} ·{" "}
                      {wibTime(event.data.startAt)}–{wibTime(event.data.endAt)}
                    </dd>
                  </div>
                  <div>
                    <dt>Lokasi</dt>
                    <dd>{event.data.venue}</dd>
                  </div>
                  <div>
                    <dt>Peserta</dt>
                    <dd>
                      {event.data.count}/{event.data.capacity}
                    </dd>
                  </div>
                </dl>
                {registered && <Status value="REGISTERED" />}
                <div className="row">
                  <button
                    className={`button ${registered ? "secondary" : ""}`}
                    disabled={
                      Date.parse(event.data.startAt) <= now ||
                      event.data.state !== "PUBLISHED" ||
                      (!registered && event.data.count >= event.data.capacity)
                    }
                    onClick={() => {
                      change.reset();
                      setConfirm(true);
                    }}
                  >
                    {Date.parse(event.data.startAt) <= now
                      ? "Sudah dimulai"
                      : registered
                        ? "Batalkan pendaftaran"
                        : event.data.count >= event.data.capacity
                          ? "Kuota penuh"
                          : "Daftar kegiatan"}
                  </button>
                </div>
              </div>
            </Panel>
          </>
        )}
      </QueryState>
      {confirm && (
        <ActionDialog
          title={registered ? "Batalkan pendaftaran?" : "Daftar kegiatan ini?"}
          description="Kuota dan waktu kegiatan diperiksa kembali oleh server."
          confirmLabel={registered ? "Ya, batalkan" : "Konfirmasi pendaftaran"}
          pending={change.isPending}
          error={change.error}
          onClose={() => setConfirm(false)}
          onConfirm={() => change.mutate()}
        />
      )}
    </>
  );
}
