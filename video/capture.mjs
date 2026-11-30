import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, 'video/assets');
const data = await mkdtemp('/tmp/opencode/campuscloud-motion-');
const apiOrigin = 'http://127.0.0.1:4104';
const webOrigin = 'http://127.0.0.1:5204';
const processes = [];
const manifest = [];
let browser;

function launch(args, env) {
  const child = spawn(process.execPath, args, {
    cwd: root, stdio: 'ignore', env: { ...process.env, ...env },
  });
  processes.push(child);
  return child;
}
async function ready(url) {
  for (let i = 0; i < 100; i++) {
    if (processes.some((child) => child.exitCode !== null)) throw new Error('A capture server exited.');
    try { if ((await fetch(url)).ok) return; } catch { /* Wait for our own child server. */ }
    await pause(250);
  }
  throw new Error('Isolated video capture server did not become ready.');
}
async function login(page, role) {
  await page.goto(`${webOrigin}/login`);
  await page.getByRole('button', { name: role }).click();
  await page.getByRole('heading', { name: /Selamat datang/ }).waitFor();
}
async function logout(page) {
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await page.waitForURL('**/login');
}
async function capture(page, name, options = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(output, `${name}.png`), fullPage: true, animations: 'disabled', ...options });
  manifest.push({ file: `${name}.png`, path: new URL(page.url()).pathname, viewport: page.viewportSize(), environment: 'local/synthetic', activeQrRedacted: name.includes('attendance') });
  console.log(`Captured ${name}`);
}

