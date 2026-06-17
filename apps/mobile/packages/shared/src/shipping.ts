import type { DeliveryMethod } from "./delivery";

export interface ShippingAddress {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ExchangeShipmentStatus = "pending" | "label_created" | "shipped" | "failed";

export interface ExchangeShipment {
  id: string;
  exchangeId: string;
  userId: string;
  role: "initiator" | "recipient";
  carrier: DeliveryMethod;
  status: ExchangeShipmentStatus;
  trackingNumber?: string;
  labelPdfPath?: string;
  labelExternalId?: string;
  weightG: number;
  relayPointId?: string;
  relayPointName?: string;
  shippingCostCents?: number;
  shippingQuoteId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingQuote {
  quoteId: string;
  costCents: number;
  costEur: number;
  carrier: DeliveryMethod;
  weightG: number;
  estimatedDays?: number;
  mock?: boolean;
}

export interface ShippingLabelResult {
  shipmentId: string;
  trackingNumber: string;
  labelUrl: string;
  mock?: boolean;
}

export type ShippingAddressInput = Pick<
  ShippingAddress,
  | "fullName"
  | "phone"
  | "email"
  | "addressLine1"
  | "addressLine2"
  | "postalCode"
  | "city"
  | "countryCode"
>;
