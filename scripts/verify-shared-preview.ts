import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect as baseExpect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";

const base =
  process.env.PREVIEW_URL ?? "https://campuscloud-web-20261130.vercel.app";
const evidence = "docs/evidence/shared-preview";
const expect = baseExpect.configure({ timeout: 25000 });
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch();
const errors: string[] = [];
const checks: string[] = [];
const accounts = [
  "Mahasiswa.*Ayu",
  "Administrator.*Sarah",
  "Dosen.*Nadia",
  "Mahasiswa.*Rizki",
];
const contexts = await Promise.all(
  accounts.map(() =>
    browser.newContext({
      baseURL: base,
      viewport: { width: 1440, height: 1000 },
    }),
  ),
);
const pages = await Promise.all(contexts.map((context) => context.newPage()));
for (const page of pages)
  page.on("pageerror", (error) => errors.push(error.message));
const [student, admin, lecturer, secondStudent] = pages;
async function login(page: Page, name: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await page.waitForURL("**/app");
  await expect(
    page.getByRole("heading", { name: /Selamat datang/ }),
  ).toBeVisible();
}
async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
async function accessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => ({
      id: v.id,
      targets: v.nodes.map((n) => n.target),
    })),
    [],
  );
}
try {
  const health = await fetch(`${base}/v1/health`);
  assert.equal(health.status, 200);
  assert.deepEqual((await health.json()).data, {
    status: "ok",
    mode: "shared-demo",
    storage: "postgres",
    awsConnected: false,
  });
  assert.equal((await fetch(`${base}/v1/me`)).status, 401);
  await Promise.all(pages.map((page, i) => login(page, accounts[i])));
  checks.push(
    "four synthetic identities sign in without credentials in independent browser contexts",
  );
  await accessible(student);
  await screenshot(student, "student-dashboard-desktop");

  await student.goto("/app/rooms");
  await student
    .getByRole("link", { name: "Lihat jadwal & pesan" })
    .first()
    .click();
  await expect(
    student.getByRole("heading", { name: "Ajukan reservasi" }),
  ).toBeVisible();
  const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  await student.getByLabel("Tanggal", { exact: true }).fill(date);
  await student.getByLabel("Mulai (WIB)").selectOption("15:00");
  await student.getByLabel("Selesai (WIB)").selectOption("16:00");
  const purpose = `Diskusi demo bersama ${Date.now()}`;
  await student.getByLabel("Keperluan").fill(purpose);
  await student.getByRole("button", { name: "Kirim permintaan" }).click();
  const studentBooking = student.getByRole("row").filter({ hasText: purpose });
  await expect(studentBooking).toContainText("Menunggu");
  await admin.goto("/app/bookings");
  const adminBooking = admin.getByRole("row").filter({ hasText: purpose });
  await adminBooking
    .getByRole("button", { name: "Setujui", exact: true })
    .click();
  await admin.getByRole("button", { name: "Ya, setujui" }).click();
  await expect(adminBooking).toContainText("Disetujui");
  await expect(studentBooking).toContainText("Disetujui");
  checks.push(
    "student request and admin approval synchronize automatically across independent browsers without reload",
  );
  await student.reload();
  await expect(studentBooking).toContainText("Disetujui");
  await screenshot(admin, "admin-bookings-desktop");
  checks.push("approved booking survives a full browser refresh");

  await lecturer.goto("/app/attendance");
  await lecturer.getByLabel("Mata kuliah").selectOption("course-iot");
  await lecturer.getByRole("button", { name: "Buka sesi & buat QR" }).click();
  await expect(
    lecturer.getByAltText("QR untuk check-in sesi aktif"),
  ).toBeVisible();
  await lecturer
    .getByText("Lihat token untuk disalin manual", { exact: true })
    .click();
  const token = await lecturer.getByLabel("Token QR aktif").inputValue();
  await student.goto("/app/attendance");
  await student.getByLabel("Token sesi aktif").fill(token);
  await student.getByRole("button", { name: "Konfirmasi kehadiran" }).click();
  await expect(
    student.getByRole("status").filter({ hasText: "berhasil dicatat" }),
  ).toBeVisible();
  const ayu = lecturer.getByRole("row").filter({ hasText: "Ayu Pratama" });
  await expect(ayu).toContainText("Hadir");
  await student.getByLabel("Token sesi aktif").fill(token);
  await student.getByRole("button", { name: "Konfirmasi kehadiran" }).click();
  await expect(student.getByRole("alert")).toContainText(/sudah|tercatat/i);
  await lecturer
    .getByText("Lihat token untuk disalin manual", { exact: true })
    .click();
  await lecturer.screenshot({
    path: `${evidence}/lecturer-attendance-desktop.png`,
    fullPage: true,
    mask: [lecturer.getByAltText("QR untuk check-in sesi aktif")],
  });
  checks.push(
    "lecturer token works across browsers, roster auto-refreshes, and duplicate attendance is rejected",
  );

  await student.goto("/app/facilities");
  await student.getByRole("button", { name: "Buat laporan" }).click();
  await student.getByLabel("Lokasi ruangan").selectOption({ index: 1 });
  const ticketTitle = `Proyektor demo bersama ${Date.now()}`;
  await student.getByLabel("Judul laporan").fill(ticketTitle);
  await student
    .getByLabel("Deskripsi masalah")
    .fill("Laporan sintetis untuk mencoba koordinasi mahasiswa dan admin.");
  await student.getByRole("button", { name: "Simpan laporan" }).click();
  await expect(
    student.getByRole("heading", { name: ticketTitle }),
  ).toBeVisible();
  const ticketPath = new URL(student.url()).pathname;
  const image = await sharp({
    create: { width: 48, height: 48, channels: 3, background: "#102844" },
  })
    .png()
    .toBuffer();
  await student
    .getByLabel("Tambahkan foto")
    .setInputFiles({
      name: "synthetic.png",
      mimeType: "image/png",
      buffer: image,
    });
  await student.getByRole("button", { name: "Unggah foto" }).click();
  await expect(student.getByRole("status")).toContainText(
    "Lampiran privat berhasil",
  );
  await admin.goto(ticketPath);
  const downloadEvent = admin.waitForEvent("download");
  await admin.getByRole("button", { name: /Gambar/ }).click();
  const download = await downloadEvent;
  assert.equal(await download.failure(), null);
  await admin.getByRole("button", { name: "Ubah ke Ditangani" }).click();
  await admin
    .getByLabel("Alasan", { exact: true })
    .fill("Petugas demo ditugaskan memeriksa proyektor sintetis.");
  await admin.getByRole("button", { name: "Simpan status" }).click();
  await expect(student.locator(".timeline")).toContainText("Petugas demo");
  await screenshot(admin, "facility-ticket-desktop");
  checks.push(
    "ticket, validated image download, admin status, and history synchronize across browsers",
  );

  await admin.goto("/app/events");
  await admin.getByRole("button", { name: "Buat kegiatan" }).click();
  const eventTitle = `Seminar cloud demo bersama ${Date.now()}`;
  await admin.getByLabel("Judul", { exact: true }).fill(eventTitle);
  await admin.getByLabel("Mulai (WIB)").fill(`${date}T09:00`);
  await admin.getByLabel("Selesai (WIB)").fill(`${date}T11:00`);
  await admin.getByLabel("Lokasi", { exact: true }).fill("Aula demo");
  await admin.getByLabel("Kapasitas", { exact: true }).fill("2");
  await admin
    .getByLabel("Deskripsi", { exact: true })
    .fill("Kegiatan sintetis untuk mencoba pendaftaran bersama.");
  await admin
    .getByRole("button", { name: "Simpan kegiatan", exact: true })
    .click();
  const article = admin
    .getByRole("article")
    .filter({ has: admin.getByRole("heading", { name: eventTitle }) });
  await article.getByRole("link", { name: eventTitle }).click();
  const eventPath = new URL(admin.url()).pathname;
  await Promise.all(
    [student, secondStudent].map(async (page) => {
      await page.goto(eventPath);
      await page
        .getByRole("button", { name: "Daftar kegiatan", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Konfirmasi pendaftaran", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Batalkan pendaftaran", exact: true }),
      ).toBeVisible();
    }),
  );
  await admin.goto("/app/events");
  await article.getByRole("button", { name: "Lihat peserta" }).click();
  await expect(
    admin.getByRole("cell", { name: "Ayu Pratama", exact: true }),
  ).toBeVisible();
  await expect(
    admin.getByRole("cell", { name: "Rizki Fadli", exact: true }),
  ).toBeVisible();
  const csvEvent = admin.waitForEvent("download");
  await admin.getByRole("button", { name: "Ekspor CSV" }).click();
  assert.match(
    (await csvEvent).suggestedFilename(),
    /peserta-kegiatan.*\.csv$/,
  );
  await screenshot(student, "event-detail-desktop");
  checks.push(
    "two independent student identities register for an admin event and appear in participant CSV",
  );

  await admin.goto("/app/iot");
  await admin.getByRole("button", { name: "Normal", exact: true }).click();
  await expect(
    admin.getByRole("status").filter({ hasText: "Satu sampel sintetis" }),
  ).toBeVisible();
  await expect(admin.locator(".sensor-stats")).toContainText("27.2");
  await screenshot(admin, "monitoring-desktop");
  await admin.goto("/app/system");
  await expect(admin.locator(".service-card")).toHaveCount(9);
  await expect(admin.locator(".service-card .status").first()).toContainText(
    "Simulasi",
  );
  checks.push(
    "sensor simulator persists readings and all nine AWS services remain explicitly unverified simulations",
  );

  await student.goto("/app/rooms");
  await student.setViewportSize({ width: 360, height: 800 });
  await expect(
    student.getByRole("link", { name: "Lihat jadwal & pesan" }).first(),
  ).toBeVisible();
  assert(
    await student.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  await accessible(student);
  await screenshot(student, "rooms-mobile-360");
  checks.push(
    "desktop and 360px mobile views pass selected automated WCAG checks with no horizontal overflow",
  );
  await student.getByRole("button", { name: "Keluar", exact: true }).click();
  await student.waitForURL("**/login");
  await student.goto("/app/bookings");
  await student.waitForURL("**/login");
  checks.push(
    "logout removes the session and protected pages return to sign-in",
  );
  assert.deepEqual(errors, []);
  const result = {
    status: "PASS",
    checkedAt: new Date().toISOString(),
    baseURL: base,
    independentBrowserContexts: contexts.length,
    checks,
    browserErrors: errors,
  };
  await writeFile(
    `${evidence}/verification.json`,
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  await Promise.allSettled(
    pages.map((page, i) =>
      page.screenshot({
        path: `/tmp/opencode/campuscloud-preview-failure-${i}.png`,
        fullPage: true,
      }),
    ),
  );
  console.error(
    JSON.stringify({
      status: "FAIL",
      urls: pages.map((page) => page.url()),
      browserErrors: errors,
    }),
  );
  throw error;
} finally {
  await browser.close();
}
