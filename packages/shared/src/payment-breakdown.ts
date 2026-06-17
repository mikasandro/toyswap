import { getServiceFeeEurForProfile } from "./pricing";
import {
  formatPriceEur,
  isPremiumProfile,
  type Profile,
} from "./types";

type PayerProfile = Pick<
  Profile,
  | "subscriptionStatus"
  | "premiumGraceUntil"
  | "referralPremiumUntil"
  | "leaderboardPremiumUntil"
>;

export interface PaymentBreakdownParams {
  exchangeType: "swap" | "don";
  payerUserId: string;
  initiatorId: string;
  recipientId: string;
  payerProfile: PayerProfile | null | undefined;
  otherPartyProfile?: PayerProfile | null;
  bundleItemCount?: number;
  shippingCostCents?: number;
  handDelivery?: boolean;
}

export interface PaymentBreakdown {
  itemValueEur: number;
  serviceFeeEur: number;
  shippingFeeEur: number;
  totalEur: number;
  payerRoleLabel: string;
  explanationLines: string[];
  counterpartyExplanation?: string;
  isPremiumPayer: boolean;
  isDon: boolean;
  handDelivery: boolean;
}

function centsToEur(cents: number): number {
  return Math.round(cents) / 100;
}

function roundEur(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function computePaymentBreakdown(params: PaymentBreakdownParams): PaymentBreakdown {
  const {
    exchangeType,
    payerUserId,
    initiatorId,
    recipientId,
    payerProfile,
    otherPartyProfile,
    bundleItemCount = 1,
    shippingCostCents = 0,
    handDelivery = false,
  } = params;

  const isDon = exchangeType === "don";
  const isInitiator = payerUserId === initiatorId;
  const isPremiumPayer = isPremiumProfile(payerProfile);
  const serviceFeeEur = getServiceFeeEurForProfile(bundleItemCount, payerProfile);
  const shippingFeeEur = handDelivery ? 0 : centsToEur(shippingCostCents);
  const totalEur = roundEur(serviceFeeEur + shippingFeeEur);

  const explanationLines: string[] = [];
  let counterpartyExplanation: string | undefined;
  let payerRoleLabel: string;

  if (isDon) {
    payerRoleLabel = "Vous recevez ce don";
    if (handDelivery) {
      explanationLines.push(
        "En mode don, vous réglez les frais de service avant la remise en main propre."
      );
      explanationLines.push("Le donateur ne paie rien.");
    } else {
      explanationLines.push(
        "En mode don, vous réglez les frais de service et la livraison avant l'expédition."
      );
      explanationLines.push("Le donateur expédie le colis sans rien payer.");
    }
  } else {
    payerRoleLabel = isInitiator ? "Votre envoi" : "Votre envoi";
    if (handDelivery) {
      explanationLines.push(
        "Chaque participant règle ses frais avant la remise. Convenez du lieu via le chat."
      );
    } else {
      explanationLines.push(
        "Vous réglez vos frais de service et la livraison de votre colis."
      );
    }

    const otherPremium = isPremiumProfile(otherPartyProfile);
    const otherFree = otherPartyProfile && !otherPremium;

    if (isPremiumPayer && otherFree) {
      counterpartyExplanation =
        "Votre correspondant (Gratuit) paiera la livraison et 0,50 € de frais de service.";
      explanationLines.push("Vous payez uniquement la livraison (Premium : frais de service offerts).");
    } else if (!isPremiumPayer && otherPremium) {
      counterpartyExplanation =
        "Votre correspondant (Premium) paiera uniquement la livraison.";
      explanationLines.push("Vous payez la livraison et 0,50 € de frais de service Loopi.");
    } else if (isPremiumPayer && otherPremium) {
      explanationLines.push("Loopi Illimité : frais de service offerts pour les deux participants.");
    } else {
      explanationLines.push("Chaque participant paie ses propres frais selon son abonnement.");
    }
  }

  if (isPremiumPayer && serviceFeeEur === 0 && !isDon) {
    explanationLines.push(`Frais de service : ${formatPriceEur(0)} (inclus Premium).`);
  }

  return {
    itemValueEur: 0,
    serviceFeeEur,
    shippingFeeEur,
    totalEur,
    payerRoleLabel,
    explanationLines,
    counterpartyExplanation,
    isPremiumPayer,
    isDon,
    handDelivery,
  };
}
