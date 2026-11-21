import { ProductVariant } from '../../shared/models/storefront-product';
/** Creates stable combination keys from exact saved values, never from inferred products. */
function attributes(product:ProductVariant):Map<string,string> {
 return new Map([['colour',product.colour || ''],['size',product.size || ''],...(product.customAttributes || []).map(x=>['attribute:'+x.attributeId,String(x.valueId)])] as [string,string][]);
}
/** Lists real choices and targets the product preserving the most other current selections. */
export function variantChoices(current:ProductVariant,family:ProductVariant[],key:string):ProductVariant[] {
 const selected=attributes(current);
 const score=(product:ProductVariant)=>{
   const candidate=attributes(product);
   return [...selected].filter(([name,value])=>name!==key && candidate.get(name)===value).length;
 };
 const rows=[current,...family.filter(x=>x.id!==current.id)].sort((a,b)=>score(b)-score(a));
 const seen=new Set<string>();
 return rows.filter(row=>{const value=attributes(row).get(key);if(!value || seen.has(value))return false;seen.add(value);return true;});
}
