import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FooterComponent } from './footer.component';

describe('Shared storefront footer', () => {
  it('renders the store introduction and the complete standard footer together', () => {
    TestBed.configureTestingModule({ declarations: [FooterComponent], schemas: [NO_ERRORS_SCHEMA] });
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const introduction = element.querySelector('.rbt-collapsible-content-section');
    expect(introduction?.textContent?.replace(/\s+/g, ' ')).toContain('Your trusted online store for quality products and great deals');
    expect(introduction?.querySelector('.rbt-show-more-btn')?.textContent?.trim()).toBe('Show More');
    expect(element.querySelectorAll('footer')).toHaveLength(1);
    expect(element.querySelector('footer.rbt-footer-style-three')).not.toBeNull();
    expect(element.querySelector('footer.rbt-footer-style-ten')).toBeNull();
    expect(element.querySelector('footer .rbt-insta-slider-activation')).not.toBeNull();
    expect(element.querySelectorAll('app-template-overlays[kind="instaModal"]')).toHaveLength(1);
  });
});
