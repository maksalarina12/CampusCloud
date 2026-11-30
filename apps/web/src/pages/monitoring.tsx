import { useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import {
  Radio,
  Thermometer,
  Droplets,
  Activity,
  RefreshCw,
  Info,
} from "lucide-react";
import {
  wibDate,
  wibTime,
  type Telemetry,
  type Room,
} from "@campuscloud/shared";
import { api, LOCAL, SHARED_DEMO, useAction, useData } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { DeviceState } from "../lib/types";
import {
  PageTitle,
  Panel,
  QueryState,
  Empty,
  Notice,
  Status,
} from "../components/ui";
export function Monitoring() {
  const { user } = useAuth(),
    devices = useData<DeviceState[]>("/monitoring", true),
    rooms = useData<Room[]>("/rooms"),
    [selected, setSelected] = useState(""),
    [success, setSuccess] = useState<string | null>(null);
  const device =
      devices.data?.find((d) => d.id === selected) ?? devices.data?.[0],
    sample = device?.latest?.sample;
  const history = useData<Telemetry[]>(
    device ? `/rooms/${device.roomId}/telemetry/history` : undefined,
    true,
  );
  const simulate = useAction(
    LOCAL
      ? (pattern: string) => {
          if (!device) return Promise.reject(new Error("Pilih perangkat."));
          return api("/local/telemetry", {
            method: "POST",
            body: {
              deviceId: device.id,
              topic: device.expectedTopic,
              payload: {
                schemaVersion: 1,
                messageId: crypto.randomUUID(),
                deviceId: device.id,
                roomId: device.roomId,
                recordedAt: new Date().toISOString(),
                temperatureC:
                  pattern === "hot" ? 32.5 : pattern === "invalid" ? 99 : 27.2,
                humidityPct: 64,
                motionDetected: pattern !== "no-motion",
                batteryPct: 91,
              },
            },
          });
        }
      : () => Promise.reject(new Error("Aksi tidak tersedia pada mode ini.")),
    LOCAL
      ? () =>
          setSuccess(
            "Satu sampel sintetis tersimpan. Waktu dan grafik diperbarui dari API.",
          )
      : undefined,
  );
  const toggle = useAction(() =>
    api(`/admin/devices/${device?.id}`, {
      method: "PATCH",
      body: { version: device?.version, enabled: !device?.enabled },
    }),
  );
  const rows: {
    time: number;
    temperature: number | null;
    humidity: number | null;
  }[] = [];
  const sorted =
    history.data
      ?.slice()
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)) ?? [];
  for (const [i, r] of sorted.entries()) {
    const t = Date.parse(r.recordedAt);
    if (i > 0 && t - Date.parse(sorted[i - 1].recordedAt) > 180000)
      rows.push({ time: t - 1, temperature: null, humidity: null });
    rows.push({
      time: t,
      temperature: r.temperatureC,
      humidity: r.humidityPct,
    });
  }
  return (
    <>
      <PageTitle
        eyebrow="SMART CAMPUS / IoT MONITORING"
        title="Lihat kondisi. Kenali perubahannya."
        description="Telemetry tervalidasi dengan waktu pembaruan dan status kesegaran yang jelas."
        action={
          <button
            className="button secondary"
            onClick={() => {
              devices.refetch();
              history.refetch();
            }}
          >
            <RefreshCw size={16} />
            Perbarui
          </button>
        }
      />
      <div className="notice info">
        <Info size={18} />
        <span>
          {SHARED_DEMO
            ? "Sensor sintetis pada demo bersama. "
            : LOCAL
              ? "Mode simulasi lokal. "
              : ""}
          Polling setiap {SHARED_DEMO ? 5 : 20} detik saat halaman terlihat.
          Sensor PIR mendeteksi gerakan, bukan jumlah orang atau kepastian ruang
          kosong.
        </span>
      </div>
      <QueryState
        loading={devices.isLoading}
        error={devices.error}
        retry={() => devices.refetch()}
      >
        {devices.data?.length ? (
          <div className="monitoring-grid">
            <div>
              <Panel
                title="Perangkat ruangan"
                subtitle={`${devices.data.length} perangkat terdaftar`}
              >
                <div className="device-list">
                  {devices.data.map((dev) => (
                    <button
                      key={dev.id}
                      className={`device-option ${device?.id === dev.id ? "active" : ""}`}
                      onClick={() => {
                        setSelected(dev.id);
                        setSuccess(null);
                      }}
                    >
                      <span className="row">
                        <Radio size={20} />
                        <strong>
                          {rooms.data?.find((r) => r.id === dev.roomId)
                            ?.label ?? dev.roomId}
                        </strong>
                      </span>
                      <span className="row between">
                        <small>
                          {dev.id} · {dev.enabled ? "Aktif" : "Dinonaktifkan"}
                        </small>
                        <Status value={dev.freshness} />
                      </span>
                    </button>
                  ))}
                </div>
              </Panel>
              {LOCAL && user?.role === "Admin" && (
                <Panel
                  title={
                    SHARED_DEMO ? "Simulator demo bersama" : "Simulator lokal"
                  }
                  subtitle="Satu klik mengirim satu sampel sintetis."
                >
                  <div className="padded">
                    <p className="caption muted">
                      Kirim dua sampel “Panas” berurutan untuk menguji ambang
                      30°C. Pola invalid sengaja ditolak.
                    </p>
                    <div className="simulator-actions">
                      {[
                        ["normal", "Normal"],
                        ["hot", "Panas >30°C"],
                        ["no-motion", "Tanpa gerakan"],
                        ["invalid", "Uji invalid"],
                      ].map(([p, label]) => (
                        <button
                          key={p}
                          disabled={simulate.isPending}
                          className="button secondary small"
                          onClick={() => {
                            setSuccess(null);
                            simulate.mutate(p);
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <Notice error={simulate.error} success={success} />
                  </div>
                </Panel>
              )}
              {user?.role === "Admin" && device && (
                <button
                  className="button secondary"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate()}
                >
                  {device.enabled ? "Nonaktifkan" : "Aktifkan"} perangkat
                </button>
              )}
              <Notice error={toggle.error} />
            </div>
            <div>
              <div className="sensor-stats">
                <div>
                  <Thermometer size={20} />
                  <span>Suhu terakhir</span>
                  <strong>
                    {sample?.temperatureC.toFixed(1) ?? "—"}
                    <small> °C</small>
                  </strong>
                </div>
                <div>
                  <Droplets size={20} />
                  <span>Kelembapan</span>
                  <strong>
                    {sample?.humidityPct.toFixed(0) ?? "—"}
                    <small> % RH</small>
                  </strong>
                </div>
                <div>
                  <Activity size={20} />
                  <span>Sensor PIR</span>
                  <strong className="motion-value">
                    {sample
                      ? sample.motionDetected
                        ? "Ada gerakan"
                        : "Tanpa gerakan"
                      : "Tidak tersedia"}
                  </strong>
                  <small>Bukan jumlah okupansi</small>
                </div>
              </div>
              <Panel
                title={
                  rooms.data?.find((r) => r.id === device?.roomId)?.label ??
                  "Riwayat ruangan"
                }
                subtitle="Pembacaan tersimpan · rentang 24 jam · maksimal 100 sampel terbaru"
                action={<Status value={device?.freshness ?? "UNAVAILABLE"} />}
              >
                <QueryState loading={history.isLoading} error={history.error}>
                  {rows.length ? (
                    <div
                      className="chart-wrap"
                      role="img"
                      aria-label="Grafik suhu dan kelembapan dari sampel tersimpan; jeda ditampilkan sebagai gap"
                    >
                      <ResponsiveContainer width="100%" height={300}>
                        <ComposedChart
                          data={rows}
                          margin={{ top: 24, right: 24, bottom: 12, left: 0 }}
                        >
                          <CartesianGrid stroke="#DEE5EE" vertical={false} />
                          <XAxis
                            dataKey="time"
                            type="number"
                            domain={["dataMin", "dataMax"]}
                            tickFormatter={(t) =>
                              wibTime(new Date(t).toISOString())
                            }
                            tick={{ fontSize: 11, fill: "#5B687B" }}
                            minTickGap={40}
                          />
                          <YAxis
                            yAxisId="temp"
                            domain={["auto", "auto"]}
                            width={48}
                            tick={{ fontSize: 11, fill: "#5B687B" }}
                            unit="°"
                          />
                          <YAxis
                            yAxisId="humidity"
                            orientation="right"
                            domain={[0, 100]}
                            width={48}
                            tick={{ fontSize: 11, fill: "#5B687B" }}
                            unit="%"
                          />
                          <Tooltip
                            labelFormatter={(v) =>
                              `${wibTime(new Date(Number(v)).toISOString())} WIB`
                            }
                            formatter={(v, name) => [
                              Number(v).toFixed(1),
                              name,
                            ]}
                          />
                          <Legend iconType="plainline" />
                          <Area
                            isAnimationActive={false}
                            yAxisId="temp"
                            type="linear"
                            dataKey="temperature"
                            name="Suhu °C"
                            stroke="#2563EB"
                            strokeWidth={2}
                            fill="#EFF5FF"
                            connectNulls={false}
                          />
                          <Line
                            isAnimationActive={false}
                            yAxisId="humidity"
                            type="linear"
                            dataKey="humidity"
                            name="Kelembapan % RH"
                            stroke="#15803D"
                            dot={false}
                            strokeWidth={2}
                            connectNulls={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <Empty title="Belum ada sampel dalam rentang ini" />
                  )}
                </QueryState>
                <div className="sensor-meta">
                  <span>
                    Tercatat:{" "}
                    {sample
                      ? `${wibDate(sample.recordedAt)} ${wibTime(sample.recordedAt)} WIB`
                      : "—"}
                  </span>
                  <span>
                    Diterima:{" "}
                    {device?.latest
                      ? `${wibTime(device.latest.receivedAt)} WIB`
                      : "—"}
                  </span>
                  {device?.latest?.alert && (
                    <strong className="danger">
                      Peringatan suhu aktif · periksa ruangan
                    </strong>
                  )}
                </div>
              </Panel>
              <Panel
                title="Pembacaan terakhir"
                subtitle="Nilai lama tetap berlabel stale/offline; tidak diganti nol."
              >
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Waktu / WIB</th>
                        <th>Suhu</th>
                        <th>Kelembapan</th>
                        <th>PIR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.data?.slice(0, 8).map((r) => (
                        <tr key={r.id}>
                          <td>{wibTime(r.recordedAt)}</td>
                          <td>{r.temperatureC.toFixed(1)} °C</td>
                          <td>{r.humidityPct.toFixed(1)} % RH</td>
                          <td>
                            {r.motionDetected
                              ? "Gerakan terdeteksi"
                              : "Tidak ada gerakan"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          </div>
        ) : (
          <Empty title="Belum ada perangkat terdaftar" />
        )}
      </QueryState>
    </>
  );
}
