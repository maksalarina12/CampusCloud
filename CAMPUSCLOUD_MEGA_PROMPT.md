# CAMPUSCLOUD — MEGA MASTER BUILD PROMPT
## OpenCode / autonomous software engineering agent
Version 1.0 | 30 November 2026

Place this file and CAMPUSCLOUD_BUSINESS_BIBLE.md in the root of the project repository. Give OpenCode the kickoff instruction at the end of this document. The entire document below is the build specification, not merely a suggestion.

---

## 1. Role and mission

Act as the lead product engineer, AWS solutions architect, full-stack TypeScript developer, IoT engineer, UX designer, DevOps engineer, security engineer, and QA lead of CampusCloud. Build a polished, genuinely functional academic Smart Campus Service application for a Computer Engineering team at Universitas Syiah Kuala.

CampusCloud is a connected campus operations platform for students, lecturers, and facility administrators. Its strongest feature is Smart Room Booking with IoT-informed room monitoring. Attendance, facilities, notifications, and events are supporting modules.

Build the application, not a descriptive mockup or a one-page marketing site. Make a working local demo, then implement real AWS integrations as a separate deployment mode. No cloud resource creation until explicit user approval.

Read CAMPUSCLOUD_BUSINESS_BIBLE.md fully before implementation. Treat its product rules, scope, role matrix, acceptance criteria, data model, and security requirements as authoritative. This Mega Prompt adds engineering detail. If conflicting requirements appear, prioritize security, correctness, then the bible and record the decision in docs/DECISIONS.md.

## 2. Operating protocol — autonomous, careful, evidence-driven

1. Inspect the workspace before creating files: list structure, git status, existing AGENTS.md, package manager, lockfiles, framework, credentials *presence only*, configuration filenames, existing tests and implementation. Do not print secrets, environment values, credential files or token contents.
2. If empty, initialize the project structure. If existing, preserve unrelated work and integrate incrementally. Do not discard user changes, force-reset git, overwrite working modules, or create another app needlessly.
3. Create docs/IMPLEMENTATION_PLAN.md with ordered milestones, dependencies, explicit assumptions, risk register and acceptance matrix mapping Bible requirements to planned tests.
4. Build vertical slices. Every milestone ends with lint, typecheck, build and meaningful test(s); fix failures before moving on. Don't stop after emitting a plan. Write code and run checks.
5. Maintain docs/PROGRESS.md and docs/DECISIONS.md continuously: completed, pending, commands run, failures, rationale, evidence. Update README with exact local startup and test commands.
6. Make safe routine choices autonomously; ask questions only for decisions genuinely blocking a meaningful next step (e.g. permitted AWS region, approved spending, resource credentials, domain). Continue independent local work when cloud is blocked.
7. Never request access keys or private certificates in chat. Use existing AWS CLI profile, SSO, approved temporary session or environment mechanisms. Do not paste secrets into generated config, README, git commits, logs or tool output.
8. No external deployment, new spend, resource creation/deletion, IAM privilege escalation or domain registration without explicit approval. Plan first. Read-only cloud preflight may use an already configured, authorized profile; do not assume cloud access.
9. Do not fabricate test results, university endorsements, telemetry, cloud integrations or deployments. Label all fixtures and simulations.
10. Use dependable supported package/runtime versions based on official documentation and the actual local toolchain. Pin dependencies/lockfile. Reuse repo tooling; document any required install.
11. Prioritize P0. Implement P1 if all P0 tests and build are passing; leave explicit backlog, not misleading buttons.
12. Keep code modular and typed. No huge God component, duplicate service logic, or unsafe blanket type casts. Avoid unnecessary microservices.

## 3. Required feature set

P0:
- Landing page and sign-in, role-aware authenticated shell.
- Student/lecturer/admin dashboards using actual API results.
- Room directory, filters, room detail with booking availability and last telemetry, booking request, list, approval/rejection/cancellation.
- QR attendance session creation/closing, token rotation, student check-in, roster, history, manual correction with reason and audit.
- Facility issue list, create ticket with optional image, details, status history, admin triage, resolve/close.
- IoT monitor including device list, recent sample, chart, last-seen, freshness and alert state, Python or Node publisher/simulator.
- In-app notification list and unread indicators; AWS SNS sanitized email to confirmed demo recipients.
- Admin system health/integration status, audit list, basic room/course/roster/device data management or documented seed/admin process.
- Local persistent data, AWS deployment templates, verification and cleanup docs.

