import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { UiStateService } from '../../../core/services/ui-state.service';
import { SKILL_CATEGORIES } from '../../../shared/constants/skills.constants';
import type { SkillsScene } from './skills-scene';

@Component({
  selector: 'app-skills',
  templateUrl: './skills.html',
})
export class Skills {
  protected readonly ui = inject(UiStateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly categories = SKILL_CATEGORIES;
  protected readonly activeId = signal(SKILL_CATEGORIES[0].id);
  protected readonly pickedSkill = signal<string | null>(null);
  protected readonly active = computed(() => this.categories.find((c) => c.id === this.activeId())!);
  protected readonly show3d = signal(false);

  private scene?: SkillsScene;
  private cleanup?: () => void;

  constructor() {
    const ready = signal(false);
    afterNextRender(() => ready.set(true));

    effect(() => {
      if (!ready()) return;
      const immersive = this.ui.mode() === 'immersive';
      untracked(() => (immersive ? this.init3d() : this.destroy3d()));
    });

    this.destroyRef.onDestroy(() => this.destroy3d());
  }

  protected select(id: string, skill: string | null = null): void {
    this.activeId.set(id);
    this.pickedSkill.set(skill);
    this.scene?.setActive(id);
  }

  private async init3d(): Promise<void> {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = matchMedia('(max-width: 760px)').matches;
    if (reduced || small || this.scene) return;
    this.show3d.set(true);
    await new Promise((r) => requestAnimationFrame(r));
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas || this.ui.mode() !== 'immersive') return;

    try {
      const { SkillsScene } = await import('./skills-scene');
      const scene = new SkillsScene(canvas, this.categories, (cat, skill) => this.select(cat, skill));
      this.scene = scene;
      scene.setActive(this.activeId());

      const ro = new ResizeObserver(() => {
        const r = canvas.getBoundingClientRect();
        scene.resize(r.width, r.height);
      });
      ro.observe(canvas);
      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? scene.start() : scene.stop()));
      io.observe(canvas);
      this.cleanup = () => {
        ro.disconnect();
        io.disconnect();
      };
    } catch (err) {
      console.error('Skills 3D view unavailable; HTML view remains.', err);
      this.show3d.set(false);
    }
  }

  private destroy3d(): void {
    this.cleanup?.();
    this.cleanup = undefined;
    this.scene?.dispose();
    this.scene = undefined;
    this.show3d.set(false);
  }
}
