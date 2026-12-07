import { CheckoutOrder } from './checkout';

export type CheckoutPaymentMethod = 'cod' | 'razorpay';
export enum PaymentStatus { Creating = 1, AwaitingPayment = 2, Capturing = 3, Paid = 4, Cancelled = 5, Expired = 6, ReviewRequired = 7 }
export interface PaymentMethods { cashOnDeliveryEnabled: boolean; razorpayEnabled: boolean; mode: number; }
export interface PaymentCheckout {
  transactionId: string; status: PaymentStatus; razorpayOrderId: string | null; keyId: string | null;
  amount: number; currency: string; expiresAt: string; orderId: number | null; failureReason: string | null; order: CheckoutOrder | null;
}
export interface RazorpayCallback { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string; }