try {
  await mkdir(output, { recursive: true });
  launch(['--import', 'tsx', 'apps/api/src/local.ts'], {
    PORT: '4104', WEB_ORIGIN: webOrigin, LOCAL_DATA_DIR: data, CAMPUSCLOUD_MODE: 'local',
  });
  launch(['node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts', '--host', '127.0.0.1'], {
    WEB_PORT: '5204', API_PROXY: apiOrigin, VITE_CAMPUSCLOUD_MODE: 'local',
  });
  await Promise.all([ready(`${apiOrigin}/v1/health`), ready(webOrigin)]);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await login(page, 'Mahasiswa');
  await page.getByText('Agenda reservasi', { exact: true }).waitFor();
  await capture(page, 'dashboard');
  await page.goto(`${webOrigin}/app/rooms`);
  await page.getByRole('link', { name: 'Lihat jadwal & pesan' }).first().waitFor();
  await capture(page, 'rooms');
  await page.goto(`${webOrigin}/app/rooms/lab-iot`);
  await page.getByLabel('Keperluan').fill('Diskusi proyek Internet of Things');
  await page.getByLabel('Mulai (WIB)').selectOption('15:00');
  await page.getByLabel('Selesai (WIB)').selectOption('16:00');
  await page.getByLabel('Jumlah peserta').fill('8');
  await capture(page, 'booking-form');
  await page.getByRole('button', { name: 'Kirim permintaan', exact: true }).click();
  const request = page.getByRole('row').filter({ hasText: 'Diskusi proyek Internet of Things' });
  await request.getByText('Menunggu persetujuan', { exact: true }).waitFor();
  await capture(page, 'booking-pending');
  await logout(page);
  await login(page, 'Admin');
  await page.goto(`${webOrigin}/app/bookings`);
  const approval = page.getByRole('row').filter({ hasText: 'Diskusi proyek Internet of Things' });
  await approval.getByRole('button', { name: 'Setujui', exact: true }).click();
  await page.getByRole('button', { name: 'Ya, setujui', exact: true }).click();
  await approval.getByText('Disetujui', { exact: true }).waitFor();
  await capture(page, 'booking-approved');
  await logout(page);

  await login(page, 'Dosen');
  await page.goto(`${webOrigin}/app/attendance`);
  await page.getByLabel('Mata kuliah').selectOption('course-iot');
  await page.getByRole('button', { name: 'Buka sesi & buat QR', exact: true }).click();
  const qr = page.getByAltText('QR untuk check-in sesi aktif');
  await qr.waitFor();
  await page.getByText('Lihat token untuk disalin manual', { exact: true }).click();
  const token = await page.getByLabel('Token QR aktif').inputValue();
  await page.getByText('Lihat token untuk disalin manual', { exact: true }).click();
  await capture(page, 'attendance-session', { mask: [qr], maskColor: '#102844' });
  await logout(page);
  await login(page, 'Mahasiswa');
  await page.goto(`${webOrigin}/app/attendance`);
  await page.getByLabel('Token sesi aktif').fill(token);
  await page.getByRole('button', { name: 'Konfirmasi kehadiran', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'berhasil dicatat' }).waitFor();
  await page.getByLabel('Token sesi aktif').fill('');
  await capture(page, 'attendance-success');

  await page.goto(`${webOrigin}/app/facilities`);
  await page.getByRole('button', { name: 'Buat laporan', exact: true }).click();
  await page.getByLabel('Lokasi ruangan').selectOption('lab-iot');
  await page.getByLabel('Judul laporan').fill('Koneksi Wi-Fi tidak stabil');
  await page.getByLabel('Deskripsi masalah').fill('Laporan sintetis: koneksi Wi-Fi ruangan terputus saat kegiatan praktikum.');
  await page.getByRole('button', { name: 'Simpan laporan', exact: true }).click();
  await page.getByRole('heading', { name: 'Koneksi Wi-Fi tidak stabil', exact: true }).waitFor();
  const ticketPath = new URL(page.url()).pathname;
  const fixture = await sharp({ create: { width: 600, height: 360, channels: 3, background: '#102844' } }).png().toBuffer();
  await page.getByLabel('Tambahkan foto').setInputFiles({ name: 'ilustrasi-sintetis.png', mimeType: 'image/png', buffer: fixture });
  await page.getByRole('button', { name: 'Unggah foto', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Lampiran privat berhasil' }).waitFor();
  await logout(page);
  await login(page, 'Admin');
  await page.goto(`${webOrigin}${ticketPath}`);
  await page.getByRole('button', { name: 'Ubah ke Ditangani', exact: true }).click();
  await page.getByLabel('Alasan', { exact: true }).fill('Tim fasilitas sintetis sedang memeriksa koneksi ruangan.');
  await page.getByRole('button', { name: 'Simpan status', exact: true }).click();
  await page.locator('.timeline').getByText('Tim fasilitas sintetis sedang memeriksa koneksi ruangan.', { exact: true }).waitFor();
  await capture(page, 'facilities');

  await page.goto(`${webOrigin}/app/iot`);
  await page.getByRole('button', { name: 'Normal', exact: true }).click();
  await page.getByRole('status').filter({ hasText: 'Satu sampel sintetis' }).waitFor();
  await page.locator('.recharts-surface').first().waitFor();
  await capture(page, 'monitoring');
  await page.goto(`${webOrigin}/app/system`);
  await page.locator('.service-card').first().waitFor();
  await capture(page, 'system');
  await logout(page);
  await login(page, 'Mahasiswa');
  await page.goto(`${webOrigin}/app/events`);
  await page.getByRole('article').first().getByRole('link').first().click();
  await page.getByRole('heading', { name: 'Informasi kegiatan', exact: true }).waitFor();
  await capture(page, 'events');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${webOrigin}/app/rooms`);
  await page.getByRole('link', { name: 'Lihat jadwal & pesan' }).first().waitFor();
  await capture(page, 'mobile-rooms', { fullPage: false });
  await page.goto(`${webOrigin}/app/rooms/lab-iot`);
  await page.getByLabel('Keperluan').waitFor();
  await capture(page, 'mobile-booking');
  await writeFile(join(output, 'manifest.json'), `${JSON.stringify({ capturedAt: new Date().toISOString(), note: 'Actual local application screenshots; synthetic data; isolated temporary SQLite; no cloud calls; no token retained.', screenshots: manifest }, null, 2)}\n`);
  console.log(`PASS: ${manifest.length} actual application views captured with isolated data.`);
} finally {
  if (browser) await browser.close();
  await Promise.all(processes.map((child) => new Promise((done) => {
    if (child.exitCode !== null) return done();
    child.once('exit', done);
    child.kill('SIGTERM');
    const timeout = setTimeout(() => { child.kill('SIGKILL'); done(); }, 3000);
    timeout.unref();
  })));
  await rm(data, { recursive: true, force: true });
}
