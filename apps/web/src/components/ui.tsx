import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  X,
  MapPin,
} from "lucide-react";
import { Link } from "react-router-dom";
import { labels, type Room } from "@campuscloud/shared";
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-title">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="caption muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className={`status status-${value.toLowerCase()}`}>
      <span aria-hidden="true" className="status-dot" />
      {labels[value] ?? value}
    </span>
  );
}
export function Notice({
  error,
  success,
}: {
  error?: Error | null;
  success?: string | null;
}) {
  return (
    <>
      {error && (
        <div className="notice error" role="alert">
          <AlertCircle size={18} />
          <span>{error.message}</span>
        </div>
      )}
      {success && (
        <div className="notice success" role="status">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}
    </>
  );
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <Loader2 className="spin" size={24} />
      <span>Memuat data kampus…</span>
    </div>
  );
}
export function Empty({
  title = "Belum ada data",
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-mark" aria-hidden="true">
        —
      </span>
      <strong>{title}</strong>
      {children && <p className="muted">{children}</p>}
    </div>
  );
}
export function QueryState({
  loading,
  error,
  retry,
  children,
}: {
  loading: boolean;
  error: Error | null;
  retry?: () => void;
  children: ReactNode;
}) {
  if (loading) return <Loading />;
  if (error)
    return (
      <div>
        <Notice error={error} />
        {retry && (
          <button className="button secondary" onClick={retry}>
            Coba lagi
          </button>
        )}
      </div>
    );
  return children;
}
export function Submit({
  pending,
  children,
}: {
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <button className="button" type="submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="spin" size={16} />
          Memproses…
        </>
      ) : (
        children
      )}
    </button>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}
export function Form({
  children,
  onSubmit,
  className = "",
}: {
  children: ReactNode;
  onSubmit: (data: FormData) => void;
  className?: string;
}) {
  return (
    <form
      className={`form-stack ${className}`}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        onSubmit(new FormData(e.currentTarget));
      }}
    >
      {children}
    </form>
  );
}
export function ActionDialog({
  title,
  description,
  requireReason = false,
  confirmLabel,
  onConfirm,
  onClose,
  pending,
  error,
}: {
  title: string;
  description: string;
  requireReason?: boolean;
  confirmLabel: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
  pending: boolean;
  error?: Error | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [reason, setReason] = useState("");
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => {
      d?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="panel-heading">
        <h2>{title}</h2>
        <button
          className="icon-button"
          aria-label="Tutup dialog"
          disabled={pending}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <p className="muted">{description}</p>
      <Form onSubmit={() => onConfirm(reason)}>
        {requireReason && (
          <Field label="Alasan">
            <textarea
              required
              minLength={5}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        )}
        <Notice error={error} />
        <div className="actions">
          <button
            type="button"
            className="button secondary"
            disabled={pending}
            onClick={onClose}
          >
            Kembali
          </button>
          <Submit pending={pending}>{confirmLabel}</Submit>
        </div>
      </Form>
    </dialog>
  );
}
export function RoomPlan({ variant = 0 }: { variant?: number }) {
  return (
    <svg
      className="room-plan"
      viewBox="0 0 360 180"
      role="img"
      aria-label="Ilustrasi denah ruangan, bukan peta aktual"
    >
      <defs>
        <pattern
          id={`grid-${variant}`}
          width="20"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="currentColor"
            strokeOpacity=".12"
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="360" height="180" fill={`url(#grid-${variant})`} />
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M70 32h220v116H180m-40 0H70V32" />
        <path d="M140 148v-34q40 0 40 34" strokeDasharray="3 3" />
        <rect x="141" y="44" width="78" height="5" rx="2" />
        {[0, 1, 2].flatMap((y) =>
          [0, 1, 2, 3].map((x) => (
            <g key={`${x}-${y}`}>
              <rect
                x={92 + x * 46}
                y={66 + y * 23}
                width="27"
                height="13"
                rx="2"
                fill="currentColor"
                fillOpacity=".07"
              />
              <path d={`M${100 + x * 46} ${82 + y * 23}h12`} strokeWidth="3" />
            </g>
          )),
        )}
      </g>
      <text x="18" y="164" fontSize="9" fill="currentColor" letterSpacing="2">
        CAMPUS / SPACE STUDY 0{variant + 1}
      </text>
    </svg>
  );
}
export function RoomCard({ room, index }: { room: Room; index: number }) {
  return (
    <article className="room-card">
      <Link
        to={`/app/rooms/${room.id}`}
        className={`room-art art-${index % 3}`}
        aria-label={`Lihat ${room.label}`}
      >
        <RoomPlan variant={index} />
        <span className="room-code">{room.code}</span>
      </Link>
      <div className="room-content">
        <div className="row between">
          <span className="eyebrow">{room.category}</span>
          <span className="caption muted">{room.capacity} orang</span>
        </div>
        <h2>
          <Link to={`/app/rooms/${room.id}`}>{room.label}</Link>
        </h2>
        <p className="caption muted">
          <MapPin size={13} />
          {room.building} · {room.floor}
        </p>
        <div className="features">
          {room.features.slice(0, 3).map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
        <Link className="text-link" to={`/app/rooms/${room.id}`}>
          Lihat jadwal & pesan <ArrowRight size={15} />
        </Link>
      </div>
    </article>
  );
}
export function saveCsv(
  name: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const escape = (v: string | number) =>
    `"${String(v)
      .replace(/^[=+\-@]/, "'$&")
      .replaceAll('"', '""')}"`;
  const blob = new Blob(
    [
      "\ufeff" +
        [headers, ...rows].map((r) => r.map(escape).join(",")).join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
