import { Component, ChangeDetectionStrategy, ElementRef, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { StorefrontSearchService, storefrontSearchKeyword } from '../services/storefront-search.service';
import { StorefrontPage } from '../models/storefront-page';

@Component({
 selector: 'app-side-navigation',
 standalone: false,
 templateUrl: './side-navigation.component.html',
 styleUrl: './side-navigation.component.css',
 changeDetection: ChangeDetectionStrategy.OnPush,
 preserveWhitespaces: true,
})
export class SideNavigationComponent {
 readonly variant = input<StorefrontPage>('home');
 readonly kind = input('');
 private readonly router=inject(Router);
 private readonly search=inject(StorefrontSearchService);
 private readonly host=inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

 /** Gives the mobile menu the same submitted search and results route as the header. */
 submitSearch(value:string):void {
   const keyword=storefrontSearchKeyword(value);
   if(keyword.length<2)return;
   this.search.record(keyword);
   this.closeMenu();
   void this.router.navigate(['/products'],{queryParams:{search:keyword,sort:'relevance'}});
 }
 private closeMenu():void {this.host.querySelector<HTMLButtonElement>('.close-button')?.click();}
}
