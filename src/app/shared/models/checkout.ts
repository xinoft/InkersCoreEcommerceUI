export interface OrderFinancialTotals {cancellationRefundedAmount?:number;cancellationCompensationAmount?:number;originalAmount:number;cancelledAmount:number;refundedAmount:number;netAmount:number;}
export interface DeliveryAddress {
  id: number; name: string; phone: string; line1: string; line2: string | null; line3: string | null;
  countryId: number | null; stateId: number | null; cityId: number | null; pincode: string;
  countryName?: string | null; stateName?: string | null; cityName?: string | null;
}
export type NewDeliveryAddress = Omit<DeliveryAddress, 'id' | 'countryName' | 'stateName' | 'cityName'>;
export interface AddressLocation { id: number; name: string; }
export interface CheckoutLine { isFreeDeliveryEnabled?:boolean; status?: number; statusName?: string; fulfillment?: {id:number;quantity:number;status:number;statusName:string}[]; productId: number; name: string; quantity: number; unitPrice: number; totalAmount: number; }
export interface CheckoutQuote { isFreeDelivery?:boolean; deliveryCharge?: number | null; chargeableWeightKg?: number; subtotal?: number; couponCode?: string | null; discountAmount?: number; cartVersion: number; quoteHash: string; items: CheckoutLine[]; quantity: number; totalAmount: number; }
export interface CheckoutRequest { operationId: string; addressId: number; cartVersion: number; quoteHash: string; }
export interface CheckoutOrder { paymentMethod?: string | null; paymentMode?: number | null; financials?:OrderFinancialTotals; subtotal?: number; couponApplied?: string | null; discountAmount?: number; deliveryCharge?: number; status: number; statusName: string; id: number; orderNumber: string; totalAmount: number; quantity: number; createdAt: string; orderDate?: string; address: DeliveryAddress; items: CheckoutLine[]; }
