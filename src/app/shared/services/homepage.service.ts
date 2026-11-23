import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';

export interface HomepageCarouselSlide {id:string;imageUrl:string;smallHeading:string|null;largeHeading:string|null;url:string|null;}
export interface HomepageConfiguration {designId:number;isCustomized:boolean;slides:HomepageCarouselSlide[];}
/** Reads public homepage configuration; unavailable or unconfigured installations keep their template layout. */
@Injectable({providedIn:'root'})
export class HomepageService {
  private readonly http=inject(HttpClient);
  private readonly api=inject(ECOMMERCE_API_URL);
  read(){return this.http.get<HomepageConfiguration>(this.api+'/homepage').pipe(timeout(15000),catchError(()=>of(null)));}
}
