import { TestBed } from '@angular/core/testing';
import { ProductBadgesComponent } from './product-badges.component';

describe('Assigned product image badges',()=>{
  it('renders no default labels for an untagged product',()=>{
    const fixture=TestBed.createComponent(ProductBadgesComponent);
    fixture.componentRef.setInput('product',{tags:[]});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.rbt-product-badge')).toBeNull();
  });
  it('shows only the selected new and best-seller tags',()=>{
    const fixture=TestBed.createComponent(ProductBadgesComponent);
    const tags=[{id:1,name:'Featured',icon:''},{id:4,name:'New',icon:''},{id:2,name:'Best Sellers',icon:''}];
    fixture.componentRef.setInput('product',{tags});
    fixture.detectChanges();
    expect(Array.from(fixture.nativeElement.querySelectorAll('.rbt-product-badge')).map((x:any)=>x.textContent)).toEqual(['New','Best Sellers']);
  });
});
