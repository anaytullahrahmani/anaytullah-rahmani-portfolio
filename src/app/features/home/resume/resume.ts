import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ResumeService } from '../../../core/services/resume.service';
import { aboutMe } from '../../../shared/constants/global.constants';
@Component({
  selector: 'app-resume',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './resume.html',
  styleUrl: './resume.scss',
})
export class Resume {
  /** Drop the PDF at public/documents/resume.pdf — the section switches on automatically. */
 // protected readonly resume = inject(ResumeService);
 public readonly me = aboutMe;
  constructor() {
    // this.resume.check();
    let a = this.me.resume;
    debugger
  }

//   downloadResume(): void {
//   const link = document.createElement('a');
//   link.href = this.me.resume;
//   link.download = 'Anaytullah_Rahmani_Angular_Developer_Resume.pdf';
//   link.click();
// }
}
