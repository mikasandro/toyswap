import {
  assertDeliveryMethod,
  carrierProductCode,
  DEFAULT_TOY_WEIGHT_G,
  isHandDelivery,
  type DeliveryMethod,
} from "../../packages/shared/src/delivery";

export type CarrierAddress = {
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode: string;
  city: string;
  countryCode: string;
};

export type ShippingQuoteRequest = {
  carrier: DeliveryMethod;
  weightG: number;
  from: CarrierAddress;
  to: CarrierAddress;
  relayPointId?: string;
};

export type ShippingQuoteResponse = {
  quoteId: string;
  costCents: number;
  estimatedDays?: number;
  mock: boolean;
  provider: string;
};

export type CreateLabelRequest = ShippingQuoteRequest & {
  quoteId: string;
  exchangeId: string;
  userId: string;
};

export type CreateLabelResponse = {
  externalId: string;
  trackingNumber: string;
  labelPdfBase64: string;
  mock: boolean;
  provider: string;
};

const MOCK_RATES_CENTS: Record<Exclude<DeliveryMethod, "hand_delivery">, number> = {
  colissimo: 699,
  mondial_relay: 499,
  chronopost: 1299,
};

function getProvider(): "mock" | "sendcloud" | "boxtal" {
  const raw = process.env.SHIPPING_PROVIDER?.trim().toLowerCase();
  if (raw === "sendcloud" || raw === "boxtal") return raw;
  if (process.env.SENDCLOUD_PUBLIC_KEY && process.env.SENDCLOUD_SECRET_KEY) {
    return "sendcloud";
  }
  if (process.env.BOXTAL_ACCESS_KEY && process.env.BOXTAL_SECRET_KEY) {
    return "boxtal";
  }
  return "mock";
}

function mockTracking(carrier: Exclude<DeliveryMethod, "hand_delivery">): string {
  switch (carrier) {
    case "colissimo":
      return `6A${Date.now().toString().slice(-10)}`;
    case "mondial_relay":
      return `MR${Date.now().toString().slice(-10)}`;
    case "chronopost":
      return `XY${Date.now().toString().slice(-9)}FR`;
    default: {
      const _exhaustive: never = carrier;
      return _exhaustive;
    }
  }
}

/** PDF minimal valide (placeholder étiquette). */
function mockLabelPdfBase64(
  trackingNumber: string,
  carrier: Exclude<DeliveryMethod, "hand_delivery">
): string {
  const text = `Loopi - Etiquette ${carrier}\\nSuivi: ${trackingNumber}\\nMode sandbox`;
  const pdf = `%PDF-1.1
1 0 obj<<>>endobj
2 0 obj<</Length ${text.length + 50}>>stream
BT /F1 12 Tf 50 750 Td (${text}) Tj ET
endstream endobj
3 0 obj<</Type /Page /Parent 4 0 R /MediaBox [0 0 612 792] /Contents 2 0 R>>endobj
4 0 obj<</Type /Pages /Kids [3 0 R] /Count 1>>endobj
5 0 obj<</Type /Catalog /Pages 4 0 R>>endobj
trailer<</Root 5 0 R>>
%%EOF`;
  return Buffer.from(pdf, "utf-8").toString("base64");
}

export function isCarrierConfigured(): boolean {
  return getProvider() !== "mock";
}

export async function fetchShippingQuote(
  input: ShippingQuoteRequest
): Promise<ShippingQuoteResponse> {
  if (isHandDelivery(input.carrier)) {
    throw new Error("Pas de bordereau pour la remise en main propre.");
  }

  const provider = getProvider();
  const product = carrierProductCode(input.carrier);
  const weightG = input.weightG || DEFAULT_TOY_WEIGHT_G;

  if (provider === "mock") {
    const postalCarrier = input.carrier as Exclude<DeliveryMethod, "hand_delivery">;
    return {
      quoteId: `mock_${product}_${Date.now()}`,
      costCents: MOCK_RATES_CENTS[postalCarrier],
      estimatedDays: input.carrier === "chronopost" ? 1 : 3,
      mock: true,
      provider: "mock",
    };
  }

  if (provider === "sendcloud") {
    return fetchSendcloudQuote(input, product, weightG);
  }

  throw new Error(
    "Intégration Boxtal non configurée — définissez SHIPPING_PROVIDER=mock ou SENDCLOUD_*."
  );
}

