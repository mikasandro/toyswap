import { APP_BRAND_NAME } from "../../packages/shared/src/types";
import type Stripe from "stripe";

/** Nom affiché sur Stripe Checkout (bouton « S'abonner à … », en-tête). */
export function getStripeCheckoutBranding(): Pick<
  Stripe.Checkout.SessionCreateParams,
  "branding_settings"
> {
  return {
    branding_settings: {
      display_name: APP_BRAND_NAME,
    },
  };
}

export { APP_BRAND_NAME };
