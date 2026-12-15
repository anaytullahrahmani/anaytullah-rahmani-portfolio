import { Injectable, signal } from '@angular/core';

export type ViewMode = 'immersive' | 'recruiter';

/**
 * Small piece of shared UI state used by the header, hero and sections.
 * Kept intentionally tiny: view mode, intro status and a replay request counter.
 */
@Injectable({ providedIn: 'root' })
export class UiStateService {
  private readonly modeKey = 'ar-view-mode';

  readonly mode = signal<ViewMode>(this.readMode());
  readonly introPlaying = signal(false);
  readonly replayRequest = signal(0);

  setMode(mode: ViewMode): void {
    this.mode.set(mode);
    try {
      localStorage.setItem(this.modeKey, mode);
    } catch {
      // Storage can be unavailable (private mode); the mode still works for this visit.
    }
  }

  toggleMode(): void {
    this.setMode(this.mode() === 'immersive' ? 'recruiter' : 'immersive');
  }

  requestReplay(): void {
    if (this.mode() !== 'immersive') {
      this.setMode('immersive');
    }
    this.replayRequest.update((n) => n + 1);
  }

  private readMode(): ViewMode {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('mode') === 'recruiter') {
        return 'recruiter';
      }
      return localStorage.getItem(this.modeKey) === 'recruiter' ? 'recruiter' : 'immersive';
    } catch {
      return 'immersive';
    }
  }
}
