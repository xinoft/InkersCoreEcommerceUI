import { StorefrontPriceRange } from './storefront-product';
const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2});

/** Displays exactly the server's five rounded bands without adding stale selections. */
export function cataloguePriceOptions(bands:StorefrontPriceRange[]):(StorefrontPriceRange&{label:string})[] {
 return bands.map(band=>({...band,label:priceBandLabel(band)}));
}

/** Formats below, middle and open-ended intervals without artificial ₹499 endings. */
function priceBandLabel(band:StorefrontPriceRange):string {
 if(band.max===null)return inr.format(band.min)+' & above';
 return band.min===0?'Below '+inr.format(band.max):inr.format(band.min)+' – '+inr.format(band.max);
}
