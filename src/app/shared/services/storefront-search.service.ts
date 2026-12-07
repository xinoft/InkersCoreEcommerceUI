import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, finalize, map, Observable, of, shareReplay, switchMap, timeout } from 'rxjs';
import { ECOMMERCE_API_URL } from './ecommerce-categories.service';
import { StorefrontProduct, StorefrontProductList } from '../models/storefront-product';

export interface SearchContext {recent:string[];popular:string[];products:StorefrontProduct[];isTrending:boolean;isSignedIn:boolean;csrfToken?:string;}

/** Normalizes visible input consistently for both header and mobile menu. */
export function storefrontSearchKeyword(value:string):string{return value.trim().replace(/\s+/g,' ').slice(0,100);}

/** Keeps search history private to the server-owned browser/customer identity. */
@Injectable({providedIn:'root'})
export class StorefrontSearchService {
  private readonly http=inject(HttpClient);
  private readonly url=inject(ECOMMERCE_API_URL)+'/search';
  private csrf='';
  private pending?:Observable<SearchContext>;
  private session=0;

  /** Reads current activity and merges guest searches into the signed-in account. */
  context(){return this.readContext().pipe(switchMap(context=>this.sync(context)));}

  /** A successful sign-in merges history even when the shopper does not reopen search. */
  afterLogin():void {this.resetSession();this.context().pipe(catchError(()=>of(null))).subscribe();}

  /** Never reuse a token from the previous authenticated session. */
  afterLogout():void {this.resetSession();}

  private resetSession():void {this.csrf='';this.pending=undefined;this.session++;}

  /** Shares one in-flight context so rapid first searches cannot issue competing guest cookies. */
  private readContext():Observable<SearchContext>{return this.pending??this.startContext();}

  private startContext():Observable<SearchContext>{
    const session=this.session;
    const request:Observable<SearchContext>=this.http.get<SearchContext>(this.url+'/context').pipe(timeout(10000),map(context=>this.acceptContext(context,session)),
      finalize(()=>this.releaseContext(request)),shareReplay({bufferSize:1,refCount:false}));
    this.pending=request;return request;
  }

  private acceptContext(context:SearchContext,session:number):SearchContext{
    if(session===this.session)this.csrf=context.csrfToken??'';
    return context;
  }

  private releaseContext(request:Observable<SearchContext>):void{if(this.pending===request)this.pending=undefined;}

  private sync(context:SearchContext){
    if(!context.isSignedIn||!this.csrf)return of(context);
    return this.http.post<string[]>(this.url+'/sync',{},this.options()).pipe(timeout(10000),map(recent=>({...context,recent})),catchError(()=>of(context)));
  }

  /** A read-only query for short live suggestions; never records typing as a search. */
  suggestions(keyword:string){return this.http.get<StorefrontProductList>(this.url+'/suggestions',{params:{keyword}}).pipe(timeout(10000));}

  /** Records an explicit submission without blocking navigation or ordinary catalogue search. */
  record(keyword:string):void {
    const request=()=>this.http.post<string[]>(this.url+'/history',{keyword},this.options()).pipe(timeout(10000));
    this.withToken(request).pipe(catchError(()=>this.readContext().pipe(switchMap(request))),catchError(()=>of([]))).subscribe();
  }

  /** Clears the current browser/account history through the protected mutation endpoint. */
  clear(){return this.withToken(()=>this.http.delete<void>(this.url+'/history',this.options()).pipe(timeout(10000)));}

  private withToken<T>(request:()=>Observable<T>){return this.csrf?request():this.readContext().pipe(switchMap(request));}
  private options(){return {headers:{'X-Storefront-CSRF':this.csrf}};}
}
