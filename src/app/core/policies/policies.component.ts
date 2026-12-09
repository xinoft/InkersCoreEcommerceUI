import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { TemplateRuntimeService } from '../../shared/services/template-runtime.service';
import { TemplatePage } from '../template-page';
import { STORE_CONTACT_ADDRESS } from '../../shared/models/store-contact-details';

/** Presents the store policies on one publicly accessible, anchor-linked page. */
@Component({
  selector: 'app-policies',
  imports: [RouterModule, SharedModule],
  templateUrl: './policies.component.html',
  styleUrl: './policies.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesComponent extends TemplatePage {
  readonly address = STORE_CONTACT_ADDRESS;
  protected override readonly pageTitle = 'Store policies · Hugzy Weaves';

  constructor() {
    super();
    const runtime = inject(TemplateRuntimeService);
    const route = inject(ActivatedRoute);
    const scroller = inject(ViewportScroller);
    let active = true;
    inject(DestroyRef).onDestroy(() => { active = false; });
    // Fonts and the template header can change mobile text wrapping after the router scrolls.
    afterNextRender(async () => {
      try {
        await runtime.load();
        await document.fonts.ready;
        requestAnimationFrame(() => {
          const fragment = route.snapshot.fragment;
          if (active && fragment) scroller.scrollToAnchor(fragment);
        });
      } catch { /* TemplatePage reports runtime loading errors. */ }
    });
  }
}
