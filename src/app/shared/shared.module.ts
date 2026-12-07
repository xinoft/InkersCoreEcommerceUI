import { HomepageTopSellingComponent } from './homepage-top-selling/homepage-top-selling.component';
import { StorefrontSearchComponent } from './storefront-search/storefront-search.component';
import { HomepageYoutubeShortsComponent } from './homepage-youtube-shorts/homepage-youtube-shorts.component';
import { HomepageInstagramReelsComponent } from './homepage-instagram-reels/homepage-instagram-reels.component';
import { ComparisonButtonComponent } from './product-comparison/comparison-button.component';
import { ComparisonImageComponent } from './product-comparison/comparison-image.component';
import { RecentlyViewedComponent } from './recently-viewed/recently-viewed.component';
import { ProductCrossSellsComponent } from './product-cross-sells/product-cross-sells.component';
import { ProductAlternativesComponent } from './product-alternatives/product-alternatives.component';
import { ProductRatingComponent } from './product-rating/product-rating.component';
import { ProductBadgesComponent } from './product-badges/product-badges.component';
import { HomepageLookbookComponent } from './homepage-lookbook/homepage-lookbook.component';
import { HomepageWeeklyItemComponent } from './homepage-weekly-item/homepage-weekly-item.component';
import { HomepageBannersComponent } from './homepage-banners/homepage-banners.component';
import { HomepageClearanceComponent } from './homepage-clearance/homepage-clearance.component';
import { HomepageRecommendationsComponent } from './homepage-recommendations/homepage-recommendations.component';
import { HomepageRecommendedCardComponent } from './homepage-recommendations/homepage-recommended-card.component';
import { HomepageCollectionComponent } from './homepage-collection/homepage-collection.component';
import { HomepageCarouselComponent } from './homepage-carousel/homepage-carousel.component';
import { HomepageHeroComponent } from './homepage-hero/homepage-hero.component';
import { ProductQuickViewComponent } from './product-quick-view/product-quick-view.component';
import { CartCouponComponent } from './cart-coupon/cart-coupon.component';
import { AccountSidebarComponent } from './account-sidebar/account-sidebar.component';
import { ProductPriceComponent } from './product-price/product-price.component';
import { AddToCartComponent } from './add-to-cart/add-to-cart.component';
import { CartItemsComponent } from './cart-items/cart-items.component';
import { CartQuantityComponent } from './cart-quantity/cart-quantity.component';
import { WishlistButtonComponent } from './wishlist-button/wishlist-button.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HeaderNavigationComponent } from './header-navigation/header-navigation.component';
import { TemplateUtilitiesComponent } from './template-utilities/template-utilities.component';
import { SideNavigationComponent } from './side-navigation/side-navigation.component';
import { SideCartComponent } from './side-cart/side-cart.component';
import { TemplateOverlaysComponent } from './template-overlays/template-overlays.component';
import { FooterComponent } from './footer/footer.component';
import { CustomerReviewsComponent } from './customer-reviews/customer-reviews.component';
import { SimilarProductsComponent } from './similar-products/similar-products.component';
import { ProductSimilarItemsComponent } from './product-similar-items/product-similar-items.component';
import { CategoryNavigationComponent } from './category-navigation/category-navigation.component';
import { ProductCatalogComponent } from './product-catalog/product-catalog.component';
import { ProductCardComponent } from './product-card/product-card.component';
import { StockWarningComponent } from './stock-warning/stock-warning.component';

const COMPONENTS = [ProductSimilarItemsComponent, RecentlyViewedComponent, HomepageTopSellingComponent, ProductCrossSellsComponent, ProductAlternativesComponent, HomepageLookbookComponent, HomepageWeeklyItemComponent, HomepageClearanceComponent, HomepageRecommendationsComponent, HomepageRecommendedCardComponent,HomepageCarouselComponent, ProductQuickViewComponent, AccountSidebarComponent, WishlistButtonComponent, ProductPriceComponent, AddToCartComponent, CartItemsComponent, CartQuantityComponent, HeaderNavigationComponent, TemplateUtilitiesComponent, SideNavigationComponent, SideCartComponent, TemplateOverlaysComponent, FooterComponent, CustomerReviewsComponent, SimilarProductsComponent, CategoryNavigationComponent, ProductCatalogComponent, ProductCardComponent];
@NgModule({ declarations: COMPONENTS, imports: [StorefrontSearchComponent, HomepageInstagramReelsComponent, HomepageYoutubeShortsComponent, StockWarningComponent, HomepageHeroComponent, ComparisonButtonComponent, ComparisonImageComponent, ProductRatingComponent, ProductBadgesComponent, HomepageBannersComponent, HomepageCollectionComponent, CommonModule, RouterModule, CartCouponComponent], exports: [HomepageInstagramReelsComponent, HomepageYoutubeShortsComponent, StockWarningComponent, HomepageHeroComponent, ComparisonButtonComponent, ComparisonImageComponent, ProductBadgesComponent, HomepageBannersComponent, HomepageCollectionComponent, ...COMPONENTS, CartCouponComponent] })
export class SharedModule {}

