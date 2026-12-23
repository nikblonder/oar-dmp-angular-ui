import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { SectionCardComponent } from './section-card.component';

@Component({
  template: `<app-section-card id="s1" number="1" heading="Overview" description="About the plan.">
    <span class="projected">content</span>
  </app-section-card>`
})
class HostComponent { }

describe('SectionCardComponent', () => {
  it('shows the number, heading, description and projected content', async () => {
    await TestBed.configureTestingModule({
      declarations: [SectionCardComponent, HostComponent]
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('.oar-section-card__num')?.textContent).toBe('1');
    expect(el.querySelector('h2')?.textContent).toBe('Overview');
    expect(el.querySelector('p')?.textContent).toBe('About the plan.');
    expect(el.querySelector('.oar-section-card__body .projected')).not.toBeNull();
    expect(el.querySelector('app-section-card')?.hasAttribute('title')).toBe(false);
  });
});
