# CampusCloud

**One Campus. One Connected Platform.**

CampusCloud is an open-source campus operations platform for room reservations, attendance, facility reports, campus events, and room-condition monitoring. It is built as an academic prototype with a domain-driven backend, a responsive React interface, and an Indonesian-language UI with Western Indonesia Time (WIB) scheduling.

[Live Demo](https://campuscloud-web-20261130.vercel.app/login) · [Motion Film](https://campuscloud-film-20261130.vercel.app) · [Architecture](docs/ARCHITECTURE.md) · [MIT License](LICENSE)

> CampusCloud is an independent academic prototype. Universitas Syiah Kuala is used as contextual example only; there is no official affiliation or integration with university systems. All demo identities, rooms, reports, and readings are synthetic.

## Live Demo

**Open the public demo:** <https://campuscloud-web-20261130.vercel.app/login>

No registration, email, or password is required. Choose any role card to enter the workspace:

| Role | Demo profile | What you can try |
|---|---|---|
| Student | Ayu Pratama, Rizki Fadli | Browse rooms, request bookings, cancel your own requests, check in with a lecturer token, report facility issues, register for events |
| Lecturer | Dr. Nadia Rahman | Open and close attendance sessions, display a rotating QR token, review the roster, submit reasoned attendance corrections, export CSV |
| Administrator | Sarah Putri | Approve or reject booking requests, triage facility reports, manage devices and events, view participants, inspect the audit trail and system status |

The shared preview stores data in a server-side PostgreSQL database. Changes made from one browser or device become visible to other active sessions through automatic polling about every five seconds, and data persists across refreshes and sign-outs.

**Demo scope:** this preview is intentionally open. Any visitor can select the Administrator role and change the shared sample dataset. Use synthetic names, text, and photos only. The preview runs on Vercel with Neon PostgreSQL; **AWS services are not connected in the live preview** and are shown as simulations in the system view.

## Screenshots

| Public landing page | Role selection without credentials |
|---|---|
| ![CampusCloud landing page](docs/evidence/shared-preview/landing-desktop.png) | ![CampusCloud role selection](docs/evidence/shared-preview/login-desktop.png) |

| Student dashboard | Administrator booking approvals |
|---|---|
| ![Student dashboard](docs/evidence/shared-preview/student-dashboard-desktop.png) | ![Administrator booking management](docs/evidence/shared-preview/admin-bookings-desktop.png) |

| Lecturer attendance session | Facility report and private attachment |
|---|---|
| ![Lecturer attendance session](docs/evidence/shared-preview/lecturer-attendance-desktop.png) | ![Facility report detail](docs/evidence/shared-preview/facility-ticket-desktop.png) |

| Event registration | IoT room monitoring |
|---|---|
| ![Campus event detail](docs/evidence/shared-preview/event-detail-desktop.png) | ![IoT monitoring dashboard](docs/evidence/shared-preview/monitoring-desktop.png) |

<p align="left">
  <img src="docs/evidence/shared-preview/rooms-mobile-360.png" width="240" alt="Room directory on a 360 pixel mobile viewport">
  <br>
  <sub>Responsive room directory at a 360 px viewport.</sub>
</p>

## Features

- **Conflict-free room booking** — Pending requests do not lock a room. Approval atomically claims every 30-minute slot in a transaction, so overlapping approvals cannot both succeed. Supports 30–240 minute durations, 08:00–18:00 WIB operating hours, idempotency keys, rejection reasons, cancellation, and CSV export.
- **Short-lived attendance verification** — Lecturers open a course session and issue a rotating token (60-second lifetime) with QR display and manual entry. Students check in from an enrolled account; duplicate check-ins are rejected. Lecturers can review the roster, apply corrections with a reason, and export records.
- **Facility reporting workflow** — Students create reports with category, severity, location, and description; administrators triage them through a status workflow with a complete history timeline. JPG/PNG attachments are validated and stored as private objects with owner-scoped downloads.
- **Campus events** — Administrators create, edit, publish, and inspect events. Capacity is enforced transactionally during registration; students can register and cancel; participant lists can be exported as CSV.
- **Room-condition monitoring** — Temperature, humidity, and PIR motion telemetry with recorded/received timestamps, freshness states, and gap-aware charts. A simulator supports normal, high-temperature, no-motion, and invalid payload patterns. PIR detects motion only and does not prove room occupancy or absence.
- **Role-aware dashboards and notifications** — Each role sees its own summary, unread notifications, and permitted actions. Administrators have an audit trail, device controls, outbox simulation, and a service-status view that distinguishes configured, simulated, and verified resources.
- **Localization and accessibility** — Indonesian interface, WIB display with UTC storage, semantic controls, visible focus states, keyboard-operable dialogs, reduced-motion support, and scroll-contained mobile tables.

Detailed business rules are documented in [`CAMPUSCLOUD_BUSINESS_BIBLE.md`](CAMPUSCLOUD_BUSINESS_BIBLE.md) and [`CAMPUSCLOUD_MEGA_PROMPT.md`](CAMPUSCLOUD_MEGA_PROMPT.md).

## Architecture

```text
apps/web          React UI, routing, data fetching, camera scanner, charts
apps/api          Express application, domain services, auth, storage adapters, seeds
packages/shared   Shared TypeScript models, Zod schemas, booking rules, labels
infrastructure    AWS SAM templates, IoT policy/rule, EC2/Nginx, Vercel config
simulator         MQTT telemetry publisher
video             Motion-film source, render pipeline, and static player
docs              Architecture, AWS evidence, security, testing, deployment records
```

The backend is organized around explicit domain services for bookings, attendance, events, telemetry, notifications, and facility tickets. These services depend on small storage interfaces:

- **Relational store** — SQLite for local development and a bounded PostgreSQL store for the public Vercel preview, preserving conditional writes, version checks, atomic transactions, and keyed pagination.
- **Blob store** — Local private files for development, PostgreSQL-backed blobs for the preview, and S3 adapter support for AWS mode.
- **Identity** — Synthetic local accounts for local/demo modes; AWS mode defines Cognito OAuth2 PKCE with signed JWT verification and server-side role/ownership checks.

AWS adapters and SAM templates cover nine services: Cognito, API Gateway, Lambda, DynamoDB, S3, SNS, IoT Core, CloudWatch, and EC2. **They are prepared but not provisioned or verified in this repository's current deployment** (`0/9` verified); the live preview explicitly reports `awsConnected: false`. See [AWS evidence](docs/AWS_EVIDENCE.md) and [AWS setup](docs/AWS_SETUP.md).

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, TanStack Query, Recharts, Lucide icons, ZXing browser scanner |
| Backend | Node.js 24, Express 5, Zod, JOSE, Sharp |
| Data | SQLite (local), Neon serverless PostgreSQL (public preview), DynamoDB and S3 adapters (AWS mode) |
| AWS target | Cognito, API Gateway, Lambda, DynamoDB, S3, SNS, IoT Core, CloudWatch, EC2 |
| Testing | Vitest, Playwright, axe-core |
| Delivery | Vercel static hosting and functions, Vercel-managed Neon integration, GitHub Actions workflow template |

## Local Development

**Requirements:** Node.js 24.14 or newer, npm, and a Linux, macOS, or Windows environment with Node's built-in SQLite support.

```bash
npm ci
cp .env.example .env
npm run dev
```

Open **<http://127.0.0.1:5173>**. The local API runs at `http://127.0.0.1:4000/v1`. Use `127.0.0.1` consistently so origins match.

On `/login`, select **Mahasiswa**, **Dosen**, or **Admin**. Local mode uses synthetic accounts and does not require an AWS account. Data is created only when the database is empty and is stored under `.local/`:

- `.local/campuscloud.sqlite`
- `.local/attachments/`
- `.local/signing-secret`

These files are git-ignored. To reset only a local dataset, stop the server first and run:

```bash
npm run reset:local -- --confirm-local-reset
```

Useful commands:

```bash
npm run seed:local        # Seed local data if needed
npm run iot:simulate -- --count 2 --interval 1 --pattern normal
npm run outbox:process    # Process the local simulated outbox
npm run test              # Unit and adapter tests
npm run test:integration  # Domain/store integration tests
npm run test:e2e          # Browser journeys (uses isolated ports and data)
npm run typecheck
npm run lint
npm run build
npm run test:smoke
npm run infra:validate
npm run api:validate
npm run artifacts:validate
```

`npm run test:e2e` requires Google Chrome and uses isolated ports `4101` and `5199` with temporary data; it does not touch `.local`. `npm run test:smoke` requires a completed `npm run build`.

## Verification

The repository includes local verification evidence and automated browser checks:

- **20** unit and adapter tests, **28** integration tests, and **6** end-to-end browser journeys.
- Typecheck, ESLint, production build, local smoke/restart checks, infrastructure template validation, OpenAPI drift checks, and artifact checks.
- A shared-preview check using **four independent browser contexts** covering role sign-in, booking request → admin approval, lecturer token → student check-in, duplicate rejection, facility upload/download, event registration and CSV export, sensor simulation, logout, mobile width, and selected WCAG automated checks.

Evidence and reproduction notes are available in [TEST_REPORT.md](docs/TEST_REPORT.md), [FRONTEND_DEPLOYMENT.md](docs/FRONTEND_DEPLOYMENT.md), and [`docs/evidence/`](docs/evidence/).

## Deployment Notes

- **Public preview:** the deployed Vercel project serves a Vite build from `apps/web` and bundles the API function from `apps/api`. PostgreSQL backs the data, with `CAMPUSCLOUD_MODE=shared-demo` and a server-only database connection configured in the hosting environment. Run `npm run build:preview` to reproduce the frontend/function build locally.
- **Local mode:** SQLite and local synthetic accounts; no cloud credentials required.
- **AWS mode:** adapters, SAM templates, and IAM policies are included for future deployment. They have not been provisioned in this repository's current deployment. Never commit environment files, database URLs, signing secrets, or cloud credentials; `.env.example` contains placeholders only.

Security and responsible-use notes are documented in [SECURITY.md](docs/SECURITY.md). The public preview is a demonstration environment: do not enter personal, confidential, or production data, and do not reuse demo identities for real authentication.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [AWS setup](docs/AWS_SETUP.md) and [AWS evidence matrix](docs/AWS_EVIDENCE.md)
- [Security](docs/SECURITY.md) and [cost/cleanup](docs/COST_AND_CLEANUP.md)
- [Testing report](docs/TEST_REPORT.md)
- [Frontend deployment and shared preview](docs/FRONTEND_DEPLOYMENT.md)
- [Demo script](docs/DEMO_SCRIPT.md)
- [Progress and backlog](docs/PROGRESS.md)
- [Video and motion-film source](video/README.md)
- [OpenAPI specification](docs/openapi.yaml)

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 CampusCloud Contributors.
