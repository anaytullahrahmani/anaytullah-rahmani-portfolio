# Project Progress

## Project objective
Immersive Angular 21 portfolio for **MD Anaytullah Rahmani**: a cinematic Three.js/GSAP intro in which the core technologies merge into an energy point at a futuristic workstation → a professional portfolio with Immersive and Recruiter modes.

## Current phase
**Round 4 complete:** the 3D character was removed (see "Round 4" below). Sections for earlier rounds are kept as history.
The screenshot mentioned in the round-3 brief was not attached; the fixes were driven by the written descriptions.

## Round 3 — what changed
- [x] **Auto-play root cause fixed.** Round 1 stored `ar-intro-seen` in sessionStorage, and `start()` called `skip()` whenever it was set. After the intro finished or was skipped once in a tab, every reload (and every `ng serve` live reload) jumped straight to the final pose, so the intro only played through Replay. The flag and `readSeen()` are removed: the intro now always plays after loading, unless the visitor presses Skip. Verified: first visit → loading → playing; same-tab reload → playing.
- [x] **Loader and intro are separate states:** `loading` → `playing` → `done`. The loader hides only after the timeline is set to its first frame and that frame has been drawn (`timeline.pause(0.001)` + `scene.render()`), so there is no blank frame. Automatic playback and Replay share one method, `playIntro()`, which reuses the loaded scene, timeline and render loop; Replay never shows the loader. The progress percentage is real (GLB bytes); checked on a throttled network (46% → 97% → intro).
- [x] **Fixed camera** for the whole sequence (`sequenceShot()`): full character, face, workstation and the space above. No per-technology moves. There is one framing step in the final reveal (`finalShot()`) to make room for the text.
- [x] **Continuous sequence:** each technology appears above the head, descends, gathers particles, dissolves, and its energy flows into the chest. Each one starts while the previous settles (`t += d * 0.9`). New default timings give about 10.6 s in total.
- [x] **Natural reactions:** a glance up, a small chest lift and a slight right-hand lift. No raised arms, no open palms.
- [x] **Glow control:** bloom 0.62 → 0.42 (threshold 0.82 → 0.90); exposure 1.15 → 1.05; particle and rain brightness reduced; core flash max opacity 0.45 (was 1.0), scale 0.9 (was 2.6); shockwave sphere radius ~1.4 (was ~3.5); energy light max 16 (was 55); rim max 0.7 (was 1.6). A new neutral **face light** keeps the face readable. In the final reveal, rim, energy light, core and beam are tweened to 0, and particles, streams and rain are set to their end state. Verified after completion: `[rim, energyLight, core, beam] = [0, 0, 0, 0]`.
- [x] **Clothing (GLB rebuilt):** regular-fit shirt (more ease at chest and waist, close shoulders, inflate-only drape over the whole torso, waist and elbow folds); straight-fit trousers (inflate-only push of each leg toward a near-cylindrical silhouette, 83 → 71 mm radius thigh to hem, inner side limited, knee and hem-break folds). The body and face meshes are unchanged.
- [x] **Final pose and laptop:** a 3D laptop (graphite metallic shell, lid/base seam, ~15 mm thick, 304 × 212 mm) built in code and parented to the left hand bone. He carries it by its top edge at his side the whole time, so it follows every movement. Both arms hang relaxed with the palms turned toward the body (forearm twist) and fingers curled. Weight is on the left leg with a soft right knee, the head is level, and there is a slight three-quarter turn at the end.
- [x] Pose axes corrected: the elbow bends about a hinge perpendicular to the forearm (`hinge.L/R`), and the fingers curl about local X. This was verified on a separate pose-test page before being applied.
- [x] Poster and OG image re-rendered with the new pose.

### Round 3 verification (headless Chrome + SwiftShader)
First visit (empty session) → autoplay · same-tab reload → autoplay · natural completion → no residual glow · Replay ×3 → same scene + timeline, no loader, 2 canvases · Skip during absorption and during rain → final pose, laptop present, rim 0, logos hidden, title visible · resize · Recruiter ↔ Immersive (0 canvases in Recruiter, autoplay on return) · throttled network → real % then autoplay · black-frame scan, 109 frames: none · zero page errors · production build OK.
Not verifiable here: real-GPU frame rate and the original flicker on your hardware.

