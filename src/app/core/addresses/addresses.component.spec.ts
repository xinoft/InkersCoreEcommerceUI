import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AddressesComponent } from './addresses.component';
import { AddressBookService } from '../../shared/services/address-book.service';
import { CustomerAuthService } from '../../shared/services/customer-auth.service';
import { TemplateRuntimeService } from '../../shared/services/template-runtime.service';
const row = {id:42,name:'Test',phone:'1234567890',line1:'Street',line2:null,line3:null,pincode:'123456',countryId:null,stateId:null,cityId:null};

describe('Account address screen state', () => {
  const customer = signal<object | null>(null);
  let api: {read: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn>; setDefault: ReturnType<typeof vi.fn>};
  beforeEach(() => {
    customer.set(null);
    api = {read:vi.fn().mockResolvedValue({addresses:[row],defaultId:42}),remove:vi.fn().mockResolvedValue(undefined),setDefault:vi.fn().mockResolvedValue(undefined)};
    TestBed.configureTestingModule({declarations:[AddressesComponent],providers:[
      {provide:AddressBookService,useValue:api},
      {provide:CustomerAuthService,useValue:{customer,restoreSession:async()=>{}}},
      {provide:TemplateRuntimeService,useValue:{load:async()=>{},mount:()=>{},unmount:()=>{}}}
    ]}).overrideComponent(AddressesComponent,{set:{template:''}});
  });
  afterEach(() => vi.restoreAllMocks());
  async function setup(login = true) {
    if (login) customer.set({id:1});
    const fixture = TestBed.createComponent(AddressesComponent); fixture.detectChanges();
    await fixture.whenStable(); return fixture.componentInstance;
  }
  it('loads saved addresses and their default only when signed in', async () => {
    const component = await setup(false); expect(api.read).not.toHaveBeenCalled();
    customer.set({id:1}); TestBed.tick(); await Promise.resolve();
    expect(component.rows()).toEqual([row]); expect(component.defaultId()).toBe(42);
  });
  it('does not remove an address when confirmation is cancelled', async () => {
    const component = await setup(); vi.spyOn(window,'confirm').mockReturnValue(false);
    await component.change(row,true); expect(api.remove).not.toHaveBeenCalled();
  });
  it('removes the confirmed address and refreshes the list', async () => {
    const component = await setup(); vi.spyOn(window,'confirm').mockReturnValue(true);
    api.read.mockResolvedValue({addresses:[],defaultId:null});
    await component.change(row,true); expect(api.remove).toHaveBeenCalledWith(42);
    expect(component.rows()).toEqual([]); expect(component.defaultId()).toBeNull();
  });
  it('refreshes the default selection after a successful change', async () => {
    const component = await setup(); await component.change(row);
    expect(api.setDefault).toHaveBeenCalledWith(42); expect(api.read).toHaveBeenCalledTimes(2);
  });
  it('closes the add/edit form and reloads after saving', async () => {
    const component = await setup(); component.editing.set(row); component.saved(); await Promise.resolve();
    expect(component.editing()).toBeUndefined(); expect(api.read).toHaveBeenCalledTimes(2);
  });
  it('keeps addresses and resets busy state after a rejected mutation', async () => {
    const component = await setup(); api.setDefault.mockRejectedValue(new Error('Unavailable'));
    await component.change(row); expect(component.error()).toContain('Unable to update');
    expect(component.rows()).toEqual([row]); expect(component.busy()).toBe(false);
  });
  it('ignores a pending list response after logout', async () => {
    const component = await setup(); let resolve!: (value: unknown) => void;
    api.read.mockReturnValue(new Promise(done => resolve = done));
    const pending = component.load(); customer.set(null); TestBed.tick();
    resolve({addresses:[row],defaultId:42}); await pending;
    expect(component.rows()).toEqual([]); expect(component.defaultId()).toBeNull();
  });
});
