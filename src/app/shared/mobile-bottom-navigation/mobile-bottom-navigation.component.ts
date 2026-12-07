import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductComparisonService } from '../services/product-comparison.service';
import { WishlistService } from '../services/wishlist.service';

/** Permanent mobile navigation shared by every storefront route. */
@Component({
  selector: 'app-mobile-bottom-navigation',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './mobile-bottom-navigation.component.html',
  styleUrl: './mobile-bottom-navigation.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileBottomNavigationComponent {
  readonly comparison = inject(ProductComparisonService);
  readonly wishlist = inject(WishlistService);
}
