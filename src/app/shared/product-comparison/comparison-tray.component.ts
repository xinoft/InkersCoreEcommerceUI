import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductComparisonService } from '../services/product-comparison.service';
import { ComparisonImageComponent } from './comparison-image.component';

/** Keeps the supplied bottom comparison panel functional throughout storefront navigation. */
@Component({ selector: 'app-comparison-tray', standalone: true, imports: [RouterLink, ComparisonImageComponent],
  templateUrl: './comparison-tray.component.html', styleUrl: './comparison-tray.component.css', changeDetection: ChangeDetectionStrategy.OnPush })
export class ComparisonTrayComponent { readonly comparison = inject(ProductComparisonService); }
