import { Component, afterNextRender, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UiStateService } from '../../core/services/ui-state.service';
import { Header } from './header/header';
import { Footer } from './footer/footer';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, Footer],
  templateUrl: './main-layout.html',
})
export class MainLayout {
  private readonly ui = inject(UiStateService);
  protected readonly modeClass = computed(() => `ar-mode-${this.ui.mode()}`);

  constructor() {
    // Hand over from the index.html boot loader once Angular has rendered.
    // The hero shows its own loader (same design, real progress) while the 3D scene loads.
    afterNextRender(() => {
      const boot = document.getElementById('ar-boot');
      if (!boot) return;
      boot.classList.add('is-done');
      setTimeout(() => boot.remove(), 500);
    });
  }
}