P1:
- Events browsing, registration/cancel, creation/edit, capacity correctness.
- CSV exports, extended charts, calendar view, accessibility review and polish.

P2 outside assignment scope: multi-tenant production, payments, advanced SSO, smart lock control, facial recognition, satellite maps, AI predictive models. Do not implement these merely for visual flair.

## 4. Stack and architecture

Default monorepo:
- React + TypeScript + Vite SPA (existing project conventions override if sound), React Router, Tailwind/shadcn-style reusable components, Lucide icons, Recharts or similar, TanStack Query; React Hook Form + Zod or existing equivalent.
- Node.js TypeScript backend with Lambda-compatible handlers; Express/Fastify or lightweight local HTTP adapter if useful. Verify Lambda runtime support during deployment. AWS SDK for JavaScript v3.
- Shared Zod schemas / domain types / permission functions.
- Local repository: SQLite persisted in development directory, transactions and unique constraints; local authorized attachment store. Use a compatible SQLite library selected for the installed runtime; if not feasible, use a tested durable transactional equivalent and record tradeoff. In-memory allowed only in unit tests.
- Cloud repository: DynamoDB using DocumentClient, API Gateway HTTP API JWT authorizer, Cognito groups, Lambda, private S3, SNS, IoT Core, CloudWatch, EC2 + Nginx for SPA.
- AWS SAM/CloudFormation IaC, selected by checking account restrictions. Parameterize external roles/resources where AWS Academy limits IAM creation; do not bypass restrictions.
- Vitest plus Playwright or existing test tooling; ESLint; accessible UI checks; GitHub Actions CI if appropriate.
- Docker optional, not required for ordinary local startup.

Suggested structure (adapt to existing repo):
```text
campuscloud/
  apps/
    web/
      src/{app,components,features,lib,pages,styles}
    api/
      src/{handlers,domain,services,repositories,adapters,auth,middleware,config}
      tests/
  packages/
    shared/src/{types,schemas,permissions,contracts,constants}
  infrastructure/
    template.yaml
    ec2/
      nginx.conf.template
      deploy-frontend.sh
    iot/
      policy.template.json
      rule.template.json
    scripts/
  simulator/
    publisher.py
    README.md
    requirements.txt
  docs/
    IMPLEMENTATION_PLAN.md
    PROGRESS.md
    DECISIONS.md
    ARCHITECTURE.md
    AWS_SETUP.md
    AWS_EVIDENCE.md
    SECURITY.md
    TEST_REPORT.md
    DEMO_SCRIPT.md
    COST_AND_CLEANUP.md
    openapi.yaml
  tests/e2e/
  .env.example
  .gitignore
  README.md
  package.json
  lockfile
```

Architectural flow:
```
Browser -> HTTPS EC2 Nginx static SPA
Browser -> Cognito managed sign-in (Authorization Code + PKCE)
Browser -> API Gateway HTTP API (JWT authorizer) -> Lambda
Lambda -> DynamoDB / S3 / SNS
Device -> MQTT TLS -> IoT Core -> IoT Rule -> Lambda ingestion -> DynamoDB / SNS
CloudWatch <- API, Lambda, IoT and EC2 monitoring
```

One set of domain logic, shared contracts and UI for local and AWS; adapter injection at composition root. Never put secret AWS credentials into the browser or bypass authorization with a direct database connection. Do not make the frontend depend on AWS SDK credentials. Public config only contains API URL, region, Cognito IDs/issuer, client ID and auth redirect URLs. No frontend secret.

## 5. Two execution modes

### LOCAL (default)
- Explicit CAMPUSCLOUD_MODE=local and matching frontend config.
- No AWS account or internet required after dependencies installed.
- Create deterministic fictional dataset (rooms, 3 roles, bookings, courses, devices, attendance and tickets) via idempotent seed.
- Local dev-only sign-in for 3 test accounts with signed expiring identity tokens and server-enforced claims. Do not put role-switch bypass in cloud bundle. A developer-only demo account selector is acceptable with clearly labeled mode. No reused real passwords.
- Persist all changes to SQLite across refresh and restart. Seed only missing data; reset command clearly destructive to synthetic local data and never capable of targeting AWS.
- File attachments served only through authorized API; simulator writes validated telemetry through protected local-only adapter/endpoint bound to local development.
- SNS mail becomes a simulated outbox record, clearly labeled. CloudWatch, Cognito and EC2 labels show simulated/not connected, not green verified cloud badges.

