import { TestBed } from '@angular/core/testing';
import { ProductRatingComponent } from './product-rating.component';

describe('Product rating display',()=>{
  it('shows only the provided approved review count and fractional rating',()=>{
    const fixture=TestBed.createComponent(ProductRatingComponent);
    fixture.componentRef.setInput('average',3.5);
    fixture.componentRef.setInput('count',2);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.rating-count').textContent).toBe('(2)');
    expect(fixture.componentInstance.fill(4)).toBe(50);
    expect(fixture.componentInstance.fill(5)).toBe(0);
  });
  it('does not fill any stars when there are no reviews',()=>{
    const fixture=TestBed.createComponent(ProductRatingComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.rating-count').textContent).toBe('(0)');
    expect(fixture.componentInstance.fill(1)).toBe(0);
    expect(fixture.componentInstance.description()).toBe('No reviews yet');
  });
});
