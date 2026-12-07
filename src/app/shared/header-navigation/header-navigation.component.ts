import { WishlistService } from '../services/wishlist.service';
import { ProductComparisonService } from '../services/product-comparison.service';
import { ElementRef, inject, signal } from '@angular/core';
import { CartService } from '../services/cart.service';
import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-header-navigation',
 standalone: false,
 templateUrl: './header-navigation.component.html',
 styleUrl: './header-navigation.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
 host: { '(document:click)': 'onDocumentClick($event)' },
})
export class HeaderNavigationComponent {
 readonly comparison = inject(ProductComparisonService);
 readonly wishlist = inject(WishlistService);
 readonly cart = inject(CartService);
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
 readonly categoriesOpen = signal(false);
 readonly searchOpen=signal(false);
 private readonly element = inject(ElementRef<HTMLElement>);

 toggleSearch():void {
   if(this.searchOpen()){this.closeSearch();return;}
   this.closeCategories();this.searchOpen.set(true);
 }

 closeSearch():void {
   if(!this.searchOpen())return;
   this.searchOpen.set(false);
   (this.element.nativeElement.querySelector('.search-trigger-active') as HTMLElement|null)?.focus();
 }

 toggleCategories(): void {
   this.categoriesOpen.update(open => !open);
 }

 closeCategories(trigger?: HTMLButtonElement): void {
   if (!this.categoriesOpen()) return;
   this.categoriesOpen.set(false);
   trigger?.focus();
 }

 onCategoryFocusOut(event: FocusEvent): void {
   const menu = event.currentTarget as HTMLElement;
   // A retry replaces the focused button; that is not navigation outside the menu.
   if (event.relatedTarget && !menu.contains(event.relatedTarget as Node)) this.closeCategories();
 }

 onDocumentClick(event: MouseEvent): void {
   if (!this.categoriesOpen()) return;
   const menu = this.element.nativeElement.querySelector('.storefront-category-menu');
   if (!menu?.contains(event.target as Node)) this.closeCategories();
 }
}
