import { Component, computed, input } from '@angular/core';
import { Project } from '../../constants/projects.constants';

/**
 * Shows a project's screenshot when one exists; otherwise a clearly labelled
 * conceptual illustration. Used by the projects section and the detail page.
 */
@Component({
  selector: 'app-project-visual',
  templateUrl: './project-visual.html',
})
export class ProjectVisual {
  readonly project = input.required<Project>();

  protected readonly variant = computed(() => {
    const slug = this.project().slug;
    if (slug === 'interview-offer-management') return 'pipeline';
    if (slug === 'leave-management-admin') return 'calendar';
    if (slug === 'reusable-ui-component-library') return 'components';
    if (slug === 'social-media-manager') return 'dashboard';
    return 'site';
  });

  protected readonly caption = computed(() =>
    this.project().kind === 'enterprise' ? 'Conceptual interface illustration' : 'Preview placeholder — not a screenshot',
  );

  protected readonly bars = [62, 38, 80, 54, 70, 44, 90];
  protected readonly days = Array.from({ length: 35 }, (_, i) => (i * 7 + 3) % 5);
}
