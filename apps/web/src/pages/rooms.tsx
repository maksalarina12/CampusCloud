import { useState } from "react";
import { useNow } from "../lib/clock";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  MapPin,
  Search,
  Users,
  Thermometer,
  Droplets,
  Info,
} from "lucide-react";
import {
  wibDay,
  wibDate,
  wibTime,
  type Room,
  type Booking,
} from "@campuscloud/shared";
import { api, useAction, useData } from "../lib/api";
import type { DeviceState } from "../lib/types";
import {
  RoomCard,
  PageTitle,
  QueryState,
  Empty,
  Panel,
  Field,
  Form,
  Submit,
  Notice,
  Status,
  RoomPlan,
} from "../components/ui";
export function Rooms() {
  const data = useData<Room[]>("/rooms"),
    [search, setSearch] = useState(""),
    [building, setBuilding] = useState(""),
    [capacity, setCapacity] = useState(0);
  const rooms = data.data?.filter(
    (r) =>
      (!building || r.building === building) &&
      r.capacity >= capacity &&
      `${r.label} ${r.code} ${r.features.join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        eyebrow="CAMPUS SERVICES / ROOM BOOKING"
        title="Temukan ruang berikutnya."
        description="Pilih tempat yang tepat untuk belajar, berdiskusi, dan berkolaborasi."
        action={
          <Link className="button secondary" to="/app/bookings">
            <CalendarDays size={17} />
            Reservasi saya
          </Link>
        }
      />
      <div className="directory-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input
            aria-label="Cari ruangan"
            placeholder="Cari nama, kode, atau fasilitas…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="filter-field">
          Gedung
          <select
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
          >
            <option value="">Semua gedung</option>
            {[...new Set(data.data?.map((r) => r.building))].map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          Kapasitas
          <select
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
          >
            <option value={0}>Semua kapasitas</option>
            <option value={10}>10+ orang</option>
            <option value={30}>30+ orang</option>
            <option value={50}>50+ orang</option>
          </select>
        </label>
      </div>
      <QueryState
        loading={data.isLoading}
        error={data.error}
        retry={() => data.refetch()}
      >
        <div className="directory-meta">
          <span>{rooms?.length ?? 0} ruangan dalam hasil</span>
          <span>
            <span className="signal-dot" /> Jadwal berdasarkan persetujuan admin
          </span>
        </div>
        <div className="room-grid">
          {rooms?.map((r, i) => (
            <RoomCard key={r.id} room={r} index={i} />
          ))}
        </div>
        {rooms?.length === 0 && (
          <Empty title="Ruangan tidak ditemukan">
            Coba ubah kata kunci atau filter.
          </Empty>
        )}
        <div className="info-footnote">
          <Info size={17} />
          <span>
            Gerakan sensor bukan penentu ruangan kosong. Periksa jadwal pada
            detail ruangan.
          </span>
        </div>
      </QueryState>
    </>
  );
}
export function RoomDetail() {
  const now = useNow();
  const { id } = useParams(),
    navigate = useNavigate(),
    room = useData<Room>(`/rooms/${id}`),
    [day, setDay] = useState(() => wibDay(new Date(Date.now() + 86400000))),
    [start, setStart] = useState("09:00"),
    [end, setEnd] = useState("10:00");
  const availability = useData<
      Pick<Booking, "id" | "startAt" | "endAt" | "status">[]
    >(`/rooms/${id}/availability?date=${day}`),
    telemetry = useData<DeviceState[]>(`/rooms/${id}/telemetry/latest`, true);
  const request = useAction(
    (body: unknown) =>
      api("/bookings", { method: "POST", key: crypto.randomUUID(), body }),
    () =>
      navigate("/app/bookings", {
        state: {
          message:
            "Permintaan tersimpan. Jadwal akan dikunci setelah disetujui administrator.",
        },
      }),
  );
  const times = Array.from(
    { length: 21 },
    (_, i) =>
      `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
  );
  const busy = (time: string) =>
    availability.data?.some(
      (b) =>
        Date.parse(`${day}T${time}:00+07:00`) >= Date.parse(b.startAt) &&
        Date.parse(`${day}T${time}:00+07:00`) < Date.parse(b.endAt),
    );
  return (
    <>
      <Link to="/app/rooms" className="text-link back-link">
        <ArrowLeft size={16} />
        Direktori ruangan
      </Link>
      <QueryState
        loading={room.isLoading}
        error={room.error}
        retry={() => room.refetch()}
      >
        {room.data && (
          <>
            <PageTitle
              eyebrow={`${room.data.category.toUpperCase()} / ${room.data.code}`}
              title={room.data.label}
              description={room.data.description}
            />
            <div className="detail-grid">
              <div>
                <Panel className="room-hero-panel">
                  <div className="room-detail-art">
                    <RoomPlan variant={2} />
                    <div className="room-detail-art-label">
                      <span>SPACE PROFILE</span>
                      <strong>{room.data.code}</strong>
                      <small>Ilustrasi denah · bukan peta aktual</small>
                    </div>
                  </div>
                  <div className="room-facts">
                    <span>
                      <MapPin size={18} />
                      {room.data.building}
                      <small>{room.data.floor}</small>
                    </span>
                    <span>
                      <Users size={18} />
                      {room.data.capacity} orang
                      <small>Kapasitas maksimum</small>
                    </span>
                    <span>
                      <CalendarDays size={18} />
                      08.00–18.00 WIB<small>Jam operasional</small>
                    </span>
                  </div>
                  <div className="features roomy">
                    {room.data.features.map((f) => (
                      <span key={f}>{f}</span>
                    ))}
                  </div>
                </Panel>
                <Panel
                  title="Jadwal ruangan"
                  subtitle={`${wibDate(`${day}T00:00:00+07:00`)} · interval 30 menit`}
                  action={<span className="caption muted">WIB / UTC+7</span>}
                >
                  <QueryState
                    loading={availability.isLoading}
                    error={availability.error}
                  >
                    <div className="availability-grid">
                      {times.slice(0, -1).map((t, i) => {
                        const past = Date.parse(`${day}T${t}:00+07:00`) < now,
                          booked = busy(t);
                        return (
                          <button
                            key={t}
                            disabled={booked || past}
                            className={`slot ${booked ? "booked" : ""} ${t === start ? "selected" : ""}`}
                            aria-label={`${t} ${booked ? "Terpesan" : past ? "Lewat" : "Tersedia"}`}
                            onClick={() => {
                              setStart(t);
                              setEnd(times[Math.min(i + 2, 20)]);
                            }}
                          >
                            <strong>{t}</strong>
                            <span>
                              {booked
                                ? "Terpesan"
                                : past
                                  ? "Lewat"
                                  : "Tersedia"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </QueryState>
                  <div className="legend">
                    <span>
                      <i />
                      Tersedia
                    </span>
                    <span>
                      <i className="busy" />
                      Disetujui
                    </span>
                    <span>
                      <i className="chosen" />
                      Mulai pilihan
                    </span>
                  </div>
                </Panel>
                <Panel
                  title="Kondisi terakhir"
                  subtitle="Pembacaan sintetis/perangkat sesuai mode. Bukan data okupansi pasti."
                >
                  <QueryState
                    loading={telemetry.isLoading}
                    error={telemetry.error}
                  >
                    {telemetry.data?.[0] ? (
                      <div className="telemetry-inline">
                        <div>
                          <Thermometer size={22} />
                          <strong>
                            {telemetry.data[0].latest?.sample.temperatureC.toFixed(
                              1,
                            ) ?? "—"}
                            <small>°C</small>
                          </strong>
                          <span>Suhu terakhir</span>
                        </div>
                        <div>
                          <Droplets size={22} />
                          <strong>
                            {telemetry.data[0].latest?.sample.humidityPct.toFixed(
                              0,
                            ) ?? "—"}
                            <small>% RH</small>
                          </strong>
                          <span>Kelembapan</span>
                        </div>
                        <div>
                          <Status value={telemetry.data[0].freshness} />
                          <p>
                            {telemetry.data[0].latest
                              ? `${wibDate(telemetry.data[0].latest.sample.recordedAt)} · ${wibTime(telemetry.data[0].latest.sample.recordedAt)} WIB`
                              : "Belum ada pembacaan"}
                          </p>
                          <Link to="/app/iot" className="text-link">
                            Lihat riwayat <ArrowRight size={14} />
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <Empty title="Belum ada perangkat terpasang" />
                    )}
                  </QueryState>
                </Panel>
              </div>
              <div>
                <Panel
                  title="Ajukan reservasi"
                  subtitle="Permintaan belum menjamin slot."
                >
                  <Form
                    className="padded"
                    onSubmit={(fd) =>
                      request.mutate({
                        roomId: id,
                        startAt: new Date(
                          `${day}T${start}:00+07:00`,
                        ).toISOString(),
                        endAt: new Date(`${day}T${end}:00+07:00`).toISOString(),
                        count: Number(fd.get("count")),
                        purpose: fd.get("purpose"),
                      })
                    }
                  >
                    <Field label="Tanggal">
                      <input
                        type="date"
                        required
                        min={wibDay()}
                        value={day}
                        onChange={(e) => setDay(e.target.value)}
                      />
                    </Field>
                    <div className="form-two">
                      <Field label="Mulai (WIB)">
                        <select
                          value={start}
                          onChange={(e) => setStart(e.target.value)}
                        >
                          {times.slice(0, -1).map((t) => (
                            <option key={t} disabled={busy(t)}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Selesai (WIB)">
                        <select
                          value={end}
                          onChange={(e) => setEnd(e.target.value)}
                        >
                          {times.slice(1).map((t) => (
                            <option key={t} disabled={t <= start}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <Field label="Jumlah peserta">
                      <input
                        type="number"
                        name="count"
                        required
                        defaultValue={1}
                        min={1}
                        max={room.data.capacity}
                      />
                    </Field>
                    <Field
                      label="Keperluan"
                      hint="5–300 karakter. Hindari memasukkan data pribadi."
                    >
                      <textarea
                        required
                        name="purpose"
                        minLength={5}
                        maxLength={300}
                        placeholder="Contoh: diskusi proyek Internet of Things"
                      />
                    </Field>
                    <Notice error={request.error} />
                    <Submit pending={request.isPending}>
                      Kirim permintaan <ArrowRight size={16} />
                    </Submit>
                    <p className="caption muted">
                      Durasi 30–240 menit. Admin memeriksa dan menyetujui
                      permintaan. Jadwal terbaru divalidasi kembali oleh server.
                    </p>
                  </Form>
                </Panel>
                <div className="info-footnote">
                  <Info size={18} />
                  <p>
                    Gunakan ruang sesuai kapasitas dan tinggalkan dalam kondisi
                    rapi setelah kegiatan.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </QueryState>
    </>
  );
}
