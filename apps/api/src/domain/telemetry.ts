import {
  telemetrySchema,
  freshness,
  type Device,
  type Latest,
  type Telemetry,
  type Entity,
  type User,
} from "@campuscloud/shared";
import { Domain } from "./context.js";
import { ensure, AppError } from "./errors.js";
import { put, type Write } from "../repositories/store.js";
export class TelemetryService {
  constructor(private d: Domain) {}
  async ingest(input: unknown, source: { deviceId: string; topic: string }) {
    const data = telemetrySchema.parse(input);
    const device = await this.d.require<Device>("devices", source.deviceId);
    ensure(
      device.enabled &&
        data.deviceId === device.id &&
        data.roomId === device.roomId &&
        source.topic === device.expectedTopic,
      403,
      "DEVICE_MAPPING",
      "Identitas, topik, atau pemetaan perangkat tidak cocok.",
    );
    const recorded = Date.parse(data.recordedAt),
      now = this.d.clock();
    ensure(
      recorded <= now + 30000 && recorded >= now - 86400000,
      400,
      "TELEMETRY_TIME",
      "Timestamp telemetry terlalu jauh dari waktu server.",
    );
    for (let attempt = 0; attempt < 4; attempt++) {
      const dedupeId = `${device.id}:${data.messageId}`;
      if (await this.d.store.get("telemetryMessages", dedupeId))
        return { duplicate: true };
      const latest = await this.d.store.get<Latest>("latest", device.id);
      const sample: Telemetry = {
        ...this.d.base(
          "telemetry",
          `${device.id}:${data.recordedAt}:${data.messageId}`,
        ),
        ...data,
        receivedAt: this.d.now(),
        scope1: device.id,
        sort1: data.recordedAt,
        ttl: Math.floor(now / 1000) + 30 * 86400,
      };
      const dedupe: Entity = {
        ...this.d.base("telemetryMessages", dedupeId),
        ttl: Math.floor(now / 1000) + 31 * 86400,
      };
      const writes: Write[] = [put(sample), put(dedupe)];
      if (!latest || recorded > Date.parse(latest.sample.recordedAt)) {
        const current = freshness(data.recordedAt, now) === "FRESH";
        const previousCurrent =
          latest && freshness(latest.sample.recordedAt, now) === "FRESH";
        const hot =
          current && data.temperatureC > 30
            ? (previousCurrent ? latest.consecutiveHot : 0) + 1
            : 0;
        const emit =
          hot >= 2 &&
          !latest?.alert &&
          (!latest?.lastAlertAt ||
            now - Date.parse(latest.lastAlertAt) >= 900000);
        const next: Latest = {
          ...(latest
            ? this.d.update(latest, {})
            : this.d.base("latest", device.id)),
          deviceId: device.id,
          roomId: device.roomId,
          sample: data,
          receivedAt: this.d.now(),
          consecutiveHot: hot,
          alert: hot >= 2,
          ...(latest?.lastAlertAt ? { lastAlertAt: latest.lastAlertAt } : {}),
          ...(emit ? { lastAlertAt: this.d.now() } : {}),
        };
        writes.push(put(next, latest?.version ?? "absent"));
        if (emit) {
          const admins = await this.d.store.list<User>("users", {
            scope: "Admin",
            limit: 10,
          });
          for (const admin of admins.items)
            writes.push(
              ...this.d.notify(
                admin.id,
                "Peringatan suhu ruangan",
                "Dua sampel terkini berturut-turut di atas 30°C. Periksa kondisi ruangan.",
                "/app/iot",
              ),
            );
        }
      }
      try {
        await this.d.store.transact(writes);
        return { duplicate: false, sample };
      } catch (e) {
        if (!(e instanceof AppError) || e.status !== 409 || attempt === 3)
          throw e;
      }
    }
    throw new AppError(409, "CONFLICT", "Coba kembali telemetry.");
  }
}
