import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import type { gsap as GsapType } from 'gsap';
import { UiStateService } from '../../../core/services/ui-state.service';
import { ResumeService } from '../../../core/services/resume.service';
import type { HeroScene, Quality } from './hero-scene';
import type { TechId } from './hero-logos';

type Phase = 'loading' | 'playing' | 'done' | 'static';
type Vec = [number, number, number];
interface Shot {
  pos: Vec;
  look: Vec;
}

@Component({
  selector: 'app-hero',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './hero.html',
})
export class Hero {
  // ======================================================================
  //  CINEMATIC TEXT — edit freely. Every label, overlay and the monitor
  //  display in the 3D scene reads from these properties.
  //  (index.html has its own static boot-loader text: it shows before Angular starts.)
  // ======================================================================
  heroTitle = 'The Rise of an Engineer';
  introText = 'Initializing the engineering environment';

  angularText = 'Angular — Core Expertise';
  javascriptText = 'JavaScript';
  typescriptText = 'TypeScript';
  htmlText = 'HTML5';
  cssText = 'CSS3';
  dotnetText = '.NET — Backend Familiarity';

  skillsRainText = 'Powered by Technology';
  finalRevealText = 'Driven by Innovation';

  heroTagline = "I don't just write code. I engineer experiences.";

  loadingTitle = 'Wait for it...';
  loadingText = 'Preparing your experience';

  // ======================================================================
  //  CINEMATIC TIMING — every value is in seconds.
  //  animationSpeed scales the whole master timeline:
  //  0.5 = half speed · 1 = normal · 2 = double · 3 = triple
  // ======================================================================
  animationSpeed = 1;

  introDuration = 1;
  angularDuration = 1.8;
  javascriptDuration = 1.2;
  typescriptDuration = 1.2;
  htmlDuration = 0.95;
  cssDuration = 0.95;
  dotnetDuration = 1.2;
  skillsRainDuration = 2;
  finalRevealDuration = 1;
  // ======================================================================

  protected readonly ui = inject(UiStateService);
  protected readonly resume = inject(ResumeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly progressRef = viewChild<ElementRef<HTMLElement>>('progress');

  protected readonly phase = signal<Phase>('loading');
  protected readonly webglFailed = signal(false);
  /** Skip pressed while still loading: hide the loader now, land on the final state when ready. */
  protected readonly skipRequested = signal(false);
  protected readonly isRecruiter = computed(() => this.ui.mode() === 'recruiter');
  protected readonly usesCanvas = computed(() => !this.isRecruiter() && !this.webglFailed() && this.phase() !== 'static');

  private scene?: HeroScene;
  private gsap?: typeof GsapType;
  private timeline?: gsap.core.Timeline;
  private rafId = 0;
  private visible = true;
  private idleClock = 0;
  private lastFrame = 0;
  private initToken = 0;
  private cleanups: (() => void)[] = [];
  private pendingForce = false;

  constructor() {
    this.resume.check();
    const ready = signal(false);
    afterNextRender(() => ready.set(true));

    // React to mode switches (Immersive <-> Recruiter) once the view exists.
    effect(() => {
      if (!ready()) return;
      const recruiter = this.isRecruiter();
      untracked(() => (recruiter ? this.teardown('static') : this.start()));
    });

    // Header "Replay intro" requests.
    let lastReplay = this.ui.replayRequest();
    effect(() => {
      const n = this.ui.replayRequest();
      if (n !== lastReplay) {
        lastReplay = n;
        untracked(() => this.replay());
      }
    });

    this.destroyRef.onDestroy(() => this.teardown('static'));
  }

  // ------------------------------------------------------------ controls
  protected skip(): void {
    if (!this.timeline) {
      this.skipRequested.set(true);
      return;
    }
    this.timeline.progress(1, true).pause();
    this.onIntroComplete();
  }

  protected replay(): void {
    window.scrollTo({ top: 0 });
    if (this.isRecruiter()) {
      return;
    }
    if (!this.scene) {
      this.pendingForce = true;
      this.start(true);
      return;
    }
    this.skipRequested.set(false);
    this.playIntro();
  }

  /** Shared by the automatic first playback and Replay Intro: assets are reused. */
  private playIntro(): void {
    if (!this.timeline || !this.scene) return;
    this.scene.idle = 0;
    this.idleClock = 0;
    this.phase.set('playing');
    this.ui.introPlaying.set(true);
    this.timeline.timeScale(this.animationSpeed).restart();
  }

  protected scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }

