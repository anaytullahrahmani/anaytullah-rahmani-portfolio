import { Component, computed, effect, inject, input } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { GITHUB_PROFILE, PROJECTS } from '../../shared/constants/projects.constants';
import { ProjectVisual } from '../../shared/components/project-visual/project-visual';

@Component({
  selector: 'app-project-details',
  imports: [RouterLink, MatButtonModule, MatIconModule, ProjectVisual],
  templateUrl: './project-details.html',
})
export class ProjectDetails {
  /** Bound from the :slug route param (withComponentInputBinding). */
  readonly slug = input.required<string>();

  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  protected readonly github = GITHUB_PROFILE;

  protected readonly project = computed(() => PROJECTS.find((p) => p.slug === this.slug()));
  protected readonly next = computed(() => {
    const i = PROJECTS.findIndex((p) => p.slug === this.slug());
    return PROJECTS[(i + 1) % PROJECTS.length];
  });

  constructor() {
    effect(() => {
      const p = this.project();
      this.title.setTitle(p ? `${p.name} — MD Anaytullah Rahmani` : 'Project not found — MD Anaytullah Rahmani');
      if (p) {
        this.meta.updateTag({ name: 'description', content: p.overview });
      }
    });
  }
}
