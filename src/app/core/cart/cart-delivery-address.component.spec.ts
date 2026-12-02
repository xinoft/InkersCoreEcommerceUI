import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CartDeliveryAddressComponent } from './cart-delivery-address.component';
import { AddressBookService } from '../../shared/services/address-book.service';
import { CustomerAuthService, StorefrontCustomer } from '../../shared/services/customer-auth.service';
import { DeliveryAddressSelectionService } from '../../shared/services/delivery-address-selection.service';
import { DeliveryAddress } from '../../shared/models/checkout';

const rows = [{id:1},{id:2}] as DeliveryAddress[];
const account = {id:7} as StorefrontCustomer;

describe('Cart delivery address management', () => {
  const customer = signal<StorefrontCustomer | null>(null);
  let book: {read: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn>; setDefault: ReturnType<typeof vi.fn>};

  beforeEach(() => {
    customer.set(null);
    book = {
      read: vi.fn().mockResolvedValue({addresses:rows,defaultId:1}),
      remove: vi.fn().mockResolvedValue(undefined),
      setDefault: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({imports:[CartDeliveryAddressComponent],providers:[
      {provide:AddressBookService,useValue:book},
      {provide:CustomerAuthService,useValue:{customer,restoreSession:async()=>{}}},
    ]}).overrideComponent(CartDeliveryAddressComponent,{set:{template:''}});
  });

  afterEach(()=>vi.restoreAllMocks());

  async function setup(signedIn=true) {
    if(signedIn)customer.set(account);
    const fixture=TestBed.createComponent(CartDeliveryAddressComponent);
    fixture.detectChanges();await fixture.whenStable();
    return fixture.componentInstance;
  }

  it('loads only authenticated addresses, then remembers a valid selection for checkout',async()=>{
    const component=await setup(false);
    expect(book.read).not.toHaveBeenCalled();
    customer.set(account);TestBed.tick();await Promise.resolve();
    expect(component.selectedId()).toBe(1);
    component.selectAddress(2);component.selectAddress(99);
    expect(component.selectedId()).toBe(2);
    expect(TestBed.inject(DeliveryAddressSelectionService).resolve(7,rows,1)).toBe(2);
    expect(book.setDefault).not.toHaveBeenCalled();
  });

  it('removes a confirmed address and falls back to the remaining default',async()=>{
    const component=await setup();
    component.selectAddress(2);
    vi.spyOn(window,'confirm').mockReturnValue(true);
    book.read.mockResolvedValue({addresses:[rows[0]],defaultId:1});
    await component.change(rows[1],true);
    expect(book.remove).toHaveBeenCalledWith(2);
    expect(component.selectedId()).toBe(1);
  });

  it('clears private state and ignores late responses after logout',async()=>{
    const component=await setup();
    let resolve!: (value:unknown)=>void;
    book.read.mockReturnValue(new Promise(done=>resolve=done));
    const pending=component.load();
    customer.set(null);TestBed.tick();
    resolve({addresses:rows,defaultId:1});await pending;
    expect(component.addresses()).toEqual([]);
    expect(component.selectedId()).toBeNull();
  });
});
