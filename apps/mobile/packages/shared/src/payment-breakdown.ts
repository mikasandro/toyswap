import { formatPriceEur } from "./types";

export interface PaymentBreakdownParams {
  payerUserId: string;
  initiatorId: string;
  shippingCostCents?: number;
  handDelivery?: boolean;
  originalValueEur?: number | null;
}

export interface PaymentBreakdown {
  itemValueEur: number;
  serviceFeeEur: number;
  shippingFeeEur: number;
  totalEur: number;
  payerRoleLabel: string;
  explanationLines: string[];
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
  const { shippingCostCents = 0, handDelivery = false, originalValueEur } = params;

  const serviceFeeEur = 0;
  const shippingFeeEur = handDelivery ? 0 : centsToEur(shippingCostCents);
  const itemValueEur = originalValueEur != null && originalValueEur > 0 ? originalValueEur : 0;
  const totalEur = roundEur(serviceFeeEur + shippingFeeEur);

  const explanationLines: string[] = [];

  if (handDelivery) {
    explanationLines.push(
      "Remise en main propre : aucun frais de livraison. Convenez du lieu via le chat."
    );
    explanationLines.push("Le donateur ne paie rien.");
  } else {
    explanationLines.push(
      "Vous réglez les frais de livraison Mondial Relay avant l'expédition du don."
    );
    explanationLines.push("Le donateur expédie le colis sans rien payer.");
  }

  if (totalEur === 0) {
    explanationLines.push(`Total : ${formatPriceEur(0)}`);
  }

  return {
    itemValueEur,
    serviceFeeEur,
    shippingFeeEur,
    totalEur,
    payerRoleLabel: "Vous recevez ce don",
    explanationLines,
    isDon: true,
    handDelivery,
  };
}