### Round 3 honest limits
- Clothing is improved but still a procedural shell: folds are modelled, not cloth-simulated.
- Fingers wrap over the laptop edge visually; there is no per-finger contact solving.
- The laptop is a carry-at-the-side hold; an under-arm hold was tried and dropped because the forearm/hand pose looked awkward with this rig.

## Round 2 (previous) (spec: "Portfolio Refinement and Cinematic 3D Upgrade", sections 1–17).
The supplied refinement brief ended mid-sentence inside section 17 ("Keep the…"); anything after that was not received.

## Round 2 — what changed
- [x] **Typography:** Manrope (headings, 600–700), Inter (body, 400–500), JetBrains Mono (small labels). Removed the wide Archivo display font, all 800/900 weights, uppercase labels and wide letter-spacing. Sizes follow the brief (hero name 30–54px, section headings 24–38px, project headings 18–22px, body 15–17px, buttons 13–14px).
- [x] **Headings:** concise titles (About Me, Technical Expertise, Professional Experience, Enterprise Projects, Personal Projects, Education & Certifications, Resume, Contact Me) with short supporting lines.
- [x] **Layout:** natural section heights, 40–80px section padding, 1280px container. Compact Resume strip; smaller About photo; Recruiter hero uses the full width with a 4-column facts row. Verified at 1366×768, 1920×1080 and 390×844, with no horizontal overflow at 320/360.
- [x] **Photos:** AI photographs removed. Recruiter hero → `images/profile/profile.webp`, About → `images/profile/about.webp` (neutral silhouettes until real photos are dropped in).
- [x] **3D character:** a rigged, skinned GLB built from the CC0 MakeHuman base (see `tools/character/README.md`), loaded with GLTFLoader + LoadingManager, casting and receiving shadows, lit by the scene's lights, with an energy rim on absorption. Procedural bone poses driven by the master timeline: idle breathing/sway, looking up at each logo, opening the arms palms-up, a recoil on each impact, turning from the computers to the camera, and a final stance. `AnimationMixer` plays an `Idle` clip if a replacement GLB has one, driven from timeline time.
- [x] **Opening:** the camera starts behind the character at shoulder height facing the workstation, then pushes in while the monitors boot.
- [x] **Editable cinematic text** at the top of `hero.ts` (`heroTitle`, `introText`, per-technology texts, `skillsRainText`, `finalRevealText`, `heroTagline`, `loadingTitle`, `loadingText`), used by the templates, labels, loader and the monitor display texture. The only exception is the index.html boot loader (static text before Angular starts), which is documented in the file.
- [x] **Durations + `animationSpeed`** kept at the top of `hero.ts`; shader time and pose time = timeline time.
- [x] **Loader:** an index.html boot loader (pure CSS, no fonts/JS/images) appears instantly, then hands over to the Angular loader with the same design showing **real** download progress of the GLB (indeterminate when the size is unknown). Skip works during loading (lands on the final state when ready).
- [x] **Download Resume** action in the hero, shown only when `resume.pdf` exists (shared `ResumeService`).
- [x] Static fallback hero = a still rendered from the real 3D scene (`images/hero/hero-poster.webp`); OG image re-rendered too.

## Black-screen flicker — investigation & fix
**Symptom (reported):** the immersive animation turns black for ~1 s every 2–3 s.

**Root cause (identified in code):** several fragment shaders computed
`pow(1.0 - abs(dot(normalize(n), normalize(v))), k)` (energy beam, shockwave sphere). Rounding can make `|dot|` slightly greater than 1, so the base becomes a tiny negative number, and `pow()` of a negative base is **undefined in GLSL: NaN on many GPUs**. A single NaN pixel in the HDR render target is then spread across the whole screen by `UnrealBloomPass`'s blur chain, so the frame turns black. The beam is visible for about one second during each technology entrance (every 1.2–2.8 s), which matches the reported timing.
Contributing undefined behaviour: several `smoothstep(edge0, edge1, x)` calls with `edge0 > edge1` (undefined in GLSL), and point sizes divided by `-mv.z` with no lower bound.

