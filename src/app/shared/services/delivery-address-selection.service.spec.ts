import { DeliveryAddressSelectionService } from './delivery-address-selection.service';
import { DeliveryAddress } from '../models/checkout';

describe('Delivery address selection', () => {
  const rows = [{id:1},{id:2}] as DeliveryAddress[];

  it('retains the selected address without changing the default', () => {
    const service = new DeliveryAddressSelectionService();
    service.select(7,2);
    expect(service.resolve(7,rows,1)).toBe(2);
    expect(service.resolve(7,rows,1,1)).toBe(1);
  });

  it('rejects deleted and other-customer selections and falls back to a current address', () => {
    const service = new DeliveryAddressSelectionService();
    service.select(7,2);
    expect(service.resolve(8,rows,1)).toBe(1);
    expect(service.resolve(7,[rows[0]],1)).toBe(1);
    expect(service.resolve(7,[],1)).toBeNull();
    service.clear();
    expect(service.resolve(7,rows,1)).toBe(1);
  });
});
