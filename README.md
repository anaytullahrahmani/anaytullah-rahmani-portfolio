# MD Anaytullah Rahmani — The Rise of an Engineer

Immersive developer portfolio built with **Angular 21**, **Angular Material**, **Three.js** and **GSAP**.

## Run
```bash
npm install
npm start          # http://localhost:4200
npm run build      # production build → dist/anaytullah-portfolio/browser
```
Deploy the `browser` folder. On Vercel, `vercel.json` already rewrites deep links such as `/projects/hospozone`.

## Where to change things
| I want to… | Edit |
|---|---|
| Retime the intro / change its speed | Properties at the top of `src/app/features/home/hero/hero.ts` (`animationSpeed`, `angularDuration`, …; all in seconds) |
| Change cinematic text ("The Rise of an Engineer", labels, loader text) | Text properties at the very top of `hero.ts` (`heroTitle`, `angularText`, `loadingTitle`, …). The index.html boot loader has its own static copy |
| Add your photos | Replace `public/images/profile/profile.webp` (Recruiter Mode) and `about.webp` (About Me) |
| Edit experience, projects or skills | `src/app/shared/constants/*.constants.ts` |
| Add an email / WhatsApp number | `email` / `whatsapp` at the top of `src/app/features/home/contact/contact.ts` |
| Publish a confirmed metric | `metricConfirmed: true` on that project in `projects.constants.ts` |
| Add the resume | Put the file at `public/documents/resume.pdf` (detected automatically) |
| Add a project screenshot | Add the image to `public/images/projects/`, then set `image` + `imageIsPlaceholder: false` |
| Change the navigation | `src/app/layouts/main-layout/header/header.html` (plain links) |
| Change styles | `src/app/styles/features/_<section>.scss`; colours in `_variable.scss` |

## Useful URLs
- `/?mode=recruiter`: opens directly in Recruiter Mode (good for job applications)
- `/projects/<slug>`: project detail pages

## Structure
```
src/app/
  core/services/          ui-state.service.ts (mode, intro state), icons.ts (inline SVG icons)
  features/home/          hero (hero.ts timeline · hero-scene.ts Three.js · hero-logos.ts), about, skills, experience, projects, education, resume, contact
  features/project-details/
  layouts/main-layout/    header, footer
  shared/constants/       projects, experience, skills
  shared/components/      project-visual (screenshot or labelled conceptual illustration)
  styles/                 all.scss + partials + features/
```

See `DESIGN_SPEC.md` for the design and storyboard, `ASSET_MANIFEST.md` for placeholders and missing assets, and `PROJECT_PROGRESS.md` to resume work.