### AWS
- Explicit CAMPUSCLOUD_MODE=aws. Startup fails closed if essential config absent or invalid; never silently falls back to local data or dev auth.
- Managed Cognito sign-in, real JWT validation, actual API Gateway endpoint, Lambda and cloud repos. As applicable use SDK credential provider chain on server/Lambda with assigned least-privilege roles.
- Exclude local auth endpoints, local simulator ingest endpoints, local file paths, demo credentials and demo role selector.
- Device simulator may publish real MQTT over TLS to real IoT Core if explicitly configured, not via public unauthenticated HTTP.
- AWS mode can use synthetic seed via explicit stage-scoped CLI, never seed production implicitly.
- Evidence panel sourced by backend with truthful states: NOT_CONFIGURED, SIMULATED, CONFIGURED_UNVERIFIED, VERIFIED (timestamp), DEGRADED, RESTRICTED, ERROR. A service configuration value alone does not prove verification.
- Expose health/status only to admin, no account IDs, secret ARNs, certificates or sensitive logs in public UI.

## 6. UX design — campus operating system

Build a premium, original, professional dashboard. Default design: light canvas #F5F7FA, ink #142033, navy #102844, primary #2563EB, white cards, restrained borders and spacing. Use Inter/system sans, clear text hierarchy, compact but not crowded UI, 8px spacing grid, 12px card corners. No overuse of gradient, neon, blur, glassmorphism, or unnecessary animation. No dead links and no fake placeholder "lorem ipsum". Use Indonesian labels and meaningful campus context, with English technical service names as appropriate.

Landing: compact brand, value proposition, three real feature previews, AWS architecture summary and a primary sign-in CTA. Use original simple visual of room booking calendar/monitoring, not fake external asset URLs. A "Demo mode" entry may exist in local only. No false marketing metrics.

Authenticated layout:
- Left sidebar grouped: Overview, Academic (Attendance), Campus Services (Room Booking, Facilities, Events if enabled), Smart Campus (IoT Monitoring), System (Notifications, Settings; admin-only System & AWS, Audit).
- Header: breadcrumb, campus context, notification badge, profile; mobile collapsible sidebar and accessible navigation.
- Main Dashboard: role-specific greeting; meaningful KPI cards with real data counts, upcoming bookings, recent notifications, recent room status. Admin: pending approval queue, ticket counts, devices and alerts with actual freshness.
- Room directory: building and capacity filters, clear booked/available slot status, capacity/amenities, temperature last updated. Calendar/day view with 30-minute slots and date/time picker; approval is not inferred from motion.
- Room detail: summary, schedule, telemetry current/history, booking action, confirmation; disable unavailable invalid options but backend remains authoritative.
- Booking admin: filters, status chips, concise table/cards, request detail, approve/reject with confirmation, conflict handling and cancellation.
- Attendance: lecturer course selector, start/end session, large QR + countdown with token expiry, roster, statistics. Student camera scanner (secure context) and accessible manual token entry, status feedback.
- Facilities: filterable tickets with severity, status, attachment thumbnails, timeline and admin action; upload progress/validation errors.
- IoT: device list, last update, temperature/relative humidity, PIR motion label (not exact occupancy), history chart with missing points, offline/stale/alert state. Admin device management; simulator controls local only.
- Events (P1): list/detail, CTA register/cancel, capacity counts, admin edit.
- System: nine service cards with responsibility and status, architecture diagram, verification timestamps and sanitized last errors; no claim "connected" based on mocked data.

Responsive 360px through desktop. Avoid horizontal overflow; use mobile cards or scrollable tables with labelled headings. Semantic headings, accessible buttons, focus management, keyboard navigation, visible focus, contrast, labels, empty/loading/error/permission-denied states and reduced motion. Dates in WIB. Currency not needed. Use status text/icons as well as color.

## 7. Domain correctness

Implement all Bible rules; these are deliberate hard requirements.

