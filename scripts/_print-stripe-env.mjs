const sk = process.env.STRIPE_SECRET_KEY ?? "";
console.log(sk.startsWith("sk_live_") ? "LIVE" : sk.startsWith("sk_test_") ? "TEST" : "MISSING");
console.log("SK_PREFIX", sk.slice(0, 16));
console.log("PRICE", process.env.STRIPE_PRICE_ID ?? "—");
console.log("WH_PREFIX", (process.env.STRIPE_WEBHOOK_SECRET ?? "").slice(0, 10));
