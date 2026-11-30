# Design changes

- 2026-11-30: extracted supplied brand and created initial operations-desk design contract before UI implementation.
- 2026-11-30: implemented the navy campus rail, locally rendered room illustrations/codes, asymmetric landing and role dashboards, day-slot schedule and consistent semantic status labels.
- 2026-11-30: added labeled booking/attendance/ticket forms, private attachment timeline, stored-telemetry charts and event detail/registration while preserving the original visual contract.
- 2026-11-30: verified directory and booking detail at 360px, directory at 768px and representative pages at 1440px; implemented mobile drawer focus/Escape/restore and keyboard skip navigation.
- 2026-11-30: disabled telemetry chart animation for stable evidence, lazy-loaded charts/camera, and masked active attendance QR/token in screenshots. The mask is evidence redaction, not product styling.
- 2026-11-30: completed sampled visual audit and selected axe WCAG checks; six browser journeys passed after fixing test readiness. Physical-device, screen-reader, zoom, full locale and cross-browser reviews remain unmeasured.
- 2026-11-30: added a separate 64-second motion-film source and static player in `video/`, using actual isolated local workflows, original synth audio, the existing campus palette, and explicit cloud-status disclosure. Application UI remains unchanged. Scoped design contract and visual audit are in `video/README.md` and `video/AUDIT.md`.
