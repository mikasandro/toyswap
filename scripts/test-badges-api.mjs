import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;

if (!url || !anon) {
  console.error("Missing SUPABASE URL/ANON in env");
  process.exit(1);
}

const supabase = createClient(url, anon);

const { data: badges, error: badgesError } = await supabase
  .from("badges")
  .select("slug")
  .limit(1);

console.log("badges anon:", badgesError?.message ?? badges);

const { data: ub, error: ubError } = await supabase.from("user_badges").select("user_id").limit(1);

console.log("user_badges anon:", ubError?.message ?? ub);
