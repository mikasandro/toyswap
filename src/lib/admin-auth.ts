import type { SupabaseClient, User } from "@supabase/supabase-js";

export class AdminAuthError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "AdminAuthError";
  }
}

export async function requireStaffUser(
  supabaseUser: SupabaseClient
): Promise<User> {
  const {
    data: { user },
  } = await supabaseUser.auth.getUser();

  if (!user) {
    throw new AdminAuthError("Non authentifié.", 401);
  }

  const { data: profile, error } = await supabaseUser
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new AdminAuthError("Profil introuvable.", 403);
  }

  if (profile.role !== "admin" && profile.role !== "moderator") {
    throw new AdminAuthError("Accès réservé à l'équipe Loopi.", 403);
  }

  return user;
}
