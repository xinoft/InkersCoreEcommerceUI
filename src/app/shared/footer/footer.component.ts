import { Component, ChangeDetectionStrategy } from '@angular/core';

/** Shared storefront footer, including the store introduction and social gallery. */
@Component({
 selector: 'app-footer',
 standalone: false,
 templateUrl: './footer.component.html',
 styleUrl: './footer.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class FooterComponent {}
