export const APP_BRAND_NAME = "Loopi";
export const FREE_PLAN_NAME = "Loopi Gratuit";
export const SUBSCRIPTION_NAME = "Loopi Plus";
export const SUBSCRIPTION_PRICE_EUR = 2.99;
export const SUBSCRIPTION_MONTHLY_EXCHANGES_LIMIT = 5;
export const DAILY_SWIPES_LIMIT = 5;

export const SUBSCRIPTION_CANCELLATION_REASONS = [
  { id: "too_expensive", label: "Trop cher" },
  { id: "not_enough_donations", label: "Pas assez de dons" },
  { id: "found_alternative", label: "J'ai trouvé ailleurs" },
  { id: "temporary_break", label: "Pause temporaire" },
  { id: "other", label: "Autre" },
] as const;

export type SubscriptionCancellationReasonId =
  (typeof SUBSCRIPTION_CANCELLATION_REASONS)[number]["id"];
/** Résiliation dans cette fenêtre → bonus Premium. */
export const SUBSCRIPTION_CANCEL_GRACE_WINDOW_DAYS = 30;
export const SUBSCRIPTION_CANCEL_BONUS_DAYS = 15;
export const REFERRAL_REFERRER_FREE_DAYS = 30;
/** Limite de base (gratuit) pour les dons reçus ; bonus parrainage s'ajoutent via referralBonusReceivedSlots. */
export const FREE_DONATIONS_RECEIVED_LIMIT = 5;
export const FREE_SEMANTIC_MATCHES_LIMIT = 3;
/** Alertes IA (mots-clés) gratuites à vie. */
export const FREE_LISTING_ALERTS_LIMIT = 3;
export const PREMIUM_SEMANTIC_MATCHES_TOP_K = 30;
export const SERVICE_FEE_FREE_EUR = 0;
export const SERVICE_FEE_PREMIUM_EUR = 0;

export function formatPriceEur(amount: number): string {
  return `${amount.toFixed(2).replace(".", ",")} €`;
}

type SubscriptionStatusValue =
  | "none"
  | "active"
  | "past_due"
  | "canceled"
  | "trialing"
  | string
  | undefined;

function hasActivePremiumUntil(until?: string | null): boolean {
  return !!until && new Date(until) > new Date();
}

export function isPremiumSubscription(
  status: SubscriptionStatusValue,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): boolean {
  if (status === "active" || status === "trialing") return true;
  if (hasActivePremiumUntil(premiumGraceUntil)) return true;
  if (hasActivePremiumUntil(referralPremiumUntil)) return true;
  if (hasActivePremiumUntil(leaderboardPremiumUntil)) return true;
  return false;
}

export function isPremiumProfile(
  profile:
    | Pick<
        Profile,
        | "subscriptionStatus"
        | "premiumGraceUntil"
        | "referralPremiumUntil"
        | "leaderboardPremiumUntil"
      >
    | {
        subscriptionStatus?: SubscriptionStatusValue;
        premiumGraceUntil?: string | null;
        referralPremiumUntil?: string | null;
        leaderboardPremiumUntil?: string | null;
      }
    | null
    | undefined
): boolean {
  if (!profile) return false;
  return isPremiumSubscription(
    profile.subscriptionStatus,
    profile.premiumGraceUntil,
    profile.referralPremiumUntil,
    profile.leaderboardPremiumUntil
  );
}

export function getServiceFeeEur(
  subscriptionStatus: SubscriptionStatusValue,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): number {
  return isPremiumSubscription(
    subscriptionStatus,
    premiumGraceUntil,
    referralPremiumUntil,
    leaderboardPremiumUntil
  )
    ? SERVICE_FEE_PREMIUM_EUR
    : SERVICE_FEE_FREE_EUR;
}

/** Nombre max de matchs sémantiques visibles selon l'abonnement. */
export function getSemanticMatchTopK(
  subscriptionStatus: SubscriptionStatusValue,
  premiumGraceUntil?: string | null,
  referralPremiumUntil?: string | null,
  leaderboardPremiumUntil?: string | null
): number {
  return isPremiumSubscription(
    subscriptionStatus,
    premiumGraceUntil,
    referralPremiumUntil,
    leaderboardPremiumUntil
  )
    ? PREMIUM_SEMANTIC_MATCHES_TOP_K
    : FREE_SEMANTIC_MATCHES_LIMIT;
}

export function isAccountSuspended(suspendedUntil?: string): boolean {
  if (!suspendedUntil) return false;
  return new Date(suspendedUntil) > new Date();
}
export const SHIPMENT_DEADLINE_HOURS = 72;
export const MAX_FAILED_SHIPMENTS = 3;
export const MAX_EXCHANGE_CANCELLATIONS = 5;
export const SUSPENSION_DAYS = 14;
export const MAX_LISTING_PHOTOS = 3;

