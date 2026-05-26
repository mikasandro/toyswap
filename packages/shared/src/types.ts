export const SUBSCRIPTION_PRICE_EUR = 5.9;
export const EXCHANGES_PER_MONTH_LIMIT = 10;
export const SHIPMENT_DEADLINE_HOURS = 72;
export const MAX_FAILED_SHIPMENTS = 3;
export const SUSPENSION_DAYS = 14;
export const MAX_LISTING_PHOTOS = 6;

export const POINTS = {
  LISTING_CREATED: 300,
  EXCHANGE_RECEIVED: 600,
  REFERRAL_SUCCESS: 1000,
} as const;

export type ToyCategory =
  | "peluches"
  | "jeux_construction"
  | "jeux_societe"
  | "vehicules"
  | "poupees"
  | "sport"
  | "creatif"
  | "education"
  | "exterieur"
  | "autre";

export type ToyCondition = "neuf" | "tres_bon" | "bon" | "correct" | "usure";

export type ExchangeStatus =
  | "requested"
  | "accepted"
  | "mutually_validated"
  | "awaiting_shipment"
  | "shipped"
  | "received"
  | "completed"
  | "cancelled"
  | "disputed";

export interface Profile {
  id: string;
  displayName: string;
  avatarUrl?: string;
  city?: string;
  pointsTotal: number;
  subscriptionStatus: "none" | "active" | "past_due" | "canceled" | "trialing";
  exchangesThisMonth: number;
  hasActiveExchange: boolean;
}

export interface Listing {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: ToyCategory;
  condition: ToyCondition;
  ageMin: number;
  ageMax: number;
  isDonationOnly: boolean;
  status: "draft" | "published" | "reserved" | "exchanged" | "archived";
  photos: string[];
  owner?: Pick<Profile, "displayName" | "city" | "avatarUrl">;
  distanceKm?: number;
}

export interface Exchange {
  id: string;
  type: "swap" | "don";
  status: ExchangeStatus;
  initiatorId: string;
  recipientId: string;
  initiatorListingId: string;
  recipientListingId?: string;
  shipmentDeadlineAt?: string;
  trackingNumber?: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  points: number;
  rank: number;
}