### Booking
- Each request belongs to authenticated actor. Room active, count within capacity, same local date, future start, allowed opening hours, aligned 30-minute grid, 30–240 minute duration.
- PENDING doesn't reserve. Approve/reject admin only; owner/admin cancel before start; use conditional version and legal transitions. All server-generated state/timestamps.
- AWS approval transaction: conditional booking update from PENDING with expected version; conditional Put BookingLocks for each 30-minute UTC slot across [start,end); create durable notification/outbox and minimal audit event. Any lock collision rejects all changes with 409. Ensure number of actions comfortably below DynamoDB transaction limit. Cancellation of approved booking atomically releases locks with bookingId conditions. Never use TTL to clear active reservations, nor query then write as concurrency control.
- Local mode equivalent via one SQLite transaction, unique (roomId,slotStartAt); simultaneous HTTP requests produce same invariant.
- Idempotency keys and retries; distinguish duplicate action result from conflict, log correlation ID. Write tests for simultaneous conflicting approvals, adjacent slots, cancellation and released slots, invalid time and role.

### Attendance
- Session owner must teach course. Enrolled student only; identity from verified token.
- QR token opaque/signed with secret on backend, payload sessionId + expiry + nonce. Signed short-lived token (e.g. 60 s), rotate with secure endpoint, never log token; server validates expiry and session state/time. QR payload not student data. Camera not required (manual input).
- Deterministic record key sessionId/studentId + conditional insert / unique constraint, server date/time. Duplicate check-in handled idempotently or 409 consistently. Manual correction privileged scope, reason, audit; don't claim physical presence or cheat-proof attendance.
- Test valid, expired, duplicate, forged, closed, unenrolled, wrong actor, course ownership and correction reason.

### Tickets and private files
- Authorized reporter creates ticket, admin processes valid transitions. Detailed history persisted. All users can see their own reports; only authorized admin sees all.
- Allow JPG/JPEG/PNG up to 5 MiB; safe object keys server generated under stage/campus/ticket. S3 block public access, encryption, presigned POST with content-length-range and restricted type/key or equally strong mechanism; verify uploaded bytes/size/type and ownership before attach, quarantine/delete invalid files according to safe policy. Downloads only after authorization via short-lived signed URL, never permanent public bucket.
- For local uploads same validation; path traversal prevented; safe file response headers. Reject invalid metadata, oversized file, forged key, attempts to access other reporter's file.

### IoT
- Schema and topic in Bible. IoT policy per Thing/client allows only required connect/publish/topic; register device-to-room mapping. Prefer certificate authentication with TLS. Device id and topic authoritative from connection/rule context where available; validate mapping and never trust arbitrary roomId.
- Validate schema, timestamps (reject excessive future skew / excessively old), values plausible (-10 to 60°C, humidity 0–100, battery 0–100 as proposed validation ranges configurable), booleans; set server receivedAt. Prevent duplicate device/message; latest only advances correctly for ordered reading. Don't treat stale as current. Persist telemetry with TTL and history query; latest lastSeen semantics documented (valid chronological data and receipt time).
- Fresh <180s, stale from 180s, offline from 600s; no data is unavailable. Configurable threshold alert >30°C two consecutive current readings, cooldown 15 min, dedupe/transaction where applicable. State tests for boundary, out-of-order, invalid, duplicates, unknown device, alert cooldown.
- IoT simulator offers normal, hot, no-motion, invalid (test local), disconnect patterns. Defaults to max 10 messages at 60s unless user changes. Validate config, SIGINT gracefully, no embedded key, cert path config, no print private cert. Real MQTT uses approved AWS IoT SDK or paho with TLS and correct endpoint/port. Documentation for ESP32 + DHT22 + PIR optional: use Arduino or ESP-IDF and obtain unique cert; never include a private key; firmware is optional unless requested.
- UI polls ~15–30 sec on visible page, backs off; no fabricated continuous graph.

### Events (after P0)
- Pre-published events only for users; admins edit, publish/cancel. Transaction unique registration + capacity update, cancellation decrement only once and before start. Test concurrent last spot.

