import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { UiStateService } from '../../../core/services/ui-state.service';
import { GITHUB_PROFILE, PROJECTS } from '../../../shared/constants/projects.constants';
import { ProjectVisual } from '../../../shared/components/project-visual/project-visual';

@Component({
  selector: 'app-projects',
  imports: [RouterLink, MatButtonModule, MatIconModule, ProjectVisual],
  templateUrl: './projects.html',
})
export class Projects {
  protected readonly ui = inject(UiStateService);
  protected readonly github = GITHUB_PROFILE;
  protected readonly enterprise = PROJECTS.filter((p) => p.kind === 'enterprise');
  protected readonly personal = PROJECTS.filter((p) => p.kind === 'personal');

  protected readonly index = signal(0);
  protected readonly current = computed(() => this.personal[this.index()]);

  protected show(i: number): void {
    this.index.set((i + this.personal.length) % this.personal.length);
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.show(this.index() + 1);
      this.focusTab();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.show(this.index() - 1);
      this.focusTab();
    }
  }

  private focusTab(): void {
    queueMicrotask(() => document.getElementById(`exhibit-tab-${this.index()}`)?.focus());
  }
}
