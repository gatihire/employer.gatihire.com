# Design system

**Direction:** operational, warm, calm — a recruiter's desk, not a SaaS template. Warm paper surfaces, deep ink text, one amber accent (gati = speed, highway signage). Numbers in a monospace face. Density over decoration: no gradients, no glassmorphism, no emoji, no card-on-card.

## Tokens (`app/portal.css`, `.pt` root; dark mode via prefers-color-scheme)
| Token | Light | Use |
|---|---|---|
| `--pt-bg` | #f9f8f6 | page |
| `--pt-card` | #ffffff | surfaces |
| `--pt-alt` | #f2f0ec | columns, hovers, chips |
| `--pt-line` / `--pt-line2` | #e8e6e1 / #d8d4cc | borders |
| `--pt-text` / `--pt-text2` / `--pt-mute` | #1e2230 / #4a5163 / #6e7889 | text hierarchy |
| `--pt-brand` | #d97706 | the one accent: focus, New tag, current card |
| `--pt-ok` / `--pt-warn` / `--pt-bad` / `--pt-info` | green / amber / red / blue | status only, never decoration |

Type: Manrope (UI) + JetBrains Mono (numbers, codes, counts) via `next/font`. Base 14px; titles 22–24px/800 with tight tracking; labels 11px uppercase +0.07em.

## Components
- **Pill** `.pt-pill` (+ ok/warn/bad/info/brand/plain): status with a dot.
- **Tag** `.pt-tag`: New / Updated / On hold on cards.
- **Button** `.pt-btn` (+ dark / ok / ghost / sm). Primary action per surface is `ok` (green) for "move forward", `dark` for neutral confirm.
- **Kanban** `.pt-kanban` → `.pt-col` → `.pt-kcard` (checkbox top-left, name, role·company, mono facts, tags).
- **Profile panel** `.pt-drawer` (760px, full-screen on phones) with tabs `.pt-dtab`; sticky action bar at the bottom.
- **Sheet** `.pt-sheet` for dialogs (bottom sheet on phones, centred on desktop).
- **Toast** `.pt-toast` with an Undo button.

## Responsive
16px gutters with safe-area insets; Kanban columns min 260px and scroll horizontally; drawer and sheets go full width under 640px.

## Accessibility
Visible focus ring (amber), keyboard: Enter/Space opens a card, Esc closes panel/dialog; dialogs are `role=dialog aria-modal`; status never by colour alone (text in every pill).
