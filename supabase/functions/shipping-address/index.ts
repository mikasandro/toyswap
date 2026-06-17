import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";



const corsHeaders = {

  "Access-Control-Allow-Origin": "*",

  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",

};



type AddressInput = {

  fullName: string;

  phone: string;

  email?: string;

  addressLine1: string;

  addressLine2?: string;

  postalCode: string;

  city: string;

  countryCode?: string;

};



function validateAddressInput(input: Partial<AddressInput>): string | null {

  if (!input.fullName?.trim()) return "Nom complet requis.";

  if (!input.phone?.trim()) return "Téléphone requis.";

  if (!input.addressLine1?.trim()) return "Adresse requise.";

  if (!input.postalCode?.trim()) return "Code postal requis.";

  if (!input.city?.trim()) return "Ville requise.";

  return null;

}



function mapAddressRow(row: Record<string, unknown>) {

  return {

    id: row.id,

    userId: row.user_id,

    fullName: row.full_name,

    phone: row.phone,

    email: row.email ?? undefined,

    addressLine1: row.address_line1,

    addressLine2: row.address_line2 ?? undefined,

    postalCode: row.postal_code,

    city: row.city,

    countryCode: row.country_code,

    isDefault: row.is_default,

    createdAt: row.created_at ?? "",

    updatedAt: row.updated_at ?? "",

  };

}



async function geocodeFrenchAddress(input: {

  addressLine1: string;

  postalCode: string;

  city: string;

}) {

  const query = `${input.addressLine1} ${input.postalCode} ${input.city}`.trim();

  const response = await fetch(

    `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1`

  );

  if (!response.ok) return null;

  const data = await response.json();

  const feature = data.features?.[0];

  const coords = feature?.geometry?.coordinates;

  if (!coords || coords.length < 2) return null;

  const [longitude, latitude] = coords;

  return {

    latitude,

    longitude,

    city: feature?.properties?.city?.trim() || input.city.trim(),

    postalCode: feature?.properties?.postcode?.trim() || input.postalCode.trim(),

  };

}



async function syncProfileFromDefaultAddress(

  supabase: ReturnType<typeof createClient>,

  userId: string

) {

  const { data: defaultAddress } = await supabase

    .from("shipping_addresses")

    .select("*")

    .eq("user_id", userId)

    .eq("is_default", true)

    .maybeSingle();



  if (!defaultAddress) {

    await supabase

      .from("profiles")

      .update({ geolocation_enabled: false, updated_at: new Date().toISOString() })

      .eq("id", userId);

    return;

  }



  const geocoded = await geocodeFrenchAddress({

    addressLine1: String(defaultAddress.address_line1),

    postalCode: String(defaultAddress.postal_code),

    city: String(defaultAddress.city),

  });



  if (!geocoded) {

    await supabase

      .from("profiles")

      .update({

        city: defaultAddress.city,

        postal_code: defaultAddress.postal_code,

        geolocation_enabled: false,

        updated_at: new Date().toISOString(),

      })

      .eq("id", userId);

    return;

  }



  await supabase

    .from("profiles")

    .update({

      city: geocoded.city,

      postal_code: geocoded.postalCode,

      latitude: geocoded.latitude,

      longitude: geocoded.longitude,

      geolocation_enabled: true,

      updated_at: new Date().toISOString(),

    })

    .eq("id", userId);

}



async function clearDefaultFlags(supabase: ReturnType<typeof createClient>, userId: string) {

  await supabase

    .from("shipping_addresses")

    .update({ is_default: false, updated_at: new Date().toISOString() })

    .eq("user_id", userId)

    .eq("is_default", true);

}



function buildPayload(userId: string, input: AddressInput, isDefault: boolean) {

  return {

    user_id: userId,

    full_name: input.fullName.trim(),

    phone: input.phone.trim(),

    email: input.email?.trim() || null,

    address_line1: input.addressLine1.trim(),

    address_line2: input.addressLine2?.trim() || null,

    postal_code: input.postalCode.trim(),

    city: input.city.trim(),

    country_code: input.countryCode?.trim() || "FR",

    is_default: isDefault,

    updated_at: new Date().toISOString(),

  };

}



