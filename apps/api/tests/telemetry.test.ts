import { randomUUID } from "node:crypto";
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { freshness, type Latest } from "@campuscloud/shared";
import { fixture, type Fixture } from "./helpers.js";
let f: Fixture;
beforeEach(async () => {
  f = await fixture();
});
afterEach(() => f.close());
const source = {
  deviceId: "esp32-1",
  topic: "campuscloud/usk/lab-iot/telemetry",
};
function payload(offset = 0, temp = 27) {
  return {
    schemaVersion: 1,
    messageId: randomUUID(),
    deviceId: "esp32-1",
    roomId: "lab-iot",
    recordedAt: new Date(f.clock() + offset).toISOString(),
    temperatureC: temp,
    humidityPct: 65,
    motionDetected: false,
  };
}
describe("IoT truth and ordering", () => {
  it("IOT-01/02 stores once and never regresses latest on out-of-order", async () => {
    const p = payload();
    await f.services.telemetry.ingest(p, source);
    expect(await f.services.telemetry.ingest(p, source)).toEqual({
      duplicate: true,
    });
    await f.services.telemetry.ingest(payload(-5000, 29), source);
    const latest = await f.store.get<Latest>("latest", "esp32-1");
    expect(latest?.sample.messageId).toBe(p.messageId);
    expect(
      (await f.store.list("telemetry", { scope: "esp32-1" })).items,
    ).toHaveLength(14);
  });
  it.each([
    [179, "FRESH"],
    [180, "STALE"],
    [599, "STALE"],
    [600, "OFFLINE"],
  ] as const)("IOT-03 age %s => %s", (age, status) => {
    expect(
      freshness(new Date(f.clock() - age * 1000).toISOString(), f.clock()),
    ).toBe(status);
    expect(freshness(undefined, f.clock())).toBe("UNAVAILABLE");
  });
  it("IOT-04 two consecutive current hot samples emit one cooldown alert", async () => {
    await f.services.telemetry.ingest(payload(0, 31), source);
    f.advance(1000);
    await f.services.telemetry.ingest(payload(0, 32), source);
    f.advance(1000);
    await f.services.telemetry.ingest(payload(0, 33), source);
    const n = await f.store.list("notifications", { scope: "admin-sarah" });
    expect(n.items).toHaveLength(1);
    expect((await f.store.get<Latest>("latest", "esp32-1"))?.alert).toBe(true);
  });
  it("stale hot readings cannot trigger current alert", async () => {
    await f.services.telemetry.ingest(payload(-300000, 33), source);
    await f.services.telemetry.ingest(payload(-250000, 33), source);
    expect(
      (await f.store.list("notifications", { scope: "admin-sarah" })).items,
    ).toHaveLength(0);
  });
  it("IOT-05 invalid mapping/range/time/unknown device rejected", async () => {
    await expect(
      f.services.telemetry.ingest(
        { ...payload(), roomId: "lab-jaringan" },
        source,
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      f.services.telemetry.ingest({ ...payload(), temperatureC: 80 }, source),
    ).rejects.toThrow();
    await expect(
      f.services.telemetry.ingest(payload(31000), source),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      f.services.telemetry.ingest(payload(-86400001), source),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      f.services.telemetry.ingest(payload(), {
        ...source,
        deviceId: "unknown",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