**Fix:**
1. Clamped the fresnel term (`clamp(..., 0.0, 1.0)`) in every shader that uses `pow`.
2. Rewrote every reversed `smoothstep` as `1.0 - smoothstep(lo, hi, x)`.
3. Bounded point-size divisions with `max(-mv.z, 0.25)`.
4. Added a **NaN/Inf guard pass** (`ShaderPass`) between the render and bloom passes, so a stray non-finite pixel can never blank the frame again on any GPU.
5. Related hardening: `renderer.compile()` before the first frame (no shader-compile stalls mid-animation); `setSize()` only when the canvas size really changes; one render loop and one renderer per hero; the WebGL support probe now checks once and releases its context (browsers cap live contexts).

**Verification and limits:** the bug could **not** be reproduced in the headless test browser, because SwiftShader evaluates the NaN case differently from hardware GPUs. Before and after the fix, scans of 153 and 169 seeked frames showed no black frames, and natural playback showed none either. The fix addresses the identified root cause, but please confirm on the GPU where you saw the flicker.

## Round 4 — 3D character removed (2026-12-09)
Targeted change only; nothing else was redesigned.
- **Removed:** the rigged character, clothing, glasses, hair, laptop, skeletal poses, the rim glow and face light tied to him, the GLTF model loader, `public/models/character/developer-character.glb` (~1.5 MB, no longer downloaded) and the `tools/character/` build pipeline.
- **Added:** one small procedural energy point in front of the workstation (`orb` in `hero-scene.ts`, a core mesh and a glow sprite). Each technology now flows into it instead of the chest; it takes the technology's colour, flares and grows slightly; it peaks during the rain and fades to exactly 0 in the final reveal.
- **Loader:** hides on the first rendered frame (there is no model download left to measure, so the bar is indeterminate and much shorter).
- **Unchanged:** camera shots, every duration and `animationSpeed`, all editable text, logo descent order, rain, environment, lighting (except the character-only lights), autoplay, Replay, Skip Intro, both modes, all sections, responsive layout, SCSS architecture.
- **Files changed:** `hero.ts`, `hero.html`, `hero-scene.ts`, `styles/features/_hero.scss` (unused percentage style removed), the hero poster and social image (re-rendered without the character), and the docs.
- **Verified:** intro frames at desktop and 390×844; autoplay, same-session reload, 3 replays, Skip during absorption and rain, resize, Recruiter ↔ Immersive, slow network; residual effects after the end = 0 (energy point, energy light, core, beam); 0 black frames in a 44-frame scan; 0 page errors; production build passes.

## Architecture decisions (unchanged unless noted)
- Standalone components, zoneless, signals. `UiStateService` (mode, intro state, replay). **New:** `ResumeService` (shared resume availability).
- Constants only for projects / experience / skills.
- `hero.ts` = text, timings, timeline, lifecycle; `hero-scene.ts` = Three.js scene, energy effects and the energy point; `hero-logos.ts` = logos/rain atlas.
- Centralized SCSS (`src/app/styles`).

## Build status
`npx ng build` (production): success (see the final section of the delivery message for sizes).

## Verification performed (headless Chrome + SwiftShader)
- Intro frames at 0.3 / 2.3 / 3.6 / 4.6 / 6.1 / 9.6 / 12.5 / 14.6 / 16.7 s (desktop) and 4.6 / 16.7 s (390×844)
- Natural playback to completion; replay; skip; skip during loading; same-session reload lands on the final state
- Recruiter toggle disposes both canvases (0); returning recreates them
- Skills 3D model, project detail route, zero page errors
- Full-page captures at 1366×768 (reduced motion → poster), 1920×1080 Recruiter Mode, 390×844
- **Not measured:** real-GPU FPS, Lighthouse, real phones, the flicker on real hardware.

## Regenerating the poster
After changing the scene or final shot: serve a dev build, seek the timeline to its end, hide the UI, screenshot at 1600×900 → `public/images/hero/hero-poster.webp`, and at 1200×630 with the title → `og-cover.jpg`.

## Known issues / honest limits
- Real-GPU frame rate, Lighthouse and real phones have not been measured here.

## Pending (owner)
1. Real photos → `public/images/profile/profile.webp` and `about.webp`
2. `public/documents/resume.pdf`
3. Email / WhatsApp in `contact.ts`
4. Confirm or remove the three metrics
5. Project screenshots
6. Re-send any part of the refinement brief after section 17, if there was more

## Exact next action
Run `npm start` on your machine and watch the intro once on your GPU (flicker, glow levels). Then add your photos, resume, email and WhatsApp.
