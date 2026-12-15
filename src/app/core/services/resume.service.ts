import { Injectable, signal } from '@angular/core';
import { aboutMe } from '../../shared/constants/global.constants';

/**
 * Checks once whether public/documents/resume.pdf exists, so the hero and the
 * Resume section can both show View / Download only when the file is really there.
 */
@Injectable({ providedIn: 'root' })
export class ResumeService {
  readonly me = aboutMe;
  readonly url = this.me.resume;
  readonly fileName = 'MD-Anaytullah-Rahmani-Resume.pdf';
  readonly status = signal<'checking' | 'available' | 'missing'>('checking');

  private started = false;

  check(): void {
    if (this.started) return;
    this.started = true;
    fetch(this.url, { method: 'HEAD', cache: 'no-store' })
      .then((res) => {
        const type = res.headers.get('content-type') ?? '';
        // SPA hosts answer unknown paths with index.html, so check the type too.
        this.status.set(res.ok && type.includes('pdf') ? 'available' : 'missing');
      })
      .catch(() => this.status.set('missing'));
  }
}
