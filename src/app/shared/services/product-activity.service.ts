import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, of, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';
/** Public activity contains no visitor identity or customer data. */
export interface ProductActivity { soldQuantity:number;viewerCount:number;showSales:boolean;showViewers:boolean;salesWindowHours:number;viewerWindowMinutes:number; }
/** Records real detail-page openings; optional badges never block the product page. */
@Injectable({providedIn:'root'})
export class ProductActivityService {
 private readonly http=inject(HttpClient);private readonly api=inject(ECOMMERCE_API_URL);
 /** Reads rolling counts without recording another opening. */
 read(id:number) { return this.http.get<ProductActivity>(this.api+'/products/'+id+'/activity').pipe(timeout(15000),catchError(()=>of(null))); }
 /** Uses server-owned visitor cookies without submitting account identifiers or counts. */
 open(id:number) { return this.http.post<ProductActivity>(this.api+'/products/'+id+'/activity',{}, {withCredentials:true}).pipe(timeout(15000),catchError(()=>of(null))); }
}
