# Asset Manifest — MD Anaytullah Rahmani Portfolio

Every visual asset, where it lives, and what still needs replacing.
Replacing a file never requires code changes unless noted.

## Photographs (Recruiter Mode + About Me)

| Asset | Path | Purpose | Status | How to replace |
|---|---|---|---|---|
| Profile photo | `public/images/profile/profile.webp` | Recruiter Mode hero | **Neutral silhouette placeholder** | Save your real photo here with the same name. Portrait, ~600×750 (4:5). It is shown with `object-fit: cover`, focused slightly above centre. |
| About photo | `public/images/profile/about.webp` | About Me section | **Neutral silhouette placeholder** | Same as above (can be a different photo). |

The previous AI-generated photographs were removed from the project. The character reference images are **not** used anywhere.

## 3D character
Removed in round 4. The intro no longer uses a human character or any model file; the technologies merge into a procedural energy point built in code (no download).

## Hero images

| Asset | Path | Purpose | Source |
|---|---|---|---|
| Hero poster | `public/images/hero/hero-poster.webp` | Static hero for reduced-motion / no-WebGL visitors | Rendered from the actual 3D scene (final frame, no UI) |
| Social card | `public/images/hero/og-cover.jpg` | Open Graph / Twitter image | Rendered from the actual 3D scene with the title |
| Favicon | `public/favicon.svg` | Browser tab | Project-made SVG |

Re-render both after changing the scene or the final shot (see PROJECT_PROGRESS.md → "Regenerating the poster").

## Project screenshots
Unchanged: every project shows a built-in, labelled conceptual illustration until a real screenshot is added.
To add one: save `public/images/projects/<name>.webp` (1600×1000), then set `image` and `imageIsPlaceholder: false` in `src/app/shared/constants/projects.constants.ts`.

| Project | Suggested file | Status |
|---|---|---|
| Interview & Offer Management | — | Conceptual only (enterprise confidentiality) |
| Leave Management & Admin | — | Conceptual only |
| Reusable UI Component Library | — | Conceptual only |
| Hospozone | `hospozone.webp` | Missing |
| PromptToEdit | `prompt-to-edit.webp` | Missing |
| Travel Website UI | `travel-website-ui.webp` | Missing |
| Sonam Wanchuk Support DP | `sonam-wanchuk-support-dp.webp` | Missing |
| Travel Bloom | `travel-bloom.webp` | Missing |
| KrijTech Education | `krijtech-education.webp` | Missing (in development) |
| Social Media Manager | `social-media-manager.webp` | Missing (in development) |

## Procedural 3D (code, no files)
Workstation, monitors, portal, technology logos, particles and rain are built in `hero-scene.ts` / `hero-logos.ts`. Environment lighting uses `RoomEnvironment` (no HDRI file).

## Fonts
Manrope (headings), Inter (body), JetBrains Mono (labels) — all via `@fontsource`, SIL Open Font License, self-hosted.

## Documents & missing information
- `public/documents/resume.pdf` — **missing**; the site shows "Available on request" and switches to View / Download automatically once the file exists.
- Email / WhatsApp — set `email` / `whatsapp` at the top of `src/app/features/home/contact/contact.ts`.
- Unconfirmed metrics (hidden until `metricConfirmed: true`): 500+ requisitions/month · 5,000+ daily active users · 30+ components across three projects.
