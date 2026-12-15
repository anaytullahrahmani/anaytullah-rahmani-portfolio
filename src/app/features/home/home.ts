import { Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { Hero } from './hero/hero';
import { About } from './about/about';
import { Skills } from './skills/skills';
import { Experience } from './experience/experience';
import { Projects } from './projects/projects';
import { Education } from './education/education';
import { Resume } from './resume/resume';
import { Contact } from './contact/contact';

@Component({
  selector: 'app-home',
  imports: [Hero, About, Skills, Experience, Projects, Education, Resume, Contact],
  templateUrl: './home.html',
})
export class Home {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.scrollToFragment();
      this.enableReveals();
    });
  }

  private scrollToFragment(): void {
    const id = location.hash.slice(1);
    if (id) {
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
    }
  }

  /** Controlled scroll-based reveals. Normal scrolling is never hijacked. */
  private async enableReveals(): Promise<void> {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
    gsap.registerPlugin(ScrollTrigger);
    const root = this.host.nativeElement;
    root.classList.add('ar-reveals-on');

    const ctx = gsap.context(() => {
      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 88%',
        once: true,
        onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', overwrite: true }),
      });
    }, root);

    // Content can change height (mode switch, images) — keep trigger positions right.
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(root);

    this.destroyRef.onDestroy(() => {
      ro.disconnect();
      ctx.revert();
      root.classList.remove('ar-reveals-on');
    });
  }
}
