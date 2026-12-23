import { Component, Input } from '@angular/core';

/**
 * Numbered card around one section of the plan (DMP-redesign-plan.md, task 3.1).
 * The content is projected. Styles are global, in src/styles/oar/_card.scss.
 *
 * The input is called `heading`, not `title`, because `title` on an element
 * would also show as a browser tooltip over the whole card.
 */
@Component({
  selector: 'app-section-card',
  templateUrl: './section-card.component.html'
})
export class SectionCardComponent {
  @Input() number: string | number = '';
  @Input() heading: string = '';
  @Input() description: string = '';
}
