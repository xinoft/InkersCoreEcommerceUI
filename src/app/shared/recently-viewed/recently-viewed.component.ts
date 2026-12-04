import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, switchMap } from 'rxjs';
import { RecentlyViewedService } from '../services/recently-viewed.service';

/** Presents the latest actual products in either the details sidebar or the template modal. */
@Component({
  selector: 'app-recently-viewed', standalone: false,
  templateUrl: './recently-viewed.component.html',
  styleUrl: './recently-viewed.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecentlyViewedComponent {
  readonly excludeProductId = input<number | null>(null);
  readonly modal = input(false);
  private readonly history = inject(RecentlyViewedService);
  private readonly selection = computed(() => this.history.ids().filter(id => id !== this.excludeProductId()));
  readonly state = toSignal(toObservable(this.selection).pipe(
    distinctUntilChanged((a, b) => a.length === b.length && a.every((id, index) => id === b[index])),
    switchMap(ids => this.history.load(ids)),
  ), { initialValue: { loading: false, items: [] } });
}
