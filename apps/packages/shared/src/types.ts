export const FREE_PLAN_NAME = "Loopi Gratuit";
export const SUBSCRIPTION_NAME = "Loopi Illimité";
export const SUBSCRIPTION_PRICE_EUR = 2.99;
export const FREE_EXCHANGES_PER_MONTH = 3;
export const SERVICE_FEE_FREE_EUR = 0.5;
export const SERVICE_FEE_PREMIUM_EUR = 0;

export function formatPriceEur(amount: number): string {
  return `${amount.toFixed(2).replace(".", ",")} €`;
}

export function isPremiumSubscription(
  status: "none" | "active" | "past_due" | "canceled" | "trialing" | string | undefined
): boolean {
  return status === "active" || status === "trialing";
}

export function getServiceFeeEur(
  subscriptionStatus: "none" | "active" | "past_due" | "canceled" | "trialing" | string | undefined
): number {
  return isPremiumSubscription(subscriptionStatus) ? SERVICE_FEE_PREMIUM_EUR : SERVICE_FEE_FREE_EUR;
}

export function isAccountSuspended(suspendedUntil?: string): boolean {
  if (!suspendedUntil) return false;
  return new Date(suspendedUntil) > new Date();
}
export const SHIPMENT_DEADLINE_HOURS = 72;
export const MAX_FAILED_SHIPMENTS = 3;
export const SUSPENSION_DAYS = 14;
export const MAX_LISTING_PHOTOS = 6;

export const POINTS = {
  LISTING_CREATED: 300,
  EXCHANGE_RECEIVED: 100,
  REFERRAL_SUCCESS: 1000,
} as const;

export type ToyCategory =
  | "peluches"
  | "jeux_construction"
  | "jeux_societe"
  | "vehicules"
  | "poupees"
  | "puzzle"
  | "jeux_video"
  | "figurines"
  | "cartes"
  | "sport"
  | "creatif"
  | "musique"
  | "bebe"
  | "education"
  | "exterieur"
  | "autre"
  | "vetements"
  | "chaussures"
  | "accessoires"
  | "pyjamas"
  | "manteaux_vestes"
  | "puericulture"
  | "mode_autre";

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
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  geolocationEnabled?: boolean;
  pointsTotal: number;
  subscriptionStatus: "none" | "active" | "past_due" | "canceled" | "trialing";
  exchangesThisMonth: number;
  hasActiveExchange: boolean;
  failedShipmentsStreak?: number;
  suspendedUntil?: string;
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
  initiatorConfirmedAt?: string;
  recipientConfirmedAt?: string;
  initiatorListingTitle?: string;
  recipientListingTitle?: string;
  otherPartyName?: string;
}

export interface ExchangeMessage {
  id: string;
  exchangeId: string;
  senderId: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  avatarUrl?: string;
  points: number;
  rank: number;
}

export type NotificationType =
  | "exchange_requested"
  | "exchange_accepted"
  | "exchange_validation_pending"
  | "exchange_awaiting_shipment"
  | "exchange_shipment_reminder_48h"
  | "exchange_shipment_reminder_24h"
  | "exchange_shipped"
  | "exchange_completed"
  | "exchange_cancelled"
  | "free_limit_reached"
  | "badge_earned"
  | "shipment_warning"
  | "account_suspended";

export interface LoopiBadge {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
  thresholdPoints?: number;
  earnedAt?: string;
  unlocked: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type?: NotificationType;
  exchangeId?: string;
  readAt?: string;
  createdAt: string;
}