export const POINTS = {
  LISTING_CREATED: 300,
  EXCHANGE_RECEIVED: 100,
  REFERRAL_SUCCESS: 1000,
} as const;

/** Affichage uniforme sur les cartes annonces (indicatif visuel). */
export const LISTING_DISPLAY_POINTS = 100;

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

/** Genre cible pour annonces Mode & Accessoires. */
export type ListingGender = "boy" | "girl";

export const LISTING_GENDER_LABELS: Record<ListingGender, string> = {
  boy: "Garçon",
  girl: "Fille",
};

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

export type UserRole = "user" | "moderator" | "admin";

export function isStaffProfile(profile: Pick<Profile, "role"> | null | undefined): boolean {
  return profile?.role === "admin" || profile?.role === "moderator";
}

export interface Profile {
  id: string;
  role?: UserRole;
  displayName: string;
  avatarUrl?: string;
  city?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  geolocationEnabled?: boolean;
  bio?: string;
  pointsTotal: number;
  subscriptionStatus: "none" | "active" | "past_due" | "canceled" | "trialing";
  premiumGraceUntil?: string;
  referralPremiumUntil?: string;
  leaderboardPremiumUntil?: string;
  referralIntroEligible?: boolean;
  retentionOfferUsed?: boolean;
  subscriptionStartedAt?: string;
  /** @deprecated Conservé pour compatibilité schéma — ne plus utiliser pour les quotas. */
  exchangesThisMonth: number;
  donationsReceivedCount: number;
  /** Crédits parrainage élargissant la limite gratuite de dons reçus. */
  referralBonusReceivedSlots?: number;
  hasActiveExchange: boolean;
  failedShipmentsStreak?: number;
  suspendedUntil?: string;
  cancellationCount?: number;
  ratingAverage?: number;
  ratingCount?: number;
}

export interface ExchangeReview {
  id: string;
  exchangeId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment?: string;
  createdAt: string;
  reviewer?: Pick<Profile, "displayName" | "avatarUrl">;
  exchangeType?: "don";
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
  sizeLabel?: string;
  isDonationOnly: boolean;
  allowedDeliveryMethods?: DeliveryMethod[];
  gender?: ListingGender;
  /** Prix d'achat approximatif indicatif (€), renseigné par le donateur. */
  originalValueEur?: number;
  status: "draft" | "published" | "reserved" | "exchanged" | "archived";
  photos: string[];
  owner?: Pick<Profile, "displayName" | "city" | "avatarUrl" | "ratingAverage" | "ratingCount">;
  distanceKm?: number;
}

import type { DeliveryMethod } from "./delivery";

export type { DeliveryMethod } from "./delivery";

export interface Exchange {
  id: string;
  type: "don";
  status: ExchangeStatus;
  deliveryMethod?: DeliveryMethod;
  initiatorId: string;
  recipientId: string;
  initiatorListingId?: string;
  recipientListingId?: string;
  bundleItemCount?: number;
  bundleListingIds?: string[];
  /** @deprecated Préférer initiatorServiceFeePaidAt (don) ou les deux colonnes par rôle (échange). */
  serviceFeePaidAt?: string;
  initiatorServiceFeePaidAt?: string;
  recipientServiceFeePaidAt?: string;
  shipmentDeadlineAt?: string;
  /** @deprecated Préférer initiatorTrackingNumber / recipientTrackingNumber. */
  trackingNumber?: string;
  initiatorTrackingNumber?: string;
  recipientTrackingNumber?: string;
  initiatorShippedAt?: string;
  recipientShippedAt?: string;
  initiatorReceivedAt?: string;
  recipientReceivedAt?: string;
  createdAt: string;
  initiatorConfirmedAt?: string;
  recipientConfirmedAt?: string;
  initiatorListingTitle?: string;
  recipientListingTitle?: string;
  initiatorListingPhotoUrl?: string;
  recipientListingPhotoUrl?: string;
  otherPartyName?: string;
  completedAt?: string;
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
  | "review_pending"
  | "exchange_cancelled"
  | "free_limit_reached"
  | "badge_earned"
  | "shipment_warning"
  | "account_suspended"
  | "listing_alert_match"
  | "match_found"
  | "listing_report"
  | "admin_message";

export type ReportStatus = "pending" | "reviewed" | "action_taken" | "dismissed";

export interface ListingReport {
  id: string;
  reporterId: string;
  listingId: string;
  listingTitle?: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ListingReportDetail extends ListingReport {
  listingOwnerId: string;
  listingOwnerName?: string;
  listingPhotos?: string[];
  reporterName?: string;
}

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
  listingId?: string;
  reportId?: string;
  readAt?: string;
  createdAt: string;
}
