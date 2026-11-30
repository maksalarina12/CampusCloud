import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
const evidence = "docs/evidence";
async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: role }).click();
  await expect(
    page.getByRole("heading", { name: /Selamat datang/ }),
  ).toBeVisible();
}
async function logout(page: Page) {
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/login/);
}
async function accessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    results.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}
test.beforeAll(async () => {
  await mkdir(evidence, { recursive: true });
});
test("BOOK UI: student requests, admin approves, student refreshes and sees persisted outcome", async ({
  page,
}) => {
  await login(page, "Mahasiswa");
  await page.goto("/app/rooms");
  await page
    .getByRole("link", { name: "Lihat jadwal & pesan" })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Ajukan reservasi" }),
  ).toBeVisible();
  await page.getByLabel("Mulai (WIB)").selectOption("15:00");
  await page.getByLabel("Selesai (WIB)").selectOption("16:00");
  const purpose = `Diskusi proyek E2E ${Date.now()}`;
  await page.getByLabel("Keperluan").fill(purpose);
  await page.getByRole("button", { name: "Kirim permintaan" }).click();
  const row = page.getByRole("row").filter({ hasText: purpose });
  await expect(row).toContainText("Menunggu");
  await page.reload();
  await expect(row).toContainText("Menunggu");
  await logout(page);
  await login(page, "Admin");
  await page.goto("/app/bookings");
  const adminRow = page.getByRole("row").filter({ hasText: purpose });
  await adminRow.getByRole("button", { name: "Setujui", exact: true }).click();
  await page.getByRole("button", { name: "Ya, setujui" }).click();
  await expect(adminRow).toContainText("Disetujui");
  await page.screenshot({
    path: `${evidence}/admin-bookings-desktop.png`,
    fullPage: true,
  });
  await logout(page);
  await login(page, "Mahasiswa");
  await page.goto("/app/bookings");
  await page.reload();
  await expect(
    page.getByRole("row").filter({ hasText: purpose }),
  ).toContainText("Disetujui");
  await page.goto("/app/notifications");
  await expect(
    page.getByRole("heading", { name: /Reservasi disetujui/i }).first(),
  ).toBeVisible();
});
test("ATT UI: lecturer creates QR, enrolled student checks in and duplicate returns feedback", async ({
  page,
}) => {
  await login(page, "Dosen");
  await page.goto("/app/attendance");
  await page.getByLabel("Mata kuliah").selectOption("course-iot");
  await page.getByRole("button", { name: "Buka sesi & buat QR" }).click();
  await expect(page.getByAltText("QR untuk check-in sesi aktif")).toBeVisible();
  await page
    .getByText("Lihat token untuk disalin manual", { exact: true })
    .click();
  const token = await page.getByLabel("Token QR aktif").inputValue();
  await page
    .getByText("Lihat token untuk disalin manual", { exact: true })
    .click();
  await page.screenshot({
    path: `${evidence}/lecturer-attendance-desktop.png`,
    fullPage: true,
    mask: [
      page.getByAltText("QR untuk check-in sesi aktif"),
      page.getByLabel("Token QR aktif"),
    ],
  });
  await logout(page);
  await login(page, "Mahasiswa");
  await page.goto("/app/attendance");
  await page.getByLabel("Token sesi aktif").fill(token);
  await page.getByRole("button", { name: "Konfirmasi kehadiran" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "berhasil dicatat" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Hadir", exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("Token sesi aktif").fill(token);
  await page.getByRole("button", { name: "Konfirmasi kehadiran" }).click();
  await expect(page.getByRole("alert")).toContainText(/sudah|tercatat/i);
  await logout(page);
  await login(page, "Dosen");
  await page.goto("/app/attendance");
  await page.locator(".session-select").first().click();
  // Changing Rizki's select must not alter the status submitted for Ayu.
  await page.getByLabel("Status koreksi Rizki Fadli").selectOption("ABSENT");
  const ayu = page.getByRole("row").filter({ hasText: "Ayu Pratama" });
  await ayu.getByRole("button", { name: "Koreksi dengan alasan" }).click();
  await page
    .getByLabel("Alasan", { exact: true })
    .fill("Koreksi sintetis untuk memverifikasi pilihan per mahasiswa.");
  await page.getByRole("button", { name: "Simpan koreksi" }).click();
  await expect(ayu).toContainText("Hadir");
});
test("TKT UI: create private ticket, upload image, admin triages with history", async ({
  page,
}) => {
  await login(page, "Mahasiswa");
  await page.goto("/app/facilities");
  await page.getByRole("button", { name: "Buat laporan" }).click();
  await page.getByLabel("Lokasi ruangan").selectOption({ index: 1 });
  const title = `Proyektor E2E ${Date.now()}`;
  await page.getByLabel("Judul laporan").fill(title);
  await page
    .getByLabel("Deskripsi masalah")
    .fill("Proyektor sintetis tidak menyala saat tombol daya ditekan.");
  await page.getByRole("button", { name: "Simpan laporan" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const ticketPath = new URL(page.url()).pathname;
  const sharp = (await import("sharp")).default;
  const png = await sharp({
    create: { width: 48, height: 48, channels: 3, background: "#102844" },
  })
    .png()
    .toBuffer();
  await page.getByLabel("Tambahkan foto").setInputFiles({
    name: "synthetic.png",
    mimeType: "image/png",
    buffer: png,
  });
  await page.getByRole("button", { name: "Unggah foto" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Lampiran privat berhasil",
  );
  await expect(page.getByRole("button", { name: /Gambar/ })).toHaveCount(1);
  await logout(page);
  await login(page, "Admin");
  await page.goto(ticketPath);
  await page.getByRole("button", { name: "Ubah ke Ditangani" }).click();
  await page
    .getByLabel("Alasan", { exact: true })
    .fill("Petugas sintetis ditugaskan memeriksa proyektor.");
  await page.getByRole("button", { name: "Simpan status" }).click();
  await expect(page.locator(".timeline")).toContainText("Petugas sintetis");
  await page.screenshot({
    path: `${evidence}/facility-ticket-desktop.png`,
    fullPage: true,
  });
});
test("IoT UI: admin publishes synthetic reading and validates rejection; system reports simulations", async ({
  page,
}) => {
  await login(page, "Admin");
  await page.goto("/app/iot");
  await page.getByRole("button", { name: "Normal", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Satu sampel sintetis" }),
  ).toBeVisible();
  await expect(page.locator(".sensor-stats")).toContainText("27.2");
  await expect(
    page.locator(".panel-heading").filter({ hasText: "24 jam" }),
  ).toContainText("Data terkini");
  await page.screenshot({
    path: `${evidence}/iot-monitoring-desktop.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Uji invalid" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.goto("/app/system");
  await expect(page.locator(".service-card")).toHaveCount(9);
  await expect(page.locator(".service-card .status").first()).toContainText(
    /Simulasi/,
  );
});
test("EVT UI: admin creates/edits, student registers from detail, participant CSV and cancellation persist", async ({
  page,
}) => {
  await login(page, "Admin");
  await page.goto("/app/events");
  await page.getByRole("button", { name: "Buat kegiatan" }).click();
  const title = `Seminar pengujian ${Date.now()}`;
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Judul", { exact: true }).fill(title);
  await page.getByLabel("Mulai (WIB)").fill(`${date}T09:00`);
  await page.getByLabel("Selesai (WIB)").fill(`${date}T11:00`);
  await page.getByLabel("Lokasi", { exact: true }).fill("Aula sintetis");
  await page.getByLabel("Kapasitas", { exact: true }).fill("1");
  await page
    .getByLabel("Deskripsi", { exact: true })
    .fill("Seminar sintetis untuk memverifikasi seluruh alur kegiatan.");
  await page
    .getByRole("button", { name: "Simpan kegiatan", exact: true })
    .click();
  const article = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: title }) });
  await expect(article).toContainText("0/1 peserta");
  await article.getByRole("button", { name: "Edit kegiatan" }).click();
  await page.getByLabel("Kapasitas", { exact: true }).fill("2");
  await page
    .getByRole("button", { name: "Simpan perubahan", exact: true })
    .click();
  await expect(article).toContainText("0/2 peserta");
  await article.getByRole("link", { name: title }).click();
  const path = new URL(page.url()).pathname;
  await logout(page);
  await login(page, "Mahasiswa");
  await page.goto(path);
  await page
    .getByRole("button", { name: "Daftar kegiatan", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Konfirmasi pendaftaran", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Batalkan pendaftaran", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `${evidence}/event-detail-desktop.png`,
    fullPage: true,
  });
  await logout(page);
  await login(page, "Admin");
  await page.goto("/app/events");
  await article.getByRole("button", { name: "Lihat peserta" }).click();
  await expect(
    page.getByRole("cell", { name: "Ayu Pratama", exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Ekspor CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /peserta-kegiatan.*\.csv$/,
  );
  await logout(page);
  await login(page, "Mahasiswa");
  await page.goto(path);
  await page
    .getByRole("button", { name: "Batalkan pendaftaran", exact: true })
    .click();
  await page.getByRole("button", { name: "Ya, batalkan", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Daftar kegiatan", exact: true }),
  ).toBeVisible();
});
test("UI: desktop/mobile, keyboard, empty/error/logout and WCAG automated checks", async ({
  page,
}) => {
  await page.goto("/");
  await accessible(page);
  await page.screenshot({
    path: `${evidence}/landing-desktop.png`,
    fullPage: true,
  });
  await login(page, "Mahasiswa");
  await accessible(page);
  await page.screenshot({
    path: `${evidence}/student-dashboard-desktop.png`,
    fullPage: true,
  });
  await page.goto("/app/rooms");
  await expect(page.getByRole("main")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Lewati navigasi" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/app/rooms");
  await page.getByRole("button", { name: "Buka navigasi" }).click();
  await expect(
    page
      .getByRole("complementary", { name: "Navigasi utama" })
      .getByRole("button", { name: "Tutup navigasi", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Buka navigasi" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: "Kehadiran", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("complementary", { name: "Navigasi utama" })
    .getByRole("button", { name: "Tutup navigasi", exact: true })
    .click();
  await page.getByLabel("Cari ruangan").fill("ruang-yang-tidak-ada");
  await expect(
    page.getByText("Ruangan tidak ditemukan", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Cari ruangan").fill("");
  await accessible(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `${evidence}/rooms-mobile-360.png`,
    fullPage: true,
  });
  await page
    .getByRole("link", { name: "Lihat jadwal & pesan" })
    .first()
    .click();
  await expect(page.getByLabel("Keperluan")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await accessible(page);
  await page.screenshot({
    path: `${evidence}/room-detail-mobile-360.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/app/rooms");
  await expect(page.getByLabel("Cari ruangan")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `${evidence}/rooms-tablet-768.png`,
    fullPage: true,
  });
  await page.goto("/app/rooms/missing");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("button", { name: "Coba lagi" })).toBeVisible();
  await page.goto("/app/system");
  await expect(
    page.getByRole("heading", { name: "Akses terbatas" }),
  ).toBeVisible();
  await logout(page);
  await page.goto("/app");
  await expect(page).toHaveURL(/login/);
});
