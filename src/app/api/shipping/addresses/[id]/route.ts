import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseUserClient } from "@/lib/stripe-server";
import {
  deleteShippingAddress,
  mapAddressRow,
  updateShippingAddress,
  validateAddressInput,
} from "@/lib/shipping-server";

export function OPTIONS() {
  return corsOptions();
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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

    const row = await updateShippingAddress(supabase, user.id, id, {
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

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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

    await deleteShippingAddress(supabase, user.id, id);
    return withCors(NextResponse.json({ ok: true }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur adresse";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
