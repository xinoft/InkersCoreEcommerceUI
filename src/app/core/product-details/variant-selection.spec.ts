import { variantChoices } from './variant-selection';
import { ProductVariant } from '../../shared/models/storefront-product';
const variant=(id:number,colour:string,size:string,ram:number):ProductVariant=>({id,name:'Phone',code:String(id),colour,size,customAttributes:[{attributeId:1,name:'RAM',valueId:ram,value:ram+'GB'}]});
describe('Linked attribute combinations',()=>{
 const current=variant(1,'#000000','S',6);
 it('preserves colour and size when changing a custom value',()=>{
 const choices=variantChoices(current,[variant(2,'#FF0000','L',9),variant(3,'#000000','S',9)],'attribute:1');
 expect(choices.map(x=>x.id)).toEqual([1,3]);
 });
 it('preserves custom selections when changing colour or size',()=>{
 expect(variantChoices(current,[variant(2,'#FF0000','S',9),variant(3,'#FF0000','S',6)],'colour').map(x=>x.id)).toEqual([1,3]);
 expect(variantChoices(current,[variant(2,'#000000','L',9),variant(3,'#000000','L',6)],'size').map(x=>x.id)).toEqual([1,3]);
 });
 it('falls back to a real family product when the exact combination does not exist',()=>{
 expect(variantChoices(current,[variant(2,'#FF0000','L',9)],'attribute:1').map(x=>x.id)).toEqual([1,2]);
 });
 it('deduplicates choices and leaves absent attributes hidden',()=>{
 expect(variantChoices(current,[current,variant(2,'#000000','S',6)],'attribute:1').length).toBe(1);
 expect(variantChoices(current,[],'attribute:99')).toEqual([]);
 });
});
