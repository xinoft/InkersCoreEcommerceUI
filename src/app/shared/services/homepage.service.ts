import { StorefrontProduct } from '../models/storefront-product';
/** Public recommendation cards resolved against current product availability and pricing. */
export interface HomepageRecommendations {isEnabled:boolean;isCustomized:boolean;heading:string|null;description:string|null;items:StorefrontProduct[];}
/** Only enabled calendar periods with exactly four eligible products are returned publicly. */
export interface HomepageTopSelling {isEnabled:boolean;isCustomized:boolean;heading:string|null;description:string|null;tabs:{period:string;items:StorefrontProduct[]}[];}
/** Public fixed-slot collection configuration with optional presentation text. */
export interface HomepageCollection {isEnabled:boolean;isCustomized:boolean;heading:string|null;items:{id:string;slot:number;imageUrl:string;badge:string|null;smallHeading:string|null;largeHeading:string|null;buttonText:string|null;url:string|null}[];}
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';

/** Public slide metadata; URLs have already passed server-side destination validation. */
export interface HomepageCarouselSlide {id:string;imageUrl:string;smallHeading:string|null;largeHeading:string|null;url:string|null;}
/** Full-width promotional slides and independent autoplay timing. */
export interface HomepageHeroSlide extends HomepageCarouselSlide {subtitle:string|null;priceLabel:string|null;priceText:string|null;badge:string|null;buttonText:string|null;}
export interface HomepageHero {isEnabled:boolean;autoplaySeconds:number;slides:HomepageHeroSlide[];}
/** Public presentation settings omit administrative editing and attribution details. */
export interface HomepageBanners {isEnabled:boolean;isCustomized:boolean;items:{id:string;slot:number;imageUrl:string;smallHeading:string|null;largeHeading:string|null;description:string|null;buttonText:string|null;url:string|null}[];}
/** Independent clearance deadline and live product cards. */
export interface HomepageClearance extends HomepageRecommendations {endsAt:string|null;}
/** Public featured product resolved against current catalogue data. */
export interface HomepageWeeklyItem {isEnabled:boolean;isCustomized:boolean;heading:string|null;product:StorefrontProduct|null;}
/** Product hotspots use percentages so image resizing preserves their positions. */
export interface HomepageLookbookPoint {id:string;productId:number;x:number;y:number;}
export interface HomepageLookbook {isEnabled:boolean;isCustomized:boolean;heading:string|null;imageUrl:string|null;points:HomepageLookbookPoint[];products:StorefrontProduct[];}
/** Public Shorts selection; contains only canonical video identifiers. */
export interface HomepageYoutubeShorts {isEnabled:boolean;videoIds:string[];}
/** Public Instagram selection containing only canonical Reel shortcodes. */
export interface HomepageInstagramReels {isEnabled:boolean;videoIds:string[];}
export interface HomepageConfiguration {instagramReels?:HomepageInstagramReels;youtubeShorts?:HomepageYoutubeShorts;hero?:HomepageHero;topSelling?:HomepageTopSelling;lookbook?:HomepageLookbook;weeklyItem?:HomepageWeeklyItem;clearance?:HomepageClearance;banners?:HomepageBanners;designId:number;isCustomized:boolean;collection?:HomepageCollection;recommendations?:HomepageRecommendations;carouselEnabled?:boolean;headingStripEnabled?:boolean;headingStripCustomized?:boolean;headingItems?:{id:string;heading:string;url:string|null}[];slides:HomepageCarouselSlide[];}
/** Reads public homepage configuration; unavailable or unconfigured installations keep their template layout. */
@Injectable({providedIn:'root'})
export class HomepageService {
  private readonly http=inject(HttpClient);
  private readonly api=inject(ECOMMERCE_API_URL);
  /** Bounds configuration loading and preserves the template fallback when the API is unavailable. */
  read(){return this.http.get<HomepageConfiguration>(this.api+'/homepage').pipe(timeout(15000),catchError(()=>of(null)));}
}
