import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';

/** Reads the global display configuration once per storefront session, not once per product card. */
@Injectable({ providedIn: 'root' })
export class StockWarningService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ECOMMERCE_API_URL);
  readonly enabled = toSignal(this.http.get<{isEnabled:boolean}>(this.api + '/stock-warning').pipe(
    timeout(15000), map(settings => settings.isEnabled === true), catchError(() => of(false))), { initialValue: false });
}
