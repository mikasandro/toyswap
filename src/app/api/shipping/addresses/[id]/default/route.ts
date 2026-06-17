import { NextResponse } from "next/server";
import { corsOptions, withCors } from "@/lib/cors";
import { getSupabaseUserClient } from "@/lib/stripe-server";
import { mapAddressRow, setDefaultShippingAddress } from "@/lib/shipping-server";

export function OPTIONS() {
  return corsOptions();
}

export async function PATCH(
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

    const row = await setDefaultShippingAddress(supabase, user.id, id);
    return withCors(NextResponse.json({ address: mapAddressRow(row) }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur adresse";
    return withCors(NextResponse.json({ error: message }, { status: 500 }));
  }
}