serve(async (req) => {

  if (req.method === "OPTIONS") {

    return new Response("ok", { headers: corsHeaders });

  }



  try {

    const supabaseUrl = Deno.env.get("SUPABASE_URL");

    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !supabaseAnonKey) {

      throw new Error("Configuration Supabase manquante.");

    }



    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {

      return new Response(JSON.stringify({ error: "Non authentifié" }), {

        status: 401,

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    const supabase = createClient(supabaseUrl, supabaseAnonKey, {

      global: { headers: { Authorization: authHeader } },

    });



    const {

      data: { user },

    } = await supabase.auth.getUser();

    if (!user) {

      return new Response(JSON.stringify({ error: "Non authentifié" }), {

        status: 401,

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));

    const action = String(body.action ?? (req.method === "GET" ? "getDefault" : "upsertDefault"));



    if (action === "list") {

      const { data, error } = await supabase

        .from("shipping_addresses")

        .select("*")

        .eq("user_id", user.id)

        .order("is_default", { ascending: false })

        .order("updated_at", { ascending: false });

      if (error) throw error;

      return new Response(

        JSON.stringify({ addresses: (data ?? []).map((row) => mapAddressRow(row)) }),

        { headers: { ...corsHeaders, "Content-Type": "application/json" } }

      );

    }



    if (action === "getDefault") {

      const { data } = await supabase

        .from("shipping_addresses")

        .select("*")

        .eq("user_id", user.id)

        .eq("is_default", true)

        .maybeSingle();

      return new Response(JSON.stringify({ address: data ? mapAddressRow(data) : null }), {

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    if (action === "create") {

      const input: AddressInput = {

        fullName: String(body.fullName ?? ""),

        phone: String(body.phone ?? ""),

        email: body.email ? String(body.email) : undefined,

        addressLine1: String(body.addressLine1 ?? ""),

        addressLine2: body.addressLine2 ? String(body.addressLine2) : undefined,

        postalCode: String(body.postalCode ?? ""),

        city: String(body.city ?? ""),

        countryCode: body.countryCode ? String(body.countryCode) : "FR",

      };

      const validationError = validateAddressInput(input);

      if (validationError) {

        return new Response(JSON.stringify({ error: validationError }), {

          status: 400,

          headers: { ...corsHeaders, "Content-Type": "application/json" },

        });

      }



      const { count } = await supabase

        .from("shipping_addresses")

        .select("id", { count: "exact", head: true })

        .eq("user_id", user.id);



      const makeDefault = body.isDefault ?? (count ?? 0) === 0;

      if (makeDefault) await clearDefaultFlags(supabase, user.id);



      const { data, error } = await supabase

        .from("shipping_addresses")

        .insert(buildPayload(user.id, input, makeDefault))

        .select("*")

        .single();

      if (error) throw error;

      if (makeDefault) await syncProfileFromDefaultAddress(supabase, user.id);



      return new Response(JSON.stringify({ address: mapAddressRow(data) }), {

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    if (action === "update") {

      const addressId = String(body.addressId ?? "");

      const input: AddressInput = {

        fullName: String(body.fullName ?? ""),

        phone: String(body.phone ?? ""),

        email: body.email ? String(body.email) : undefined,

        addressLine1: String(body.addressLine1 ?? ""),

        addressLine2: body.addressLine2 ? String(body.addressLine2) : undefined,

        postalCode: String(body.postalCode ?? ""),

        city: String(body.city ?? ""),

        countryCode: body.countryCode ? String(body.countryCode) : "FR",

      };

      const validationError = validateAddressInput(input);

      if (validationError || !addressId) {

        return new Response(JSON.stringify({ error: validationError || "Adresse introuvable." }), {

          status: 400,

          headers: { ...corsHeaders, "Content-Type": "application/json" },

        });

      }



      const { data: existing } = await supabase

        .from("shipping_addresses")

        .select("*")

        .eq("id", addressId)

        .eq("user_id", user.id)

        .maybeSingle();

      if (!existing) throw new Error("Adresse introuvable.");



      const { data, error } = await supabase

        .from("shipping_addresses")

        .update(buildPayload(user.id, input, Boolean(existing.is_default)))

        .eq("id", addressId)

        .eq("user_id", user.id)

        .select("*")

        .single();

      if (error) throw error;

      if (existing.is_default) await syncProfileFromDefaultAddress(supabase, user.id);



      return new Response(JSON.stringify({ address: mapAddressRow(data) }), {

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    if (action === "delete") {

      const addressId = String(body.addressId ?? "");

      const { data: existing } = await supabase

        .from("shipping_addresses")

        .select("*")

        .eq("id", addressId)

        .eq("user_id", user.id)

        .maybeSingle();

      if (!existing) throw new Error("Adresse introuvable.");



      const { error } = await supabase

        .from("shipping_addresses")

        .delete()

        .eq("id", addressId)

        .eq("user_id", user.id);

      if (error) throw error;



      if (existing.is_default) {

        const { data: nextDefault } = await supabase

          .from("shipping_addresses")

          .select("id")

          .eq("user_id", user.id)

          .order("updated_at", { ascending: false })

          .limit(1)

          .maybeSingle();



        if (nextDefault?.id) {

          await clearDefaultFlags(supabase, user.id);

          await supabase

            .from("shipping_addresses")

            .update({ is_default: true, updated_at: new Date().toISOString() })

            .eq("id", nextDefault.id);

        }

        await syncProfileFromDefaultAddress(supabase, user.id);

      }



      return new Response(JSON.stringify({ ok: true }), {

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    if (action === "setDefault") {

      const addressId = String(body.addressId ?? "");

      const { data: existing } = await supabase

        .from("shipping_addresses")

        .select("id")

        .eq("id", addressId)

        .eq("user_id", user.id)

        .maybeSingle();

      if (!existing) throw new Error("Adresse introuvable.");



      await clearDefaultFlags(supabase, user.id);

      const { data, error } = await supabase

        .from("shipping_addresses")

        .update({ is_default: true, updated_at: new Date().toISOString() })

        .eq("id", addressId)

        .eq("user_id", user.id)

        .select("*")

        .single();

      if (error) throw error;

      await syncProfileFromDefaultAddress(supabase, user.id);



      return new Response(JSON.stringify({ address: mapAddressRow(data) }), {

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    const input: AddressInput = {

      fullName: String(body.fullName ?? ""),

      phone: String(body.phone ?? ""),

      email: body.email ? String(body.email) : undefined,

      addressLine1: String(body.addressLine1 ?? ""),

      addressLine2: body.addressLine2 ? String(body.addressLine2) : undefined,

      postalCode: String(body.postalCode ?? ""),

      city: String(body.city ?? ""),

      countryCode: body.countryCode ? String(body.countryCode) : "FR",

    };

    const validationError = validateAddressInput(input);

    if (validationError) {

      return new Response(JSON.stringify({ error: validationError }), {

        status: 400,

        headers: { ...corsHeaders, "Content-Type": "application/json" },

      });

    }



    const { data: existing } = await supabase

      .from("shipping_addresses")

      .select("id")

      .eq("user_id", user.id)

      .eq("is_default", true)

      .maybeSingle();



    const payload = buildPayload(user.id, input, true);

    const { data, error } = existing?.id

      ? await supabase.from("shipping_addresses").update(payload).eq("id", existing.id).select("*").single()

      : await supabase.from("shipping_addresses").insert(payload).select("*").single();

    if (error) throw error;

    await syncProfileFromDefaultAddress(supabase, user.id);



    return new Response(JSON.stringify({ address: mapAddressRow(data) }), {

      headers: { ...corsHeaders, "Content-Type": "application/json" },

    });

  } catch (error) {

    const message = error instanceof Error ? error.message : "Erreur adresse";

    return new Response(JSON.stringify({ error: message }), {

      status: 500,

      headers: { ...corsHeaders, "Content-Type": "application/json" },

    });

  }

});

