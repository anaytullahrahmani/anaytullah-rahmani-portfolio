import { Component } from '@angular/core';
import { aboutMe } from '../../../shared/constants/global.constants';

@Component({
  selector: 'app-about',
  templateUrl: './about.html',
})
export class About {
   public readonly me = aboutMe
}
