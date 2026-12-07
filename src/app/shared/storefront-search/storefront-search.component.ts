import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { catchError, distinctUntilChanged, map, of, startWith, switchMap, timer } from 'rxjs';
import { SearchContext, StorefrontSearchService, storefrontSearchKeyword } from '../services/storefront-search.service';
import { StorefrontProduct } from '../models/storefront-product';
import { StorefrontCategory } from '../models/storefront-category';
import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';

/** Live header search with real suggestions, personal history and catalogue activity. */
@Component({selector:'app-storefront-search',standalone:true,imports:[CommonModule,RouterModule],templateUrl:'./storefront-search.component.html',styleUrl:'./storefront-search.component.css',changeDetection:ChangeDetectionStrategy.OnPush})
export class StorefrontSearchComponent {
  readonly closed=output<void>();
  readonly keyword=signal('');
  readonly context=signal<SearchContext|null>(null);
  readonly contextError=signal(false);
  readonly suggestionsError=signal(false);
  readonly activeIndex=signal(-1);
  private readonly api=inject(StorefrontSearchService);
  private readonly router=inject(Router);
  private readonly categories=inject(EcommerceCategoriesService);
  private readonly destroy=inject(DestroyRef);
  readonly query=computed(()=>storefrontSearchKeyword(this.keyword()));
  readonly searching=computed(()=>this.query().length>=2);
  readonly suggestions=toSignal(toObservable(this.query).pipe(distinctUntilChanged(),switchMap(query=>this.debouncedSuggestions(query))),{initialValue:{items:[] as StorefrontProduct[],loading:false}});
  readonly matchingCategories=computed(()=>this.searchCategories(this.categories.categories(),this.query()));
  readonly popular=computed(()=>this.context()?.popular??[]);

  constructor(){
    this.categories.load();this.loadContext();
    const host=inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(()=>host.querySelector<HTMLInputElement>('.search-input')?.focus());
  }

  /** Reads only when the popup opens, so navigation does not repeatedly fetch trending products. */
  loadContext():void {
    this.contextError.set(false);
    this.api.context().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:context=>this.context.set(context),error:()=>this.contextError.set(true)});
  }

  private debouncedSuggestions(query:string){
    if(query.length<2)return this.loadSuggestions(query);
    return timer(300).pipe(switchMap(()=>this.loadSuggestions(query)),startWith({items:[] as StorefrontProduct[],loading:true}));
  }

  private loadSuggestions(query:string){
    this.suggestionsError.set(false);
    if(query.length<2)return of({items:[] as StorefrontProduct[],loading:false});
    return this.api.suggestions(query).pipe(map(result=>({items:result.items,loading:false})),catchError(()=>this.suggestionFailure()),startWith({items:[] as StorefrontProduct[],loading:true}));
  }

  private suggestionFailure(){this.suggestionsError.set(true);return of({items:[] as StorefrontProduct[],loading:false});}

  /** Matches public category names across the existing tree without another request per keystroke. */
  private searchCategories(categories:readonly StorefrontCategory[],query:string):StorefrontCategory[] {
    if(query.length<2)return [];
    return this.flattenCategories(categories).filter(category=>query.toLowerCase().split(' ').every(word=>category.name.toLowerCase().includes(word))).slice(0,4);
  }

  private flattenCategories(categories:readonly StorefrontCategory[]):StorefrontCategory[]{return categories.flatMap(category=>[category,...this.flattenCategories(category.children??[])]);}

  /** Clears the active selection whenever the customer types a new term. */
  update(value:string):void {this.keyword.set(value);this.activeIndex.set(-1);}

  /** Opens an ordinary shareable product-results URL and records only submitted searches. */
  submit(value=this.query()):void {
    const keyword=storefrontSearchKeyword(value);
    if(keyword.length<2)return;
    this.api.record(keyword);this.closed.emit();
    void this.router.navigate(['/products'],{queryParams:{search:keyword,sort:'relevance'}});
  }

  /** Records the entered keyword when selecting a live product suggestion. */
  openProduct(product:StorefrontProduct):void {
    if(this.searching())this.api.record(this.query());
    this.closed.emit();void this.router.navigate(['/product-details'],{queryParams:{productId:product.id}});
  }

  /** Opens a real category while retaining the explicit search activity. */
  openCategory(category:StorefrontCategory):void {
    if(this.searching())this.api.record(this.query());
    this.closed.emit();void this.router.navigate(['/products'],{queryParams:{categoryId:category.id}});
  }

  clearHistory():void {this.api.clear().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>this.context.update(value=>value?{...value,recent:[]}:null),error:()=>this.contextError.set(true)});}

  /** Provides keyboard navigation through the current suggestion products. */
  move(event:Event,direction:number):void {
    const count=this.suggestions().items.length;if(!count)return;
    event.preventDefault();this.activeIndex.update(index=>index<0?(direction>0?0:count-1):(index+direction+count)%count);
  }

  enter(event:Event):void {
    event.preventDefault();const product=this.suggestions().items[this.activeIndex()];
    if(product)this.openProduct(product);else this.submit();
  }

  image(product:StorefrontProduct):string|null{return product.files?.find(file=>file.isDefault&&file.contentType.startsWith('image/'))?.url??product.files?.find(file=>file.contentType.startsWith('image/'))?.url??null;}
}