  // ------------------------------------------------------------ lifecycle
  private async start(force = false): Promise<void> {
    if (this.scene) {
      return;
    }
    force = force || this.pendingForce;
    this.pendingForce = false;
    const token = ++this.initToken;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if ((reducedMotion && !force) || !this.hasWebGL()) {
      this.webglFailed.set(!this.hasWebGL());
      this.phase.set('static');
      return;
    }

    this.phase.set('loading');
    // Let Angular render the canvas element first.
    await new Promise((r) => requestAnimationFrame(r));
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) {
      this.phase.set('static');
      return;
    }

    try {
      const [{ HeroScene }, { gsap }] = await Promise.all([import('./hero-scene'), import('gsap')]);
      if (token !== this.initToken) {
        return;
      }
      const quality: Quality = this.isLowPower() ? 'low' : 'high';
      const scene = new HeroScene(canvas, quality, { systemTitle: this.heroTitle });
      this.scene = scene;
      this.gsap = gsap;
      this.bindViewport(canvas);
      this.buildTimeline();
      // Compile every shader before the first frame so nothing stalls mid-animation.
      scene.renderer.compile(scene.scene, scene.camera);

      // Draw the first real frame of the intro (initial state) before the loader leaves,
      // so there is never a blank frame between loading and the animation.
      this.timeline!.pause(0.001);
      scene.render(0.001);
      this.lastFrame = performance.now();
      this.loop();
      if (this.skipRequested()) {
        this.skip();          // the visitor explicitly skipped while assets were loading
      } else {
        this.playIntro();     // first visit, every visit: the cinematic plays automatically
      }
    } catch (err) {
      console.error('Hero 3D scene failed, showing static hero instead.', err);
      this.teardown('static');
      this.webglFailed.set(true);
    }
  }

  private teardown(next: Phase): void {
    this.initToken++;
    cancelAnimationFrame(this.rafId);
    this.timeline?.kill();
    this.timeline = undefined;
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
    this.scene?.dispose();
    this.scene = undefined;
    this.ui.introPlaying.set(false);
    this.phase.set(next);
  }

  private onIntroComplete(): void {
    this.skipRequested.set(false);
    this.phase.set('done');
    this.ui.introPlaying.set(false);
    if (this.scene) {
      this.scene.idle = 1;
      this.applyFinalShot();
    }
  }

  /** The one and only render loop of the hero scene. */
  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (!this.scene || !this.visible) {
      return;
    }
    // While the intro plays, shader time IS the master timeline time,
    // so the speed multiplier affects every effect identically.
    const tlTime = this.timeline?.time() ?? 0;
    if (this.phase() !== 'playing') {
      this.idleClock += dt;
    }
    this.scene.render(tlTime + this.idleClock);
    if (this.phase() === 'playing' && this.progressRef()) {
      this.progressRef()!.nativeElement.style.transform = `scaleX(${this.timeline?.progress() ?? 0})`;
    }
  };

  private bindViewport(canvas: HTMLCanvasElement): void {
    const section = this.host.nativeElement.querySelector('.ar-hero') as HTMLElement;
    let lastW = 0;
    let lastH = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      // setSize() clears the drawing buffer — only call it when the size really changed
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      this.scene?.resize(w, h);
      if (this.phase() === 'done') {
        this.applyFinalShot();
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(([entry]) => (this.visible = entry.isIntersecting && !document.hidden));
    io.observe(section);

    const onVisibility = () => {
      this.visible = !document.hidden;
      this.lastFrame = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        this.scene?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      }
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const onLost = (e: Event) => {
      e.preventDefault();
      console.warn('WebGL context lost — switching to the static hero.');
      this.teardown('static');
      this.webglFailed.set(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);

    this.cleanups.push(() => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('webglcontextlost', onLost);
    });
  }

  // ------------------------------------------------------------ timeline
  /**
   * The one camera position used for the whole cinematic sequence: the energy point,
   * the workstation behind it and room above for the descending logos.
   */
  private sequenceShot(): Shot {
    if (this.scene?.isPortrait) {
      return { pos: [0, 1.42, 4.7], look: [0, 1.3, 0] };
    }
    return { pos: [0.22, 1.4, 3.95], look: [0.04, 1.38, 0] };
  }

  /** The single framing adjustment at the end: makes room for the introduction text. */
  private finalShot(): Shot {
    if (this.scene?.isPortrait) {
      return { pos: [0, 1.2, 4.1], look: [0, 0.6, 0] };
    }
    return { pos: [0.3, 1.22, 3.45], look: [0.85, 0.98, 0] };
  }

  private applyFinalShot(): void {
    if (!this.scene) return;
    const { pos, look } = this.finalShot();
    this.scene.camBase.set(...pos);
    this.scene.lookTarget.set(...look);
  }

  private label(id: string): HTMLElement | null {
    return this.host.nativeElement.querySelector(`[data-tech-label="${id}"]`);
  }

  private showLabel(tl: gsap.core.Timeline, id: string, at: number, inDur: number, outAt: number, outDur: number): void {
    const el = this.label(id);
    if (!el) return;
    tl.fromTo(el, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: inDur }, at);
    tl.to(el, { autoAlpha: 0, y: -8, duration: outDur }, outAt);
  }

  private buildTimeline(): void {
    const gsap = this.gsap!;
    const s = this.scene!;
    // immediateRender:false keeps later fromTo() tweens from pre-applying their start values.
    const tl = gsap.timeline({ paused: true, defaults: { immediateRender: false }, onComplete: () => this.onIntroComplete() });
    this.timeline = tl;

    const reveal = this.host.nativeElement.querySelectorAll('[data-hero-reveal]');
    const labels = this.host.nativeElement.querySelectorAll('[data-tech-label]');
    const cam = this.sequenceShot();

    // ---- initial state: re-applied by every play/replay (same logic for both) ----
    tl.call(() => Object.values(s.techs).forEach((fx) => (fx.logo.visible = false)), [], 0);
    tl.set(reveal, { autoAlpha: 0, y: 16 }, 0);
    tl.set(labels, { autoAlpha: 0, y: 12 }, 0);
    tl.set(s.camBase, { x: cam.pos[0], y: cam.pos[1], z: cam.pos[2] }, 0);
    tl.set(s.lookTarget, { x: cam.look[0], y: cam.look[1], z: cam.look[2] }, 0);
    tl.set(s.orb, { level: 0 }, 0);
    tl.set(s.orb.color, { r: 1, g: 0.19, b: 0.34 }, 0);
    tl.set(s.screenShared.uPower, { value: 0 }, 0);
    tl.set(s.screens.map((x) => x.uBoot), { value: 0 }, 0);
    tl.set(s.ambience, { strips: 0, portal: 0 }, 0);
    tl.set(s.dust.uOpacity, { value: 0 }, 0);
    tl.set(s.energyLight, { intensity: 0 }, 0);
    tl.set(s.beam.uOpacity, { value: 0 }, 0);
    tl.set(s.rain.uProgress, { value: 0 }, 0);
    tl.set(s.core.material, { opacity: 0 }, 0);
    tl.set(s.wave.uProgress, { value: 0 }, 0);
    for (const fx of Object.values(s.techs)) {
      tl.set(fx.particles.uProgress, { value: 0 }, 0);
      tl.set(fx.particles.uAura, { value: 0 }, 0);
      tl.set(fx.streams.uOpacity, { value: 0 }, 0);
    }

    // ---- Scene 01 — the studio powers on, he turns from the computers to face us ----
    let t = 0;
    const d0 = this.introDuration;
    tl.to(s.ambience, { strips: 2.2, portal: 1.2, duration: d0 * 0.7, ease: 'power1.in' }, t);
    tl.to(s.screenShared.uPower, { value: 1, duration: d0 * 0.4 }, t);
    tl.to(s.screens.map((x) => x.uBoot), { value: 1, duration: d0 * 0.5, stagger: d0 * 0.12, ease: 'power2.out' }, t);
    tl.to(s.dust.uOpacity, { value: 1, duration: d0 }, t);
    this.showLabel(tl, 'intro', t, d0 * 0.25, t + d0 * 0.8, d0 * 0.2);
    t += d0;

    // ---- Scenes 02–07 — primary technologies, one continuous sequence ----
    const seq: { id: TechId; d: number; primary?: boolean }[] = [
      { id: 'angular', d: this.angularDuration, primary: true },
      { id: 'javascript', d: this.javascriptDuration },
      { id: 'typescript', d: this.typescriptDuration },
      { id: 'html', d: this.htmlDuration },
      { id: 'css', d: this.cssDuration },
      { id: 'dotnet', d: this.dotnetDuration },
    ];
    seq.forEach((step, index) => {
      this.addAbsorption(tl, step.id, t, step.d, index, !!step.primary);
      t += step.d * 0.9; // the next technology starts while the previous energy settles
    });

    // ---- Technology rain: the climax, no pause, camera stays put ----
    const dr = this.skillsRainDuration;
    tl.to(s.rain.uProgress, { value: 1, duration: dr, ease: 'none' }, t);
    tl.to(s.energyLight.color, { r: 1, g: 0.62, b: 0.4, duration: dr * 0.2 }, t);
    tl.to(s.energyLight, { intensity: 10, duration: dr * 0.25 }, t);
    tl.to(s.orb.color, { r: 1, g: 0.62, b: 0.4, duration: dr * 0.2 }, t);
    tl.to(s.orb, { level: 1, duration: dr * 0.9, ease: 'power1.in' }, t);
    tl.to(s.screenShared.uReactColor.value, { r: 1, g: 0.6, b: 0.4, duration: dr * 0.2 }, t);
    tl.fromTo(s.screenShared.uReact, { value: 0 }, { value: 0.45, duration: dr * 0.5, yoyo: true, repeat: 1 }, t);
    tl.to(s.beam.uOpacity, { value: 0, duration: dr * 0.3 }, t);
    this.showLabel(tl, 'rain', t + dr * 0.05, dr * 0.15, t + dr * 0.8, dr * 0.15);
    t += dr;

    // ---- Final reveal: every temporary effect settles, natural light returns ----
    const df = this.finalRevealDuration;
    const fin = this.finalShot();
    tl.to(s.camBase, { x: fin.pos[0], y: fin.pos[1], z: fin.pos[2], duration: df, ease: 'power2.inOut' }, t);
    tl.to(s.lookTarget, { x: fin.look[0], y: fin.look[1], z: fin.look[2], duration: df, ease: 'power2.inOut' }, t);
    tl.to(s.orb, { level: 0, duration: df * 0.8, ease: 'power2.in' }, t);
    tl.to(s.orb.color, { r: 1, g: 0.19, b: 0.34, duration: df * 0.5 }, t);
    tl.to(s.energyLight, { intensity: 0, duration: df * 0.8 }, t);
    tl.to(s.core.material, { opacity: 0, duration: df * 0.5 }, t);
    tl.to(s.beam.uOpacity, { value: 0, duration: df * 0.5 }, t);
    tl.to(s.portalColor, { r: 1, g: 0.19, b: 0.34, duration: df * 0.6 }, t);
    tl.to(s.ambience, { portal: 1.3, strips: 2.4, duration: df * 0.6 }, t);
    tl.to(s.screenShared.uReactColor.value, { r: 1, g: 0.19, b: 0.34, duration: df * 0.4 }, t);
    tl.set(s.rain.uProgress, { value: 1 }, t + df * 0.5);
    for (const fx of Object.values(s.techs)) {
      tl.set(fx.particles.uProgress, { value: 1 }, t + df * 0.5);
      tl.set(fx.particles.uAura, { value: 0 }, t + df * 0.5);
      tl.set(fx.streams.uOpacity, { value: 0 }, t + df * 0.5);
    }
    this.showLabel(tl, 'final', t, df * 0.2, t + df * 0.55, df * 0.2);
    tl.to(reveal, { autoAlpha: 1, y: 0, duration: df * 0.6, stagger: df * 0.06, ease: 'power3.out' }, t + df * 0.35);
  }

  /**
   * One technology: appear above → descend → particles gather → logo becomes energy →
   * energy flows into the central energy point → it flares → settle.
   * Sub-steps are fractions of `d`; the camera never moves here.
   */
  private addAbsorption(tl: gsap.core.Timeline, id: TechId, start: number, d: number, index: number, primary: boolean): void {
    const s = this.scene!;
    const fx = s.techs[id];
    const at = (f: number) => start + d * f;
    const c = fx.color;
    const base = fx.logo.userData['baseScale'] as number;

    // appear above and descend
    tl.set(fx.logo, { visible: true }, at(0));
    tl.set(fx.logoMaterials, { opacity: 1 }, at(0));
    tl.set(fx.logoBody, { emissiveIntensity: 0.18 }, at(0));
    tl.set(fx.halo.material, { opacity: 0 }, at(0));
    tl.fromTo(fx.logo.position, { y: s.logoHover.y + 1.3 }, { y: s.logoHover.y, duration: d * 0.34, ease: 'power3.out' }, at(0));
    tl.fromTo(fx.logo.rotation, { y: primary ? -Math.PI * 2 : -Math.PI }, { y: 0, duration: d * 0.4, ease: 'power2.out' }, at(0));
    tl.fromTo(fx.logo.scale, { x: base * 0.6, y: base * 0.6, z: base * 0.6 }, { x: base, y: base, z: base, duration: d * 0.3 }, at(0));
    tl.to(fx.halo.material, { opacity: primary ? 0.45 : 0.3, duration: d * 0.15 }, at(0.08));
    tl.fromTo(fx.particles.uAura, { value: 0 }, { value: 1, duration: d * 0.2 }, at(0.05));
    this.showLabel(tl, id, at(0.08), d * 0.12, at(0.8), d * 0.12);

    // technology-coloured light and portal
    tl.to(s.energyLight.color, { r: c.r, g: c.g, b: c.b, duration: d * 0.15 }, at(0));
    tl.to(s.energyLight, { intensity: primary ? 16 : 10, duration: d * 0.2 }, at(0.02));
    tl.to(s.beam.uColor.value, { r: c.r, g: c.g, b: c.b, duration: d * 0.12 }, at(0));
    tl.to(s.beam.uOpacity, { value: primary ? 0.7 : 0.4, duration: d * 0.15 }, at(0.02));
    tl.to(s.portalColor, { r: c.r, g: c.g, b: c.b, duration: d * 0.15 }, at(0));
    tl.to(s.ambience, { portal: primary ? 2.4 : 1.8, duration: d * 0.15 }, at(0.02));

    // energy streams, logo dissolves into particles that flow into the chest
    tl.fromTo(fx.streams.uOpacity, { value: 0 }, { value: 0.8, duration: d * 0.1 }, at(0.28));
    tl.fromTo(fx.streams.uFlow, { value: 0 }, { value: 1, duration: d * 0.25, ease: 'power2.in' }, at(0.28));
    tl.to(fx.logoBody, { emissiveIntensity: 0.9, duration: d * 0.12 }, at(0.38));
    tl.to(fx.logo.scale, { x: base * 0.12, y: base * 0.12, z: base * 0.12, duration: d * 0.25, ease: 'power2.in' }, at(0.42));
    tl.to(fx.logo.position, { y: s.logoHover.y - 0.35, duration: d * 0.25, ease: 'power2.in' }, at(0.42));
    tl.to(fx.logoMaterials, { opacity: 0, duration: d * 0.2 }, at(0.47));
    tl.to(fx.halo.material, { opacity: 0, duration: d * 0.15 }, at(0.5));
    tl.fromTo(fx.particles.uProgress, { value: 0 }, { value: 1, duration: d * 0.45, ease: 'power1.in' }, at(0.38));
    tl.to(fx.particles.uAura, { value: 0, duration: d * 0.1 }, at(0.42));
    tl.set(fx.logo, { visible: false }, at(0.72));
    tl.to(fx.streams.uOpacity, { value: 0, duration: d * 0.15 }, at(0.68));

    // absorption: a controlled colour rim, small chest lift, slight hand reaction
    // the energy point takes the technology's colour, flares, and grows a little each time
    const level = Math.min(0.85, 0.32 + index * 0.1);
    tl.to(s.orb.color, { r: c.r, g: c.g, b: c.b, duration: d * 0.1 }, at(0.66));
    tl.to(s.orb, { level: level + 0.25, duration: d * 0.08, ease: 'power2.out' }, at(0.72));
    tl.to(s.orb, { level, duration: d * 0.2, ease: 'sine.inOut' }, at(0.82));
    tl.set(s.core.material.color, { r: c.r, g: c.g, b: c.b }, at(0.7));
    tl.fromTo(s.core.material, { opacity: 0 }, { opacity: primary ? 0.45 : 0.3, duration: d * 0.06 }, at(0.72));
    tl.fromTo(s.core.scale, { x: 0.3, y: 0.3 }, { x: primary ? 0.9 : 0.6, y: primary ? 0.9 : 0.6, duration: d * 0.1 }, at(0.72));
    tl.to(s.core.material, { opacity: 0, duration: d * 0.12 }, at(0.8));
    tl.set(s.wave.uColor.value, { r: c.r, g: c.g, b: c.b }, at(0.72));
    tl.set(s.wave.uStrength, { value: primary ? 0.8 : 0.4 }, at(0.72));
    tl.fromTo(s.wave.uProgress, { value: 0 }, { value: 1, duration: d * (primary ? 0.35 : 0.28), ease: 'power2.out' }, at(0.72));
    tl.set(s.screenShared.uReactColor.value, { r: c.r, g: c.g, b: c.b }, at(0.74));
    tl.fromTo(s.screenShared.uReact, { value: primary ? 0.8 : 0.5 }, { value: 0, duration: d * 0.25 }, at(0.74));
    tl.to(s.beam.uOpacity, { value: 0.1, duration: d * 0.12 }, at(0.8));
  }

  // ------------------------------------------------------------ helpers
  private webglSupport?: boolean;

  /** Checks once and releases the probe context (browsers cap live WebGL contexts). */
  private hasWebGL(): boolean {
    if (this.webglSupport === undefined) {
      try {
        const c = document.createElement('canvas');
        const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
        this.webglSupport = !!gl;
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        this.webglSupport = false;
      }
    }
    return this.webglSupport;
  }

  private isLowPower(): boolean {
    const small = matchMedia('(max-width: 820px)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    const cores = navigator.hardwareConcurrency ?? 8;
    return small || coarse || cores <= 4;
  }

}
