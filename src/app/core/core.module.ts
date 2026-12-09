import { ProductRatingComponent } from '../shared/product-rating/product-rating.component';
import { CompareComponent } from './compare/compare.component';
import { ComparisonSearchComponent } from './compare/comparison-search.component';
import { ProductReviewsComponent } from './product-details/product-reviews.component';
import { ProductOffersComponent } from './product-details/product-offers.component';
import { AddressesComponent } from './addresses/addresses.component';
import { AccountComponent } from './account/account.component';
import { OrderHistoryComponent } from './order-history/order-history.component';
import { CheckoutAddressComponent } from './checkout/checkout-address/checkout-address.component';
import { ReactiveFormsModule } from '@angular/forms';
import { LoginComponent } from './login/login.component';
import { WishlistComponent } from './wishlist/wishlist.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { HomeComponent } from './home/home.component';
import { ProductListComponent } from './product-list/product-list.component';
import { ProductPagePresentationComponent } from './product-list/product-page-presentation.component';
import { ProductDetailsComponent } from './product-details/product-details.component';
import { CartComponent } from './cart/cart.component';
import { CartDeliveryAddressComponent } from './cart/cart-delivery-address.component';
import { CheckoutComponent } from './checkout/checkout.component';
import { checkoutCartGuard } from './checkout/checkout-access.service';

const routes: Routes = [
  { path: 'contact', loadComponent: () => import('./contact/contact.component').then(module => module.ContactComponent) },
  { path: 'contact.html', redirectTo: 'contact', pathMatch: 'full' },
  { path: 'privacy-policy.html', redirectTo: 'policies', pathMatch: 'full' },
  { path: 'terms-policy.html', redirectTo: 'policies', pathMatch: 'full' },
  { path: 'return-policy.html', redirectTo: 'policies', pathMatch: 'full' },
  { path: 'policies', loadComponent: () => import('./policies/policies.component').then(module => module.PoliciesComponent) },
  { path: 'compare', component: CompareComponent },
  { path: 'compare-product.html', redirectTo: 'compare' },
  { path: 'compare.html', redirectTo: 'compare' },
  { path: 'compare-empty-page.html', redirectTo: 'compare' },
  { path: '', pathMatch: 'full', component: HomeComponent },
  { path: 'home', component: HomeComponent },
  { path: 'home-fashion.html', component: HomeComponent },
  { path: 'products', component: ProductListComponent },
  { path: 'shop.html', component: ProductListComponent },
  { path: 'product-details', component: ProductDetailsComponent },
  { path: 'product-single-default.html', component: ProductDetailsComponent },
  { path: 'cart', component: CartComponent },
  { path: 'cart.html', component: CartComponent },
  { path: 'checkout', component: CheckoutComponent, canActivate: [checkoutCartGuard] },
  { path: 'checkout-delivery-step-one.html', component: CheckoutComponent, canActivate: [checkoutCartGuard] },
  { path: 'addresses', component: AddressesComponent },
  { path: 'account', component: AccountComponent },
  { path: 'account-info.html', redirectTo: 'account' },
  { path: 'order-history', component: OrderHistoryComponent },
  { path: 'my-order-history.html', redirectTo: 'order-history' },
  { path: 'wishlist', component: WishlistComponent },
  { path: 'wishlist.html', redirectTo: 'wishlist' },
  { path: '**', loadComponent: () => import('./not-found/not-found.component').then(module => module.NotFoundComponent) },
];
@NgModule({
 declarations: [CompareComponent, AddressesComponent, AccountComponent, OrderHistoryComponent, WishlistComponent, LoginComponent, HomeComponent, ProductListComponent, ProductDetailsComponent, CartComponent, CheckoutComponent],
 imports: [ProductPagePresentationComponent, CartDeliveryAddressComponent, ComparisonSearchComponent, ProductRatingComponent, ProductReviewsComponent, ProductOffersComponent, CheckoutAddressComponent, ReactiveFormsModule, CommonModule, SharedModule, RouterModule.forChild(routes)],
})
export class CoreModule {}
