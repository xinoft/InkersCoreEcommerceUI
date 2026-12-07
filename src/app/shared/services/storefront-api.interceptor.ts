import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Public storefront API origin; empty means the development same-origin proxy. */
export const STOREFRONT_API_ORIGIN = new InjectionToken<string>('STOREFRONT_API_ORIGIN', {
  providedIn: 'root',
  factory: () => environment.apiOrigin,
});

/** Routes only storefront API requests and retains session/CSRF cookies across trusted origins. */
export const storefrontApiInterceptor: HttpInterceptorFn = (request, next) => {
  const origin = inject(STOREFRONT_API_ORIGIN);
  if (!origin || !/^\/api\/ecommerce(?:\/|\?|$)/.test(request.url)) return next(request);
  return next(request.clone({ url: origin + request.url, withCredentials: true }));
};
