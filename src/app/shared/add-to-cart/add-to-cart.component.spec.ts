import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AddToCartComponent } from './add-to-cart.component';
import { CartService } from '../services/cart.service';
import { StorefrontProduct } from '../models/storefront-product';

describe('Theme detail quantity controls', () => {
  it('defaults to the configured minimum and clamps the quantity to the remaining purchase allowance', async () => {
    const add = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({declarations:[AddToCartComponent],providers:[{provide:CartService,useValue:{add,loading:signal(false),message:signal('')}}]});
    const fixture = TestBed.createComponent(AddToCartComponent);
    const product = {id:7,stockCount:20,minimumOrderQuantity:2,maximumOrderQuantity:5,maximumCustomerQuantity:8,previouslyPurchasedQuantity:5} as StorefrontProduct;
    fixture.componentRef.setInput('product',product); fixture.componentRef.setInput('detailStyle',true);
    const component = fixture.componentInstance;
    expect(component.quantity()).toBe(2);
    component.changeQuantity(9,new Event('click')); expect(component.quantity()).toBe(3);
    await component.add(new Event('click')); expect(add).toHaveBeenCalledWith(product,3);
  });
  it('clamps quantities and sends the selected amount through the shared cart service', async () => {
    const add = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({declarations:[AddToCartComponent],providers:[{provide:CartService,useValue:{add,loading:signal(false),message:signal('')}}]});
    const fixture = TestBed.createComponent(AddToCartComponent);
    const product = {id:7,stockCount:4} as StorefrontProduct;
    fixture.componentRef.setInput('product',product); fixture.componentRef.setInput('detailStyle',true);
    const component = fixture.componentInstance;
    component.changeQuantity(9,new Event('click')); expect(component.quantity()).toBe(4);
    component.changeQuantity(0,new Event('click')); expect(component.quantity()).toBe(1);
    component.changeQuantity(3,new Event('click'));
    await component.add(new Event('click')); expect(add).toHaveBeenCalledWith(product,3);
    fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.rbt-qty-area')).not.toBeNull();
  });
});