### Notifications and audit
- Persist user notification and outbox atomically with critical business changes where feasible. Process outbox via a small explicit worker or approved Lambda/DynamoDB Streams/EventBridge mechanism (additional service only if justified and permitted; document), bounded retry/backoff and FAILED state. Local mode never sends actual email.
- SNS only sanitized demo operations summary to verified consenting subscribers. No broad mailing list with user identifiers or sensitive booking/attendance. SNS publish accepted ≠ actual email received. Manual subscription confirmation and delivery proof.
- Failed publish must not undo committed booking; explicit audit/outbox retry. Least-privilege topic access.

## 8. Persistence and API contract

Use table/access pattern section of Bible. Document actual keys, GSIs, projected attributes, conditional expressions, transactional operations, expiration policies, index access patterns, pagination, and migration/backup strategy in docs/ARCHITECTURE.md. Avoid unbounded DynamoDB scans, except documented limited demo admin query (prefer indexes). Local DB schema and repository interface reflect same invariants. Include UTC persisted timestamps and Asia/Jakarta conversion at presentation boundary.

Build /v1 routes:
- /health, /me, /dashboard
- /rooms, /rooms/{id}, /rooms/{id}/availability, /rooms/{id}/telemetry/{latest,history}
- /bookings, /bookings/mine, /bookings/{id}, /bookings/{id}/{approve,reject,cancel}, /admin/bookings
- /courses, /attendance/sessions, /attendance/sessions/{id}/{token,close,roster}, /attendance/sessions/{id}/records/{studentId}, /attendance/check-in, /attendance/me
- /tickets, /tickets/mine, /tickets/{id}, /tickets/{id}/attachments/presign, /tickets/{id}/attachments/complete, /tickets/{id}/attachments/{key}, /tickets/{id}/status, /admin/tickets
- /notifications, /notifications/{id}/read
- /admin/devices, /admin/system, /admin/audit
- P1 /events, /events/{id}, /events/{id}/{register,cancel}

Declare methods, status codes, request/response schemas and example data in docs/openapi.yaml. Use shared schemas, no duplicated incompatible endpoints. Error shape {error:{code,message,requestId,fieldErrors?}}. Include pagination limit/max, bounded date ranges, idempotency and CORS. 401 authentication absent/invalid, 403 forbidden, 404 for not found (may use 404 to avoid leaking object existence), 409 invariant conflict, 429 throttle, sanitized 5xx. Validate inputs; never trust userId/role in browser request body. Frontend query/mutation handlers handle rejection and invalidate relevant caches; no optimistic success until authoritative result (or explicit rollback).

## 9. Real AWS deliverables — all nine services

Provide IaC and a documented manual alternative for restricted AWS Academy accounts; no fake integrations. Parameterize stage, region, existing Lambda role ARN if required, dev CORS origin, approved production origin, attachment bucket, SNS recipient (no personal email in repo), Cognito redirect URLs, domain/HTTPS prerequisite, EC2 AMI/instance class/role, IoT mapping, allowed budget/limits. Do not use wildcards where scoped permissions are feasible. Separate stack or optional flags for restricted resources; status report shows missing dependencies.

