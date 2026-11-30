# CampusCloud implementation plan

Baseline: both root specifications, read fully on 2026-11-30. No implementation, lockfile, Git metadata, AWS CLI, SAM CLI or credential configuration was found. Node 24.18.0, npm 11.16.0, Python 3.13 and Chrome are available.

## Ordered milestones

1. **Foundation** — npm workspace, shared validation/contracts, design contract, SQLite transaction adapter, synthetic idempotent seed, signed expiring local identity, API error/RBAC boundary.
2. **Booking vertical slice** — room directory/detail/availability, requests, atomic approval/cancel, notifications/outbox, role dashboards; concurrency and ownership tests; lint/typecheck/build.
3. **Attendance and facilities** — owned course sessions, rotating QR, enrollment checks, correction audit, private validated image uploads, ticket state history; expiry/file/permission tests; build.
4. **IoT** — mapping/schema/dedupe/order/freshness/alerts, real-history chart, bounded local/MQTT simulator, protected local controls; fault tests; build.
5. **AWS readiness** — injected DynamoDB store, Cognito verification/PKCE, private S3 and SNS adapters, Lambda and IoT entrypoints, CloudFormation/SAM, EC2 configuration, nine-service documentation and mocked adapter contract tests. No cloud mutation.
6. **Hardening and optional P1** — real browser workflows and responsive/accessibility checks; add events/CSV only once P0 passes. Final evidence, demo/run/cleanup documentation.

## Assumptions and decisions

- Local-only demo sign-in uses named synthetic accounts; credentials are not reused from any person. API binds 127.0.0.1 by default.
- Opening hours 08:00–18:00 Asia/Jakarta; UTC at persistence/API boundary. Room telemetry never establishes booking availability.
- Node's built-in SQLite is appropriate for the installed Node 24 runtime and avoids native package compilation. Its stability/scale limitations will be documented.
- Cloud provisioning, domain/TLS, recipient confirmation, cost approval, account and region authorization remain external gates. Configuration is never verification.
- Single-table DynamoDB layout is allowed by the Bible, but must document keys/indexes and use transactional locks, never scans/check-then-write for correctness.

## Risks

| Risk | Mitigation |
|---|---|
| Scope breadth | Prioritize completed P0 workflows and record any remaining partial requirements honestly |
| Cloud permissions and spend | Build adapters/templates locally; never deploy or subscribe recipients without approval |
| Conflicting approvals | Conditional atomic writes in both stores, actual SQLite concurrent HTTP test |
| QR replay and physical presence | Short expiry, current nonce, enrollment, unique records; disclose sharing limitation |
| Upload abuse | Bound request, generated key, byte decoding/signature verification, private authorized downloads |
| Outbox failure | Durable committed business state, bounded worker and retry states |
| Browser tooling | Use installed Chrome through Playwright; preserve reports/screenshots |

## Acceptance matrix

| Spec IDs | Planned evidence |
|---|---|
| AUTH-01–05 | Three-role HTTP tests, missing/forged token, forbidden mutation, owner isolation, AWS fail-closed startup |
| BOOK-01–06 | Persistent requests, approval locks/outbox, parallel approvals, adjacency/cancel, invalid WIB intervals |
| ATT-01–04 | Course ownership, enrolled/duplicate/forged/expired/closed token, correction reason tests |
| TKT-01–03 | Ticket state/history and image private access, invalid type/size/foreign keys |
| IOT-01–05 | Schema/mapping, freshness boundaries, chronological latest, duplicate, hot cooldown tests |
| NOT-01–02 | Worker failure/retry without rollback; notification owner/read scope |
| PERSIST-01 | Close/reopen file-backed SQLite and API restart tests |
| UI-01–02 | Playwright role journey, 360px layout and error/empty/logout checks |
| AWS-01–02 | Local template validation + adapter mocks, actual cloud verification explicitly BLOCKED |
| QA-01 | npm run lint/typecheck/test/test:integration/test:e2e/build with recorded outputs |
| EVT-01 (P1) | Concurrent last-seat registration/cancellation if implemented |
