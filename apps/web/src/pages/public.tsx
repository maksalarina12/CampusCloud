import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Radio,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Brand } from "../components/shell";
import { RoomPlan, Notice, Loading } from "../components/ui";
import { useAuth } from "../lib/auth";
import { LOCAL, FRONTEND_PREVIEW, SHARED_DEMO } from "../lib/api";
import { signIn, completeSignIn } from "../lib/cognito";
import { lazy, Suspense } from "react";
const LocalAccounts =
  import.meta.env.VITE_CAMPUSCLOUD_MODE !== "aws" &&
  import.meta.env.VITE_FRONTEND_PREVIEW !== "true"
    ? lazy(() => import("./local-login"))
    : null;
export function Landing() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav aria-label="Navigasi publik">
          <a href="#workflow">Cara kerja</a>
          <a href="#architecture">Arsitektur</a>
          <Link className="button secondary" to="/login">
            {FRONTEND_PREVIEW ? "Status workspace" : "Masuk ke workspace"}{" "}
            <ArrowUpRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <section className="landing-hero">
          <div>
            <p className="eyebrow">
              <span className="signal-dot" /> SMART CAMPUS SERVICE /{" "}
              {SHARED_DEMO
                ? "DEMO BERSAMA"
                : FRONTEND_PREVIEW
                  ? "PREVIEW WEB"
                  : "PROTOTIPE AKADEMIK"}
            </p>
            <h1>
              Ruang untuk belajar.
              <br />
              <span>Sistem yang terhubung.</span>
            </h1>
            <p className="hero-copy">
              Dari reservasi laboratorium hingga kondisi ruangan. Kelola
              aktivitas kampus dengan jadwal yang jelas dan informasi yang bisa
              dipercaya.
            </p>
            <Link className="button" to="/login">
              {FRONTEND_PREVIEW ? "Lihat status workspace" : "Buka CampusCloud"}{" "}
              <ArrowRight size={18} />
            </Link>
            <p className="caption muted">
              {SHARED_DEMO
                ? "Pilih peran langsung · Tanpa pendaftaran · Data demo bersama"
                : FRONTEND_PREVIEW
                  ? "Preview frontend · Backend AWS belum terhubung · Login belum aktif"
                  : LOCAL
                    ? "Coba dengan akun sintetis · Tidak membutuhkan akun AWS"
                    : "Masuk aman menggunakan identitas Amazon Cognito"}
            </p>
            <div className="hero-footnote">
              TEKNIK KOMPUTER <span>/</span> UNIVERSITAS SYIAH KUALA
              <br />
              <small>
                Konteks contoh akademik, bukan kerja sama resmi institusi.
              </small>
            </div>
          </div>
          <div className="hero-workspace">
            <div className="preview-top">
              <span className="signal-dot" /> RUANG & AKTIVITAS
              <span>ILUSTRASI ALUR</span>
            </div>
            <RoomPlan variant={8} />
            <div className="preview-room">
              <div>
                <p className="eyebrow">TK · 201 / LANTAI 2</p>
                <h2>Laboratorium IoT</h2>
              </div>
              <span className="status">Contoh jadwal</span>
            </div>
            <div className="preview-schedule">
              <div className="schedule-axis">
                08:00 <span>10:00</span>
                <span>12:00</span>
                <span>14:00</span>
              </div>
              <div className="preview-slots">
                <span />
                <span className="booked">Praktikum</span>
                <span />
                <span className="selected">Pilihan Anda</span>
              </div>
            </div>
            <div className="preview-caption">
              <ShieldCheck size={18} />
              <span>Pilih jadwal → ajukan → persetujuan admin</span>
            </div>
          </div>
        </section>
        <section id="workflow" className="landing-workflow">
          <p className="eyebrow">SATU ALUR YANG SALING TERHUBUNG</p>
          <div>
            <article>
              <span className="step-number">01</span>
              <CalendarDays />
              <h2>Temukan & reservasi</h2>
              <p>
                Periksa kapasitas, fasilitas, dan jadwal. Setiap slot yang
                disetujui terlindungi dari bentrok.
              </p>
            </article>
            <article>
              <span className="step-number">02</span>
              <ClipboardCheck />
              <h2>Hadir & beraktivitas</h2>
              <p>
                Absensi QR berumur pendek, riwayat pribadi, dan pelaporan
                fasilitas dalam satu tempat.
              </p>
            </article>
            <article>
              <span className="step-number">03</span>
              <Radio />
              <h2>Pantau & tindak lanjuti</h2>
              <p>
                Telemetry dengan waktu pembaruan yang jelas. Sensor gerak bukan
                bukti ruangan kosong.
              </p>
            </article>
          </div>
        </section>
        <section className="architecture-preview" id="architecture">
          <div>
            <p className="eyebrow">DIRANCANG UNTUK AWS</p>
            <h2>
              Satu platform.
              <br />
              Sembilan tanggung jawab layanan.
            </h2>
            <p>
              {SHARED_DEMO
                ? "Preview bersama di Vercel dengan database PostgreSQL. Reservasi, approval, absensi, laporan, dan kegiatan dapat dicoba antarperangkat. AWS belum terhubung; seluruh data dan identitas demo bersifat sintetis."
                : FRONTEND_PREVIEW
                  ? "Frontend ini sudah online di Vercel. Backend AWS belum diprovisikan; 0 dari 9 layanan terverifikasi. Login, reservasi, dan transaksi online belum aktif."
                  : "Demo lokal persisten tersedia. Status AWS harus dibuktikan melalui pengujian setiap layanan setelah deployment disetujui."}
            </p>
          </div>
          <div className="architecture-flow">
            <span>EC2 / Nginx</span>
            <ArrowRight />
            <span>API Gateway + Cognito</span>
            <ArrowRight />
            <span>Lambda</span>
            <div className="architecture-bottom">
              DynamoDB · Private S3 · SNS
              <br />
              IoT Core → Lambda · CloudWatch
            </div>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <Brand />
        <p>One Campus. One Connected Platform.</p>
        <span>Data sintetis · Prototipe perkuliahan</span>
      </footer>
    </div>
  );
}
export function Login() {
  const { user } = useAuth(),
    [error, setError] = useState<Error | null>(null);
  if (user) return <Navigate to="/app" replace />;
  return (
    <div className="login-page">
      <div className="login-story">
        <Brand />
        <div>
          <p className="eyebrow">WORKSPACE KAMPUS</p>
          <h1>
            Aktivitas kampus,
            <br />
            lebih terorganisasi.
          </h1>
          <p>
            Jadwal yang tidak bertabrakan. Kehadiran yang tercatat. Fasilitas
            yang terpantau.
          </p>
          <RoomPlan variant={7} />
        </div>
        <small>
          Prototipe akademik · Semua identitas demo bersifat sintetis.
        </small>
      </div>
      <main className="login-form">
        <Link className="text-link" to="/">
          ← Kembali ke beranda
        </Link>
        <div>
          <span className="login-tag">
            {SHARED_DEMO
              ? "DEMO BERSAMA"
              : FRONTEND_PREVIEW
                ? "PREVIEW FRONTEND"
                : LOCAL
                  ? "LOCAL DEMO"
                  : "AWS SIGN IN"}
          </span>
          <h1>{FRONTEND_PREVIEW ? "Web siap ditinjau." : "Selamat datang."}</h1>
          <p className="muted">
            {SHARED_DEMO
              ? "Pilih peran untuk langsung mencoba. Tidak perlu email, password, atau pendaftaran. Perubahan tersimpan bersama dan diperbarui otomatis sekitar 5 detik."
              : FRONTEND_PREVIEW
                ? "Backend AWS belum terhubung. Login dan transaksi belum tersedia pada preview web ini."
                : LOCAL
                  ? "Pilih akun demo untuk menjelajahi alur sesuai peran."
                  : "Gunakan identitas kampus yang telah diprovisikan administrator."}
          </p>
          <Notice error={error} />
          {FRONTEND_PREVIEW ? (
            <>
              <div className="notice info" role="status">
                <ShieldCheck size={18} />
                <span>Integrasi AWS: 0 dari 9 layanan terverifikasi.</span>
              </div>
              <a
                className="button"
                href="https://campuscloud-film-20261130.vercel.app"
              >
                Tonton alur demo aplikasi <ArrowUpRight size={18} />
              </a>
            </>
          ) : LocalAccounts && LOCAL ? (
            <Suspense fallback={<Loading />}>
              <LocalAccounts />
            </Suspense>
          ) : (
            <button className="button" onClick={() => signIn().catch(setError)}>
              Masuk dengan Cognito <ArrowRight size={18} />
            </button>
          )}
          <p className="login-disclaimer">
            {SHARED_DEMO
              ? "Demo publik: semua pengunjung dapat masuk sebagai Admin dan mengubah data contoh bersama. Gunakan nama, keterangan, dan foto sintetis saja. AWS belum terhubung; email dan sensor disimulasikan."
              : FRONTEND_PREVIEW
                ? "Video memperlihatkan aplikasi lokal dengan data sintetis. Tidak ada formulir password atau koneksi akun AWS pada halaman preview ini."
                : LOCAL
                  ? "Identitas ditandatangani dan kedaluwarsa otomatis. Hak akses tetap diperiksa server pada setiap permintaan. Tidak ada email sungguhan yang dikirim."
                  : "Authorization Code + PKCE. Tidak ada client secret di browser."}
          </p>
        </div>
        <span className="caption muted">
          CampusCloud / Universitas Syiah Kuala — konteks akademik
        </span>
      </main>
    </div>
  );
}
export function AuthCallback() {
  const started = useRef(false),
    { login } = useAuth(),
    navigate = useNavigate(),
    [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (FRONTEND_PREVIEW) {
      navigate("/login", { replace: true });
      return;
    }
    if (started.current) return;
    started.current = true;
    completeSignIn()
      .then(({ token, user }) => {
        login(token, user);
        navigate("/app", { replace: true });
      })
      .catch(setError);
  }, [login, navigate]);
  return (
    <div className="callback">
      <h1>Menyelesaikan login…</h1>
      {error ? (
        <>
          <Notice error={error} />
          <Link to="/login">Ulangi login</Link>
        </>
      ) : (
        <Loading />
      )}
    </div>
  );
}