1. **Cognito:** User Pool, public SPA client with auth code + PKCE, exact callback/logout URLs and resource server/API scopes as needed. Groups Student, Lecturer, Admin; admin provisioning. HTTP API JWT authorizer checks issuer, client audience and configured scope; backend checks access token type/claims, role and resource ownership. No unauthenticated protected route and no user-chosen admin role.
2. **API Gateway:** HTTP API, REST-style routes, JWT authorizer on protected routes, exact CORS, access log with correlation IDs, reasonable throttles. Cloud health endpoint non-sensitive. Map Lambda error response.
3. **Lambda:** package handlers, env variable names, runtime, memory/timeout, least permissions, bounded retries and structured logs. Modular API handlers, IoT ingestion handler, notification processor if applicable. Signing key securely provisioned with approved secret mechanism, not IaC plain-text value or repo. Prefer IAM-managed permissions; document if lab role already exists.
4. **DynamoDB:** actual table definitions, GSIs, on-demand billing mode, encryption, TTL only for appropriate historical data/deduplication; transactional approval; no automatic prod deletion. Parameterized retain policy; stage-specific seeds.
5. **S3:** private bucket with public access block, default encryption, limited CORS for presigned uploads, lifecycle orphan prefix strategy; restricted Lambda policy, authorized presign/verify/read logic. Do not use this bucket as public website.
6. **SNS:** dedicated sanitized demo notification topic(s), confirmed email subscriber only, minimal publish permissions; delivery status/outbox. Configuration optional until recipient approved; real publish verification.
7. **IoT Core:** Thing, per-device certificate/policy enrollment instructions; MQTT TLS endpoint config, rule subscribed to prescribed topic, include topic metadata, invoke ingestion Lambda with scoped resource-based permission. Do not print/store private key in git; revoke instructions; demonstration real publisher. Device never writes DynamoDB directly.
8. **CloudWatch:** CloudWatch log retention preset (e.g. 7 days), Lambda/API structured logs and request correlation. Dashboard/alarms for errors and throttles if permitted; IoT rule error logging with permissions, EC2 metrics/log agent only if configured. Distinguish actual service measurements vs demo panel.
9. **EC2:** select minimal permitted instance (do not assume free), Nginx static build SPA routes fallback, immutable deploy artifact, HTTPS via approved DNS/valid certificate. Security group minimal inbound 443, optionally HTTP redirect, no public SSH by default (SSM if allowed, otherwise explicitly approved IP restriction). IMDSv2, avoid storing AWS credentials on EC2; Nginx security headers, access logs; deploy frontend with cloud public config. No needless backend duplication on EC2. Avoid unapproved load balancer, NAT gateway, static IP, or data transfer spend. If TLS/domain unavailable, block insecure public authentication and document needed step.

Include docs/AWS_SETUP.md with read-only preflight, required permissions, exact planned commands and expected outputs, manual console steps where lab restricts IaC, verification tests and resource cleanup workflow. Template validation is not proof deployed. Run supported template validation and synth/build locally.

## 10. Security and spending gates

Before cloud mutation, write deployment plan:
- target account name/alias (redact account number from shared logs), profile, allowed region, current configured permissions, session expiry, service/region constraints, resource count, naming/tags, projected costs using current AWS official pricing and team workload, cleanup strategy, and missing approvals.
- Verify available credits and lab expiration through account owner or console; do not hardcode assumptions or promise no charge.
- Budgets alerts can lag and are not hard spending limits; do not rely on alerts to prevent charges.
- Present exact list of resources and ask for explicit approval once before provisioning. If refused/missing, proceed with local mode and infrastructure readiness. Do not call sam deploy, aws create/update/delete, Terraform apply, mutate IAM, subscribe an email, or expose public endpoints without approval.
- Use one region, bounded polling/telemetry, minimal EC2 uptime, no NAT gateway, unnecessary EIP/LB, no large log retention. Document stop vs delete and residual costs (storage/IP etc).
- No destructive cleanup without separate authorization, review retention, tagged stack only; no deleting outside this project.
- No root access keys, no secrets in command histories or console logs, .env and key files ignored. .env.example placeholders only. Check staged files/client dist for known secret patterns; never echo actual secrets. Use HTTPS. Avoid token/QR data, PII and raw payload logs.
- Provision only synthetic test accounts and data; no real student rosters or actual university system integration without permission.

## 11. Implementation order

### Phase 0 — inspect and prepare
- Read Bible, existing project files; write plan, decision log, architecture overview, acceptance matrix.
- Set up project tooling, shared types, env schema, navigation and design tokens.
- Create local run scripts and .env.example, gitignore, docs structure.
- No AWS writes.

### Phase 1 — working booking vertical slice
- Persistent local db migration and seed, dev sign-in, RBAC/ownership middleware.
- Rooms, availability, booking transitions/atomic locks and notifications.
- UI login, dashboard, room lists/details, booking form, approval queue, own bookings.
- Unit + integration + E2E concurrency/authorization checks. Build.
- At phase exit a student can request and admin approve, refresh and see persisted result.

### Phase 2 — attendance and facilities
- Course/enrollment seeds, sessions, QR generation/check-in, manual correction/audit, role UI.
- Ticket lifecycle and private local attachments.
- Tests including duplicate/expired token, wrong user and file security.
- Update dashboard using real counts, notification center, mobile polish.

### Phase 3 — IoT
- Device mapping, validated ingestion, latest/history, alert state, outbox, simulator.
- Device/room monitoring pages and room details. Tests for stale/out-of-order/duplicate and threshold.
- One complete demo script through local flows.

