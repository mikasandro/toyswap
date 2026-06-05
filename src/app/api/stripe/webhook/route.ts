import type Stripe from "stripe";
import { NextResponse } from "next/server";
import {
  applySubscriptionCanceled,
  getStripe,
  markReferralIntroRedeemed,
  upsertSubscription,
} from "@/lib/stripe-server";

export async function POST(request: Request) {
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET manquante" }, { status: 500 });
    }

    const signature = request.headers.get("stripe-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const body = await request.text();
    const event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id ?? session.client_reference_id;
        if (!userId || !session.subscription) break;
        const subscription = await getStripe().subscriptions.retrieve(session.subscription as string);
        await upsertSubscription(userId, subscription);
        if (session.metadata?.referral_intro === "1") {
          await markReferralIntroRedeemed(userId);
        }
        break;
      }
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;
        if (!userId) break;
        await upsertSubscription(userId, subscription);
        if (subscription.status === "canceled" || subscription.status === "unpaid") {
          await applySubscriptionCanceled(userId);
        }
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = subscription.metadata?.supabase_user_id;
        if (!userId) break;
        await applySubscriptionCanceled(userId);
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
