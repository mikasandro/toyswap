import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseAdmin, getSupabaseUserClient } from "@/lib/stripe-server";
import {
  getDefaultShippingAddressRow,
  mapAddressRow,
  upsertDefaultShippingAddress,
  validateAddressInput,
} from "@/lib/shipping-server";

export function OPTIONS() {
  return corsOptions();
}

export async function GET(request: Request) {
  try {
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

    const row = await getDefaultShippingAddressRow(supabase, user.id);
    return withCors(NextResponse.json({ address: row ? mapAddressRow(row) : null }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur adresse";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}

export async function PUT(request: Request) {
  try {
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

    const body = (await request.json()) as {
      fullName?: string;
      phone?: string;
      email?: string;
      addressLine1?: string;
      addressLine2?: string;
      postalCode?: string;
      city?: string;
      countryCode?: string;
    };

    const validationError = validateAddressInput(body);
    if (validationError) {
      return withCors(NextResponse.json({ error: validationError }, { status: 400 }));
    }

    const row = await upsertDefaultShippingAddress(supabase, user.id, {
      fullName: body.fullName!,
      phone: body.phone!,
      email: body.email,
      addressLine1: body.addressLine1!,
      addressLine2: body.addressLine2,
      postalCode: body.postalCode!,
      city: body.city!,
      countryCode: body.countryCode,
    });

    return withCors(NextResponse.json({ address: mapAddressRow(row) }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur adresse";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
