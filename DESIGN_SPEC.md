# Design Spec — "The Rise of an Engineer"

## Identity
- **Name (always in full):** MD Anaytullah Rahmani
- **Designation:** Senior Angular Developer · 4.6+ Years of Professional Experience
- **Lines:** "I don't just write code. I engineer experiences." / "Powered by Technology. Driven by Innovation."

## Visual language
| Token | Value | Use |
|---|---|---|
| Carbon Black | `#09090B` | Base surfaces |
| Graphite | `#242428` | Raised surfaces, active controls |
| Angular Red | `#FF3158` | The single strong accent: Angular, primary actions, illuminated rails |
| Warm Bronze | `#B69B7D` | Secondary accent: eyebrows, metadata, years |
| Soft White | `#F5F5F5` | Text |

- **Type:** Manrope (headings, 600–700), Inter (body, 400–500), JetBrains Mono (small technical labels only). No wide display faces, no 800/900 weights, no uppercase labels.
- **Type scale:** hero name 30–54px · section heading 24–38px · subheading 18–24px · project heading 18–22px · body 15–17px · buttons 13–14px · labels 12–13px.
- **Spacing:** sections 40–80px vertical, natural content height; container 1280px.
- **Shapes:** hard edges (2px radii), chamfered corners and the Angular shield silhouette as a recurring mark. No glassmorphism, no purple-blue gradients, no percentage skill bars.
- **Light:** dark architecture, controlled red accents, warm ceiling strips, bloom limited to emissive energy (threshold 0.82).

## Energy point (round 4)
No human character. A small glowing energy point floats in front of the workstation, at the height of the central display. It starts invisible, takes the colour of each technology as that technology merges into it, flares briefly and grows a little with every absorption. During the rain it warms and peaks, then fades to zero in the final reveal. No temporary effect remains after the intro.

## Cinematic storyboard — round 4 (current)
Fixed camera throughout; one framing step at the end. Timings, camera and text are unchanged from round 3.
| Scene | Default (s) | What happens |
|---|---|---|
| Intro | 1.0 | Studio powers on, displays boot |
| Angular → JS → TS → HTML5 → CSS3 → .NET | 1.8 / 1.2 / 1.2 / 0.95 / 0.95 / 1.2 | Each appears above the workstation, descends, gathers coloured particles, dissolves and flows into the central energy point, which flares in that colour; the next starts while the previous settles (10% overlap) |
| Technology rain | 2.0 | 23 chips fall in waves into the energy point and the computers; camera still |
| Final reveal | 1.0 | The energy point and all temporary effects fade to zero, the text arrives |
Total ≈ 10.6 s.

## Cinematic storyboard — round 2 (superseded)
| # | Scene | Default (s) | What happens |
|---|---|---|---|
| 01 | Developer Awakens | 2.4 | Camera starts behind the character at shoulder height and pushes in; he looks up as the portal glows. Wall strips ignite, four displays boot top-down with a scan line, portal rings glow, dust rises. |
| 02 | **Angular** | 2.8 | Largest logo, full spin descent, red beam from the portal, particle aura, six energy streams, dedicated camera push-in, dissolve into particles that spiral into the chest, strongest shockwave, displays flash red, baked energy on the figure "switches on". Label: *Angular — Core Expertise*. |
| 03 | JavaScript | 1.6 | Gold light, streams, absorption; Angular energy remains in the aura. |
| 04 | TypeScript | 1.6 | Electric blue. |
| 05 | HTML5 | 1.1 | Orange. |
| 06 | CSS3 | 1.1 | Flowing blue. |
| 07 | .NET | 1.1 | Violet. Label: *.NET — Backend Familiarity*. |
| — | Technology rain | 2.2 | 23 tech chips (×3 on desktop) fall on instanced, camera-facing quads, spiralling into the figure or the computer. Camera pulls wide. |
| 08 | Final reveal | 2.2 | Energy settles. The camera arcs to a three-quarter front view while the character turns from the computers to face the camera and settles into a confident stance; the typography arrives. |

Total ≈ 16.6 s. Every sub-step is a fraction of its scene duration, so only the properties at the top of `hero.ts` need editing. `animationSpeed` calls `timeline.timeScale()`, and shader time is driven from `timeline.time()`, so effects stay in sync at any speed.

## Section compositions (each deliberately different)
- **About:** sticky chamfered portrait + editorial text, ledger row, focus tags.
- **Skills:** 3D orbital architecture (Angular core, six layers ordered by depth of expertise, clickable modules) + tabbed HTML panel + a full six-column matrix (always readable).
- **Experience:** horizontal illuminated rail with diamond nodes and large date ranges; the lead role is emphasised; becomes a vertical rail on mobile.
- **Enterprise cases:** alternating large case rows with conceptual UI illustrations (pipeline / leave calendar / component sheet), clearly captioned.
- **Personal exhibition:** an index rail + "studio display" monitor that swaps projects (arrow keys supported), details beside it.
- **Education:** oversized outlined "MCA" mark + certification ledger.
- **Resume:** paper document object; auto-detects the PDF.
- **Contact:** tilted digital business card + laptop holding the message form, on a lit desk line.

## Modes
- **Immersive:** WebGL intro, 3D skills model, exhibition.
- **Recruiter:** no WebGL at all; compact hero with quick facts; the projects list shows everything at once. Shared data, same components.
- Switch in the header; `?mode=recruiter` in a URL opens straight into Recruiter Mode (useful in job applications).

## Fallbacks & adaptation
- Reduced motion → static composed hero (no autoplay), with a "Play cinematic intro" opt-in.
- No WebGL / context lost → static hero.
- Low-power devices (≤ 820px, coarse pointer or ≤ 4 cores) → no mirror floor and no shadows, fewer particles and rain chips, DPR capped at 1.25.
- Portrait screens → camera shots adapt; the figure sits in the top of the screen with typography below.
- Rendering pauses when the hero is off-screen or the tab is hidden.
