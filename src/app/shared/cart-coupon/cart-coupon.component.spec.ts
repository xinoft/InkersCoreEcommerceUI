import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { CartCouponComponent } from './cart-coupon.component';
import { AssignedCoupon, CartService } from '../services/cart.service';
describe('Coupon controls', () => {
  function setup() {
    const cart = {
      availableCoupons: signal<AssignedCoupon[]>([]),
      couponCode: signal<string | null>('SAVE'),
      discountAmount: signal(10),
      couponError: signal(''),
      loading: signal(false),
      message: signal('Coupon expired'),
      applyCoupon: vi.fn().mockResolvedValue(true),
      removeCoupon: vi.fn().mockResolvedValue(true),
    };
    TestBed.configureTestingModule({
      imports: [CartCouponComponent],
      providers: [{ provide: CartService, useValue: cart }],
    });
    const fixture = TestBed.createComponent(CartCouponComponent);
    fixture.detectChanges();
    return { cart, fixture, component: fixture.componentInstance };
  }
  it('shows assigned terms and applies a selected card through the existing API flow', async () => {
    const { cart, fixture, component } = setup();
    cart.availableCoupons.set([
      {
        name: 'Your welcome gift',
        code: 'ASSIGNED',
        discountKind: 2,
        discountValue: 10,
        minimumOrderAmount: 500,
        maximumDiscount: 100,
        expiresAt: null,
      },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('UP TO 10% OFF');
    expect(fixture.nativeElement.textContent).toContain('No expiry');
    fixture.nativeElement.querySelector('.use-coupon').click();
    await fixture.whenStable();
    expect(cart.applyCoupon).toHaveBeenCalledWith('ASSIGNED');
    component.expanded.set(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.coupon-cards')).toBeNull();
  });
  it('shows selected savings and emits a quote reload only on successful application', async () => {
    const { cart, fixture, component } = setup();
    const changed = vi.fn();
    component.changed.subscribe(changed);
    component.code.set('NEXT');
    await component.apply();
    expect(cart.applyCoupon).toHaveBeenCalledWith('NEXT');
    expect(changed).toHaveBeenCalledOnce();
    expect(component.code()).toBe('');
    expect(fixture.nativeElement.textContent).toContain('SAVE');
  });
  it('displays the actual API rejection without triggering a quote reload', async () => {
    const { cart, fixture, component } = setup();
    cart.applyCoupon.mockResolvedValue(false);
    component.code.set('EXPIRED');
    const changed = vi.fn();
    component.changed.subscribe(changed);
    await component.apply();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('expired');
    expect(changed).not.toHaveBeenCalled();
  });
  it('allows removal of an invalid selection and blocks changes during order submission', async () => {
    const { cart, component } = setup();
    cart.couponError.set('Minimum amount not met');
    const changed = vi.fn();
    component.changed.subscribe(changed);
    await component.remove();
    expect(changed).toHaveBeenCalledOnce();
    component.disabled = true;
    component.code.set('NEXT');
    await component.apply();
    await component.remove();
    expect(cart.applyCoupon).not.toHaveBeenCalled();
    expect(cart.removeCoupon).toHaveBeenCalledOnce();
  });
});
