# Design contract

CampusCloud feels like a campus operations desk: a quiet academic interface with a clear schedule, location codes and trustworthy sensor timestamps. The room availability timeline is the visual anchor.

- System UI: `Inter, ui-sans-serif, system-ui, sans-serif`; monospace `ui-monospace, SFMono-Regular, monospace`. No network font dependency. Display 40/48, page 28/36, section 18/26, body 14/22, caption 12/18, weights 400/500/600/700.
- Canvas #F5F7FA; surface #FFFFFF; secondary #EDF2F7; ink #142033; muted #5B687B; navy #102844; primary #2563EB; hover #1D4ED8; border #DEE5EE; success #15803D; warning #B45309; error #B91C1C. Each has a named CSS variable.
- Spacing 4/8/12/16/24/32/48/64. Sidebar 240px; content max 1440px; gutters 32 desktop, 16 mobile. Header 72px.
- Buttons and fields 8px radius, minimum 40px height; panels 12px; status labels 4px. Border 1px. Shadow only modal/mobile navigation; no glass/gradients.
- Desktop room directory: asymmetric 2:1 work area. Dense lists/table span full panel. At 900px reduce gutters; 720px sidebar becomes drawer and content single column. Mobile touch actions >=44px; tables scroll inside labeled regions only.
- One Lucide icon family, 18px controls; original CSS/SVG room plan, no stock assets. Charts only validated stored telemetry, missing samples remain gaps.
- Native form controls, semantic headings, text + color status, visible 3px focus, reduced motion. Dialogs use native dialog with focus/escape support. Every mutation waits for server result.
- Explicitly avoid fake connected badges, fabricated trends, decorative metric deltas, template feature grids, copied brand motifs, gradient blobs, unbounded animation and silent error states.
