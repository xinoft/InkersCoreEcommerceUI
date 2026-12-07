import { Component, ChangeDetectionStrategy, signal } from '@angular/core';

/** Shared storefront footer, including the store introduction and social gallery. */
@Component({
 selector: 'app-footer',
 standalone: false,
 templateUrl: './footer.component.html',
 styleUrl: './footer.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class FooterComponent {
  readonly expanded = signal<ReadonlySet<string>>(new Set());

  /** Toggles the mobile link group without changing desktop visibility. */
  toggleGroup(group: string): void {
    this.expanded.update(current => {
      const next = new Set(current);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  }
}
