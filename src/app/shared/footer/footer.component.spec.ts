import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FooterComponent } from './footer.component';
import { SocialLinksService } from '../services/social-links.service';

describe('Shared storefront footer', () => {
  it('keeps policy and contact navigation accessible without the retired footer sections', () => {
    TestBed.configureTestingModule({ declarations: [FooterComponent], schemas: [NO_ERRORS_SCHEMA], providers: [
      { provide: SocialLinksService, useValue: { links: signal([{ platform: 'instagram', label: 'Instagram', icon: 'fa-instagram', url: 'https://instagram.com/hugzy' }]) } }
    ] });
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.rbt-collapsible-content-section')).toBeNull();
    expect(element.querySelectorAll('footer')).toHaveLength(1);
    expect(element.querySelector('footer.rbt-footer-style-three')).not.toBeNull();
    expect(element.querySelector('footer.rbt-footer-style-ten')).toBeNull();
    expect(element.querySelector('footer .rbt-insta-slider-activation')).toBeNull();
    expect(element.querySelectorAll('.footer-links a')).toHaveLength(5);
    expect(element.querySelector('.footer-links')?.getAttribute('aria-label')).toBe('Footer links');
    expect(element.querySelector('.footer-contact-link')?.textContent).toBe('Contact Us');
    expect(element.querySelectorAll('.rbt-social-icon-list a')).toHaveLength(1);
    expect(element.querySelector('.rbt-social-icon-list a')?.getAttribute('href')).toBe('https://instagram.com/hugzy');
    expect(element.querySelector('.rbt-social-icon-list a')?.getAttribute('rel')).toContain('noopener');
    expect(element.querySelector('address')).toBeNull();
  });
  it('hides the Follow Us heading and social row when no links are configured', () => {
    TestBed.configureTestingModule({ declarations: [FooterComponent], schemas: [NO_ERRORS_SCHEMA], providers: [
      { provide: SocialLinksService, useValue: { links: signal([]) } }
    ] });
    const fixture = TestBed.createComponent(FooterComponent); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.footer-social-row')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.footer-links a')).toHaveLength(5);
  });
});