### Phase 4 — cloud adapters and IaC
- DynamoDB repositories, Cognito auth, S3, SNS, API Gateway Lambda routing, IoT rule deployment scaffold, CloudWatch, EC2 Nginx.
- Verify adapter contract tests against fakes/emulator where appropriate. Do not label these actual AWS tests. AWS SDK mocked tests must cover intended conditions, requests and failure handling.
- Generate IaC and step-by-step provisioning/verification/cleanup; preflight approved read-only if credentials available. Ask before actual cloud deployment, otherwise finish readiness status.

### Phase 5 — P1 and hardening
- Only after P0 build and local flows validated: events, export and optional reporting.
- CI commands, accessibility checks, responsive QA and real browser interaction; fix broken routes and state errors.
- Final README, cloud evidence matrix, test report, limitations and demo sequence.
- If authorized later, deploy permitted services then run actual AWS smoke tests before marking VERIFIED.

## 12. Deliverables and standard commands

Provide or adapt consistent commands under root package scripts (document actual equivalents):
```bash
npm install
npm run dev
npm run seed:local
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run test:e2e
npm run build
npm run iot:simulate
npm run infra:validate
```
Prefer npm ci after lockfile generated for repeatable CI. If Playwright browsers or Docker unavailable, install only permissible tools or document what could not run, keep test files, run independent tests. All commands must match project scripts; no imaginary scripts. Test emulator limitations explicitly label. Generate README local URL and sample account selector paths, not real credentials. Document env variables by service and mode and safe setup of local and deployment configs.

Final deliverable set:
- Complete version-controlled source, no bundled node_modules or secret data.
- Local demo data persistent and intentionally resettable.
- AWS adapter and IaC/configuration + docs for every service.
- API contract, ER/access pattern diagram, architecture diagram (Mermaid acceptable), security & cost docs.
- Unit/integration/browser tests, report with commands, actual outcomes, failure reasons.
- One-page presenter script and AWS evidence table.
- Verified screenshots of implemented local UI if browser available; no screenshot with secrets.
- PROGRESS.md mapping P0/P1 to COMPLETE / PARTIAL / BLOCKED with exact evidence.
- Honest deployment status and explicit remaining cloud actions requiring approval.

## 13. Acceptance suite — minimum

| ID | Scenario | Required result |
|---|---|---|
| AUTH-01 | Login three roles | Correct UI and server role |
| AUTH-02 | Missing/invalid token | 401 |
| AUTH-03 | Student calls admin mutation | 403 |
| AUTH-04 | Another user's booking/attachment ID | No unauthorized data |
| AUTH-05 | AWS mode starts with missing auth config | Fail closed |
| BOOK-01 | Student requests valid room | PENDING persists |
| BOOK-02 | Admin approves | APPROVED plus lock & notification |
| BOOK-03 | Concurrent overlapping approvals | Exactly one succeeds, other 409 |
| BOOK-04 | Adjacent intervals | Both succeed |
| BOOK-05 | Cancel approved booking before start | Own locks released atomically |
| BOOK-06 | Invalid capacity/time/past/date | 400/409 |
| ATT-01 | Lecturer creates own course session | QR + expiry |
| ATT-02 | Enrolled student valid token | Attendance persists |
| ATT-03 | Repeat, expired, forged, closed, wrong enrollment | Controlled duplicate/rejection |
| ATT-04 | Unauthorized other course roster | Denied |
| TKT-01 | Report ticket, attach valid image | Private file and ticket detail |
| TKT-02 | Admin changes status | Legal transition/history |
| TKT-03 | Oversized, invalid file/foreign keys | Rejected |
| IOT-01 | Valid telemetry | Latest/history persist |
| IOT-02 | Duplicate/out-of-order | No duplicate/latest regression |
| IOT-03 | Stale/offline/no data | Clear truthful states |
| IOT-04 | Hot repeated samples | One alert with cooldown |
| IOT-05 | Incorrect device mapping/invalid range | Rejected |
| NOT-01 | Booking publish fails | Booking retained + retry state |
| NOT-02 | Own read/unread and other user read attempt | Correct scope |
| EVT-01 | Concurrent last event seat (P1) | One registration succeeds |
| UI-01 | 360px to desktop | Navigation/forms usable, no overflow |
| UI-02 | Loading, empty, error, logout | Real state actions |
| PERSIST-01 | Page refresh and backend restart | User changes persisted |
| AWS-01 | Nine service scaffold | Valid and documented, not claimed deployed |
| AWS-02 | Real cloud tests after approval | Verified service-by-service or blocked |
| QA-01 | Lint, typecheck, build | Pass or specific blocker recorded |

