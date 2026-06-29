import {
  formatPriceEur,
  getBundleServiceFeeCents,
  getCheckoutShipmentUserId,
  getServiceFeeEurForExchange,
  hasUserPaidServiceFee,
  isHandDelivery,
} from "@/lib/pricing";
import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getStripeCheckoutBranding } from "@/lib/stripe-branding";
import { getStripe, getSupabaseAdmin, getSupabaseUserClient, resolveStripeCustomerId } from "@/lib/stripe-server";

export function OPTIONS() {
  return corsOptions();
}

export async function POST(request: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) {
      return withCors(
        NextResponse.json({ error: "STRIPE_SECRET_KEY manquante." }, { status: 500 })
      );
    }

    const authHeader = request.headers.get("Authorization");
    const supabase = getSupabaseUserClient(authHeader);
    if (!supabase) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return withCors(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }

    const body = (await request.json()) as { exchangeId?: string };
    if (!body.exchangeId) {
      return withCors(NextResponse.json({ error: "exchangeId requis." }, { status: 400 }));
    }

    const { data: exchange } = await supabase
      .from("exchanges")
      .select(
        "id, type, status, initiator_id, recipient_id, service_fee_paid_at, initiator_service_fee_paid_at, recipient_service_fee_paid_at, bundle_item_count, delivery_method"
      )
      .eq("id", body.exchangeId)
      .single();

    if (!exchange) {
      return withCors(NextResponse.json({ error: "Échange introuvable." }, { status: 404 }));
    }
    if (exchange.initiator_id !== user.id && exchange.recipient_id !== user.id) {
      return withCors(NextResponse.json({ error: "Action non autorisée." }, { status: 403 }));
    }
    if (exchange.type === "don" && exchange.initiator_id !== user.id) {
      return withCors(
        NextResponse.json(
          { error: "En mode don, seul le receveur peut régler les frais." },
          { status: 403 }
        )
      );
    }
    if (exchange.status !== "awaiting_shipment") {
      return withCors(
        NextResponse.json({ error: "L'échange n'est pas en attente d'envoi." }, { status: 400 })
      );
    }

    const mappedExchange = {
      type: exchange.type as "swap" | "don",
      initiatorId: exchange.initiator_id,
      recipientId: exchange.recipient_id,
      serviceFeePaidAt: exchange.service_fee_paid_at ?? undefined,
      initiatorServiceFeePaidAt: exchange.initiator_service_fee_paid_at ?? undefined,
      recipientServiceFeePaidAt: exchange.recipient_service_fee_paid_at ?? undefined,
    };

    if (hasUserPaidServiceFee(mappedExchange, user.id)) {
      return withCors(NextResponse.json({ error: "Frais de service déjà réglés." }, { status: 400 }));
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "email, stripe_customer_id, subscription_status, premium_grace_until, referral_premium_until, leaderboard_premium_until"
      )
      .eq("id", user.id)
      .single();

    const bundleCount = Math.min(Math.max(exchange.bundle_item_count ?? 1, 1), 3);
    const feeStatus = profile?.subscription_status;
    const feeGrace = profile?.premium_grace_until ?? null;
    const feeReferral = profile?.referral_premium_until ?? null;
    const feeLeaderboard = profile?.leaderboard_premium_until ?? null;
    const serviceFeeEur = getServiceFeeEurForExchange(
      bundleCount,
      feeStatus,
      feeGrace,
      feeReferral,
      feeLeaderboard
    );
    const serviceFeeCents = getBundleServiceFeeCents(
      bundleCount,
      feeStatus,
      feeGrace,
      feeReferral,
      feeLeaderboard
    );

    const shipmentUserId = getCheckoutShipmentUserId(mappedExchange, user.id);

    const { data: shipmentQuote } = await supabase
      .from("exchange_shipments")
      .select("shipping_cost_cents, carrier")
      .eq("exchange_id", body.exchangeId)
      .eq("user_id", shipmentUserId)
      .maybeSingle();

    const shippingCostCents = shipmentQuote?.shipping_cost_cents ?? 0;
    const includeShipping = shippingCostCents > 0;
    const deliveryMethod = exchange.delivery_method ?? "colissimo";
    const needsShipping = !isHandDelivery(
      deliveryMethod as Parameters<typeof isHandDelivery>[0]
    );

    if (needsShipping && !includeShipping) {
      return withCors(
        NextResponse.json(
          {
            error:
              "Sélectionnez un mode de livraison et obtenez un devis port avant de payer.",
          },
          { status: 400 }
        )
      );
    }

    if (serviceFeeCents === 0 && !includeShipping) {
      const admin = getSupabaseAdmin();
      const now = new Date().toISOString();
      const updates: Record<string, string | number> = { updated_at: now };

      if (user.id === exchange.initiator_id) {
        updates.initiator_service_fee_paid_at = now;
        updates.initiator_service_fee_eur = 0;
        if (exchange.type === "don") {
          updates.service_fee_paid_at = now;
          updates.service_fee_eur = 0;
        }
      } else if (user.id === exchange.recipient_id) {
        updates.recipient_service_fee_paid_at = now;
        updates.recipient_service_fee_eur = 0;
      } else {
        return withCors(NextResponse.json({ error: "Payeur invalide." }, { status: 400 }));
      }

      await admin.from("exchanges").update(updates).eq("id", exchange.id);

      return withCors(
        NextResponse.json({
          url: null,
          waived: true,
          serviceFeeEur: 0,
          shippingCostEur: 0,
        })
      );
    }

    const lineItems: Array<{
      price_data: {
        currency: string;
        unit_amount: number;
        product_data: { name: string; description?: string };
      };
      quantity: number;
    }> = [];

    const isDon = exchange.type === "don";

    if (serviceFeeCents > 0 && !(isDon && includeShipping)) {
      lineItems.push({
        price_data: {
          currency: "eur",
          unit_amount: serviceFeeCents,
          product_data: {
            name: "Frais de service Loopi",
            description:
              bundleCount > 1
                ? `Lot ${bundleCount} jouets · ${formatPriceEur(serviceFeeEur)}`
                : `Commission envoi · ${formatPriceEur(serviceFeeEur)}`,
          },
        },
        quantity: 1,
      });
    }

    if (includeShipping) {
      const shippingLineCents = isDon
        ? shippingCostCents + serviceFeeCents
        : shippingCostCents;
      lineItems.push({
        price_data: {
          currency: "eur",
          unit_amount: shippingLineCents,
          product_data: {
            name: "Frais de livraison",
            description: isDon
              ? `Envoi ${String(shipmentQuote?.carrier ?? "Mondial Relay")} · frais inclus`
              : `Envoi ${String(shipmentQuote?.carrier ?? "transporteur")}`,
          },
        },
        quantity: 1,
      });
    }

    const customerId = await resolveStripeCustomerId(
      user.id,
      profile?.email ?? user.email ?? undefined,
      (profile?.stripe_customer_id as string | null) ?? null
    );

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      ...getStripeCheckoutBranding(),
      line_items: lineItems,
      success_url: `loopi://exchange/shipment-fee-success?exchange_id=${exchange.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `loopi://exchange/${exchange.id}`,
      client_reference_id: user.id,
      metadata: {
        supabase_user_id: user.id,
        exchange_id: exchange.id,
        payment_type: "service_fee",
        service_fee_eur: String(serviceFeeEur),
        shipping_cost_cents: String(shippingCostCents),
        include_shipping: includeShipping ? "true" : "false",
      },
    });

    return withCors(
      NextResponse.json({
        url: session.url,
        serviceFeeEur,
        shippingCostEur: includeShipping ? shippingCostCents / 100 : 0,
      })
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur Stripe";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}

