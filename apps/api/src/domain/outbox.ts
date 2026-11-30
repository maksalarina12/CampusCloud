import type { Outbox } from "@campuscloud/shared";
import { Domain } from "./context.js";
import { AppError } from "./errors.js";
import { put } from "../repositories/store.js";
export async function processOutbox(
  d: Domain,
  send: (summary: string) => Promise<void>,
  local: boolean,
  limit = 20,
) {
  const pending = await d.store.list<Outbox>("outbox", {
    scope: "PENDING",
    to: d.now(),
    limit: Math.min(limit, 20),
  });
  const abandoned = await d.store.list<Outbox>("outbox", {
    scope: "PROCESSING",
    to: d.now(),
    limit: 10,
  });
  const results: { id: string; status: string }[] = [];
  for (const old of [...abandoned.items, ...pending.items].slice(
    0,
    Math.min(limit, 20),
  )) {
    const claimed = d.update(old, {
      status: "PROCESSING",
      scope1: "PROCESSING",
      sort1: new Date(d.clock() + 120000).toISOString(),
      attempts: old.attempts + 1,
    });
    try {
      await d.store.transact([put(claimed, old.version)]);
    } catch (e) {
      if (e instanceof AppError && e.status === 409) continue;
      throw e;
    }
    let next: Outbox;
    try {
      if (!local) await send(claimed.summary);
      next = d.update(claimed, {
        status: local ? "SIMULATED" : "SENT",
        scope1: local ? "SIMULATED" : "SENT",
        publishedAt: d.now(),
      });
    } catch {
      const retry = claimed.attempts < 5;
      const at = new Date(
        d.clock() + Math.min(3600000, 30000 * 2 ** claimed.attempts),
      ).toISOString();
      next = d.update(claimed, {
        status: retry ? "PENDING" : "FAILED",
        scope1: retry ? "PENDING" : "FAILED",
        nextAttemptAt: at,
        sort1: at,
        lastError:
          "Pengiriman belum berhasil; periksa status retry dan konfigurasi layanan melalui operator berizin.",
      });
    }
    await d.store.transact([put(next, claimed.version)]);
    results.push({ id: next.id, status: next.status });
  }
  return results;
}
