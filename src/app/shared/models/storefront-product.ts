export interface StorefrontAttribute {attributeId:number;name:string;valueId:number;value:string;}
export interface StorefrontProductFile {
  id: number; name: string; contentType: string; fileSize: number; isDefault: boolean; url: string;
}
export interface ProductVariant { customAttributes?:StorefrontAttribute[]; id:number; name:string; code:string; colour?:string|null; size?:string|null; }
export interface StorefrontProduct {
  isFreeDeliveryEnabled?: boolean;
  reviewsEnabled?: boolean; reviewCount?: number; averageRating?: number;
  isReturnEligible?: boolean; returnDays?:number|null;
  minimumOrderQuantity?: number|null; maximumOrderQuantity?: number|null; maximumCustomerQuantity?: number|null;
  previouslyPurchasedQuantity?: number;
  customAttributes?:StorefrontAttribute[];
  variants?: ProductVariant[];
  scheduledOfferEndsAt?:string|null;
  colour?: string|null; size?: string|null; unit?: string|null;
  weight?: number|null; weightUnit?: string|null;
  dimensions?: {dimensionType:string;measurementValue:number;dimensionUnit:string}[];
  tags?: {id:number;name:string;icon:string}[];
  id: number; name: string; code: string; slug: string;
  shortDescription: string | null; fullDescription: string | null;
  price?: number | null; offerPrice?: number | null; currentPrice?: number | null;
  stockCount: number; createdTime: string; lastUpdatedTime: string;
  categories: { id: number; name: string; uniqueKey: string }[];
  files: StorefrontProductFile[];
}
export interface StorefrontProductList {
  priceMin?:number|null; priceMax?:number|null; priceRanges?:StorefrontPriceRange[];
  priceCounts?: Record<string, number>;
  colourCounts?: Record<string, number>;
  page?: number; pageSize?: number; categoryId: number | null; categoryName: string | null; totalCount: number; items: StorefrontProduct[];
}
/** Price choices are aggregated over the full matching catalogue, before pagination and price restrictions. */
export interface StorefrontPriceRange {key:string;min:number;max:number|null;includesMax:boolean;count:number;}

/** Public, bounded alternatives sampled from saved directional upselling links. */
export interface StorefrontUpsellItem { product: StorefrontProduct; reviewCount: number; averageRating: number; }
export interface StorefrontProductUpsells { reviewsEnabled: boolean; items: StorefrontUpsellItem[]; }

/** A request-time random sample with unique viewers in the server's rolling window. */
export interface StorefrontSimilarProduct { product: StorefrontProduct; viewerCount: number; }
export interface StorefrontSimilarProducts { viewerWindowMinutes: number; items: StorefrontSimilarProduct[]; }


