"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function setDisplayName(name: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const clean = name.trim().slice(0, 80);
  if (!clean) return { error: "Your name can't be empty." };
  const { error } = await supabase.from("profiles").update({ display_name: clean }).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true, name: clean };
}

export async function addContact(email: string, name?: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { error: "Enter a valid email address." };
  const { data: prof } = await supabase.from("profiles").select("id,display_name").eq("email", clean).maybeSingle();
  const { data, error } = await supabase
    .from("contacts")
    .upsert(
      { user_id: user.id, email: clean, contact_user_id: prof?.id ?? null, display_name: name?.trim() || prof?.display_name || null },
      { onConflict: "user_id,email" },
    )
    .select("*")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true, contact: data };
}

export async function removeContact(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.from("contacts").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export type ProfilePrefsInput = {
  display_name?: string;
  gender?: string | null;
  age_range?: string | null;
  interests?: string[];
  interest_details?: Record<string, string>;
  likes?: string[];
  favorite_brands?: string[];
  budget?: string | null;
  sizes?: string | null;
  about?: string | null;
  markOnboarded?: boolean;
};

const cleanList = (xs?: string[]) =>
  Array.from(new Set((xs ?? []).map((s) => s.trim()).filter(Boolean))).slice(0, 40);

// Per-category detail map; keep only non-empty values, and (when the selected
// categories are known) drop details for categories no longer selected.
const cleanDetails = (details?: Record<string, string>, keepKeys?: string[]) => {
  const out: Record<string, string> = {};
  if (!details) return out;
  const allow = keepKeys ? new Set(keepKeys) : null;
  for (const [k, v] of Object.entries(details)) {
    const key = String(k).trim().slice(0, 60);
    const val = String(v ?? "").trim().slice(0, 300);
    if (key && val && (!allow || allow.has(key))) out[key] = val;
  }
  return out;
};

export async function saveProfilePrefs(input: ProfilePrefsInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const update: Record<string, unknown> = {};
  if (input.display_name !== undefined) update.display_name = input.display_name.trim().slice(0, 80) || null;
  if (input.gender !== undefined) update.gender = input.gender?.trim() || null;
  if (input.age_range !== undefined) update.age_range = input.age_range?.trim() || null;
  if (input.interests !== undefined) update.interests = cleanList(input.interests);
  if (input.interest_details !== undefined)
    update.interest_details = cleanDetails(
      input.interest_details,
      input.interests !== undefined ? cleanList(input.interests) : undefined,
    );
  if (input.likes !== undefined) update.likes = cleanList(input.likes);
  if (input.favorite_brands !== undefined) update.favorite_brands = cleanList(input.favorite_brands);
  if (input.budget !== undefined) update.budget = input.budget?.trim().slice(0, 40) || null;
  if (input.sizes !== undefined) update.sizes = input.sizes?.trim().slice(0, 500) || null;
  if (input.about !== undefined) update.about = input.about?.trim().slice(0, 1000) || null;
  if (input.markOnboarded) update.onboarded_at = new Date().toISOString();

  if (Object.keys(update).length === 0) return { ok: true };
  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/welcome");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function setDefaultAnonymous(value: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase
    .from("profiles")
    .update({ default_anonymous: value })
    .eq("id", user.id);
  if (error) return { error: error.message };
  return { ok: true };
}
