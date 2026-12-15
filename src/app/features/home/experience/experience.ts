import { Component } from '@angular/core';
import { EXPERIENCE } from '../../../shared/constants/experience.constants';

@Component({
  selector: 'app-experience',
  templateUrl: './experience.html',
})
export class Experience {
  protected readonly items = EXPERIENCE;
}