Test expected backend statuses rather than only screenshots. Include concurrency test with actual local database and actual DynamoDB when authorized; mocked conditional request alone not sufficient to prove deployed conflict behavior. Validate security authorization independent of frontend. Use fake clock for freshness/expiry tests. Browser E2E: student booking → admin approval → student sees outcome → lecturer opens session → student check-in → ticket → simulated IoT.

## 14. Cloud integration evidence matrix

In docs/AWS_EVIDENCE.md include service, setup status, testing environment, verification command/observation, UTC timestamp, result, reason if blocked. Verify in actual AWS mode only after authorization:
- Cognito real pooled identity and protected API 401/403/200.
- API Gateway HTTPS actual endpoint and auth.
- Lambda actual invocations and correlated logs.
- DynamoDB new item and overlapping reservation conflict.
- S3 valid scoped private image upload, anonymous access denied.
- SNS confirmed demo subscription, Publish API status, receiving mailbox evidence only if verified with consent.
- IoT real TLS MQTT test message via topic and stored reading.
- CloudWatch real correlated log/metric, alarm if configured.
- EC2 actual frontend via secure URL, route refresh/login correct.
If access is denied, record policy/service unavailable, continue building local. No screenshot of secret or personal information. Do not say 9/9 connected unless all 9 verified.

## 15. Final response protocol

Once implementation is genuinely as complete as possible, report:
1. Short project summary and local startup commands/URL.
2. Working features per role and exact paths.
3. Local test results: tests passed/failed/not run and evidence files.
4. AWS matrix: scaffolded/provisioned/verified/blocked, with actual reason; no fabricated status.
5. Security/cost checklist and cloud authorization still needed.
6. Important decisions, limitations, next P1/P2 backlog.
7. Demo sequence for university presentation.

Do not provide only a generic "here is a plan" response. Build and verify until progress is actually demonstrated. Be explicit about any blocker.

---

## Kickoff instruction to paste into OpenCode

```text
Read CAMPUSCLOUD_BUSINESS_BIBLE.md and CAMPUSCLOUD_MEGA_PROMPT.md in full.
Treat them as the product and implementation authority. Inspect this repository
and its existing AGENTS.md first. Create the implementation plan and progress
tracker, then immediately start building CampusCloud in vertical slices from
Phase 0 through Phase 5. Do not stop after planning or creating a visual mockup.

The mandatory target is a functional local persistent MVP with student,
lecturer and admin workflows, a secure role-aware API, atomic room booking,
QR attendance, private facility ticket attachments, IoT telemetry and
notifications. Then implement real AWS adapters and infrastructure for all nine
required services, with honest cloud verification status. Build local-first and
do not create billable AWS resources, alter IAM, or deploy publicly without my
explicit approval. Continue local implementation if cloud credentials or
permissions are missing. Never expose secrets or invent successful AWS tests.

Use the proposed design system, run tests and build after each phase, repair
failures, document decisions, and finish with a working demo and presentation
evidence. Respect the existing codebase and avoid destructive changes.
```

---

## Operator notes (Maksalmina)

Suggested process:
1. Create/open the repository in OpenCode, put both Markdown files in its root.
2. Paste the kickoff instruction above (not necessarily the entire document into chat).
3. Let OpenCode implement Phase 0–1, check actual UI and booking flow, then continue phases.
4. Keep the two spec files as permanent project context so each new session can reread them.
5. If the agent loses context, say: "Read both spec files and docs/PROGRESS.md, verify git status and current tests, continue from the first incomplete milestone, do not reimplement completed work."
6. Do not set auto-approve for deployment, IAM changes, resource deletion, spend or secret access. Start in a separate project directory. Review commands and cloud plan.
7. Before demo, check university/lecturer requirements, AWS Academy permissions, budget, HTTPS and hardware/simulator acceptance.

The deliverables are build instructions, not a deployed application. AWS service usage depends on available account permissions, lab policy, region and approved cost.
