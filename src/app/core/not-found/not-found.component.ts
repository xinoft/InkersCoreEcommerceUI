import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { TemplatePage } from '../template-page';
/** Presents unknown URLs as not found rather than silently redirecting crawlers to the homepage. */
@Component({ selector: 'app-not-found', imports: [RouterModule, SharedModule], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-header-navigation kind="header" variant="home"></app-header-navigation><app-side-navigation kind="mobile" variant="home"></app-side-navigation><app-side-cart kind="cart" variant="home"></app-side-cart><main class="container rbt-section-gap text-center"><h1>Page not found</h1><p>The page may have moved or is no longer available.</p><a routerLink="/products" class="rbt-btn rbt-btn-sm">Browse products</a></main><app-footer></app-footer>` })
export class NotFoundComponent extends TemplatePage { protected override readonly pageTitle = 'Page not found'; }
