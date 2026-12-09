import { describe,it,expect } from 'vitest';
import { cataloguePriceOptions } from './catalogue-price-filter';
const band=(min:number,max:number|null)=>({key:`price-${min}-${max??'up'}`,min,max,count:2,includesMax:false});
describe('Rounded catalogue price choices',()=>{
 it('shows one below, three middle, and one above choice',()=>{
  const result=cataloguePriceOptions([band(0,1000),band(1000,5000),band(5000,8000),band(8000,12000),band(12000,null)]);
  expect(result.map(x=>x.label)).toEqual(['Below ₹1,000','₹1,000 – ₹5,000','₹5,000 – ₹8,000','₹8,000 – ₹12,000','₹12,000 & above']);
  expect(result).toHaveLength(5);
 });
 it('does not invent choices when no product has a price',()=>expect(cataloguePriceOptions([])).toEqual([]));
});
