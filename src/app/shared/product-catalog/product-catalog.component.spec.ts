import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, NEVER } from 'rxjs';
import { describe, it, expect, vi } from 'vitest';
import { ProductCatalogComponent } from './product-catalog.component';
import { EcommerceProductsService } from '../services/ecommerce-products.service';
import { EcommerceCategoriesService } from '../services/ecommerce-categories.service';

describe('Catalog pagination requests', () => {
  it('ignores duplicate native and template dropdown events while a request is pending', () => {
    const list = vi.fn(() => NEVER);
    TestBed.configureTestingModule({providers:[
      {provide:ActivatedRoute,useValue:{queryParamMap:of(convertToParamMap({}))}},
      {provide:Router,useValue:{navigate:vi.fn()}},
      {provide:EcommerceProductsService,useValue:{list}},
      {provide:EcommerceCategoriesService,useValue:{load:vi.fn(),categories:signal([])}}
    ]});
    const component = TestBed.runInInjectionContext(() => new ProductCatalogComponent());
    expect(list).toHaveBeenCalledTimes(1);
    component.changePageSize('1');
    component.changePageSize('1');
    expect(list).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenLastCalledWith(null,1,1);
    component.changePageSize('2');
    component.changePageSize('2');
    expect(list).toHaveBeenCalledTimes(3);
    component.changePageSize('99');
    expect(list).toHaveBeenCalledTimes(3);
  });
});