async function fetchSendcloudQuote(
  input: ShippingQuoteRequest,
  product: string,
  weightG: number
): Promise<ShippingQuoteResponse> {
  const publicKey = process.env.SENDCLOUD_PUBLIC_KEY;
  const secretKey = process.env.SENDCLOUD_SECRET_KEY;
  if (!publicKey || !secretKey) {
    throw new Error("Clés Sendcloud manquantes.");
  }

  const auth = Buffer.from(`${publicKey}:${secretKey}`).toString("base64");
  const response = await fetch("https://panel.sendcloud.sc/api/v2/shipping-price", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to_country: input.to.countryCode,
      from_country: input.from.countryCode,
      weight: String(weightG / 1000),
      weight_unit: "kilogram",
      shipping_method_id: product,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Devis Sendcloud indisponible (${response.status}): ${detail.slice(0, 200)}`);
  }

  const data = (await response.json()) as { price?: string; id?: number };
  const costCents = Math.round(Number(data.price ?? 0) * 100);
  const postalCarrier = input.carrier as Exclude<DeliveryMethod, "hand_delivery">;
  return {
    quoteId: String(data.id ?? `sc_${Date.now()}`),
    costCents: costCents > 0 ? costCents : MOCK_RATES_CENTS[postalCarrier],
    estimatedDays: 3,
    mock: false,
    provider: "sendcloud",
  };
}

export async function createShippingLabel(
  input: CreateLabelRequest
): Promise<CreateLabelResponse> {
  if (isHandDelivery(input.carrier)) {
    throw new Error("Pas de bordereau pour la remise en main propre.");
  }

  const provider = getProvider();
  const product = carrierProductCode(input.carrier);

  if (provider === "mock") {
    const postalCarrier = input.carrier as Exclude<DeliveryMethod, "hand_delivery">;
    const trackingNumber = mockTracking(postalCarrier);
    return {
      externalId: input.quoteId,
      trackingNumber,
      labelPdfBase64: mockLabelPdfBase64(trackingNumber, postalCarrier),
      mock: true,
      provider: "mock",
    };
  }

  if (provider === "sendcloud") {
    return createSendcloudLabel(input, product);
  }

  throw new Error("Fournisseur transporteur non configuré.");
}

async function createSendcloudLabel(
  input: CreateLabelRequest,
  product: string
): Promise<CreateLabelResponse> {
  const publicKey = process.env.SENDCLOUD_PUBLIC_KEY;
  const secretKey = process.env.SENDCLOUD_SECRET_KEY;
  if (!publicKey || !secretKey) {
    throw new Error("Clés Sendcloud manquantes.");
  }

  const auth = Buffer.from(`${publicKey}:${secretKey}`).toString("base64");
  const response = await fetch("https://panel.sendcloud.sc/api/v2/parcels", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      parcel: {
        name: input.to.fullName,
        company_name: "",
        address: input.to.addressLine1,
        address_2: input.to.addressLine2 ?? "",
        city: input.to.city,
        postal_code: input.to.postalCode,
        country: input.to.countryCode,
        telephone: input.to.phone,
        email: input.to.email ?? "",
        weight: String((input.weightG || DEFAULT_TOY_WEIGHT_G) / 1000),
        order_number: input.exchangeId,
        shipment: { id: product },
        from_name: input.from.fullName,
        from_company_name: "Loopi",
        from_address_1: input.from.addressLine1,
        from_address_2: input.from.addressLine2 ?? "",
        from_city: input.from.city,
        from_postal_code: input.from.postalCode,
        from_country: input.from.countryCode,
        from_telephone: input.from.phone,
        from_email: input.from.email ?? "",
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Création étiquette Sendcloud échouée (${response.status}): ${detail.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    parcel?: {
      id?: number;
      tracking_number?: string;
      label?: { normal_printer?: string[] };
    };
  };

  const trackingNumber = data.parcel?.tracking_number ?? mockTracking(
    input.carrier as Exclude<DeliveryMethod, "hand_delivery">
  );
  const labelUrl = data.parcel?.label?.normal_printer?.[0];
  let labelPdfBase64 = mockLabelPdfBase64(
    trackingNumber,
    input.carrier as Exclude<DeliveryMethod, "hand_delivery">
  );

  if (labelUrl) {
    const labelRes = await fetch(labelUrl, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (labelRes.ok) {
      const buffer = Buffer.from(await labelRes.arrayBuffer());
      labelPdfBase64 = buffer.toString("base64");
    }
  }

  return {
    externalId: String(data.parcel?.id ?? input.quoteId),
    trackingNumber,
    labelPdfBase64,
    mock: false,
    provider: "sendcloud",
  };
}
