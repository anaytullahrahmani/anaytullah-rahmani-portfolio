import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { filter } from 'rxjs';
import {aboutMe} from '../../../shared/constants/global.constants';
import { UiStateService } from '../../../core/services/ui-state.service';

@Component({
  selector: 'app-header',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './header.html',
})
export class Header {
  protected readonly ui = inject(UiStateService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly active = signal('home');
  protected readonly menuOpen = signal(false);
  protected readonly scrolled = signal(false);

  public  readonly Me = aboutMe;

  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => {
      const onScroll = () => this.scrolled.set(window.scrollY > 24);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();

      const sub = this.router.events
        .pipe(filter((e) => e instanceof NavigationEnd))
        .subscribe(() => setTimeout(() => this.observeSections(), 300));
      this.observeSections();

      this.destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        sub.unsubscribe();
        this.observer?.disconnect();
      });
    });
  }

  /** Smooth-scroll to a homepage section, navigating home first when needed. */
  protected go(id: string, event: Event): void {
    event.preventDefault();
    this.menuOpen.set(false);
    const scroll = () => document.getElementById(id)?.scrollIntoView({ block: 'start' });
    if (this.router.url.split('#')[0].split('?')[0] === '/') {
      scroll();
      history.replaceState(null, '', id === 'home' ? '/' : `#${id}`);
    } else {
      this.router.navigate(['/'], { fragment: id === 'home' ? undefined : id });
    }
  }

  protected toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  private observeSections(): void {
    this.observer?.disconnect();
    const sections = document.querySelectorAll<HTMLElement>('main section[id]');
    if (!sections.length) {
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            this.active.set(entry.target.id);
          }
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((s) => this.observer!.observe(s));
  }
}
