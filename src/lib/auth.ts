import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cache } from "react";
import { redirect } from "next/navigation";

import { CONSENT_TYPE_DATA_PROCESSING } from "@/lib/constants";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { Consent, Profile } from "@/types/db";

export const getCurrentUser = cache(async (): Promise<User | null> => {
  if (!getSupabaseConfig().configured) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user;
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export const getMyProfile = cache(async (): Promise<Profile | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return (data as Profile | null) ?? null;
});

export async function isAdmin(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();

  return Boolean(data);
}

export const isCurrentUserAdmin = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  return isAdmin(supabase, user.id);
});

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  const admin = await isCurrentUserAdmin();
  if (!admin) redirect("/dashboard");
  return user;
}

export async function getActiveConsent(
  supabase: SupabaseClient,
  userId: string,
): Promise<Consent | null> {
  const { data } = await supabase
    .from("consents")
    .select("*")
    .eq("user_id", userId)
    .eq("consent_type", CONSENT_TYPE_DATA_PROCESSING)
    .is("withdrawn_at", null)
    .order("granted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as Consent | null) ?? null;
}
