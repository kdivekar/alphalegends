"use server";

import { revalidatePath } from "next/cache";
import { getGroupContext } from "@/lib/group";
import type { FormState } from "@/lib/form-state";
import { WEIGHT_FIELDS, WEIGHT_MAX, WEIGHT_MIN } from "@/lib/rating";

const BUCKET = "group-logos";

async function requireAdmin(slug: string) {
  const ctx = await getGroupContext(slug);
  if (!ctx.isAdmin) throw new Error("Only group admins can change group settings.");
  return ctx;
}

/** Point the group at a logo the browser just uploaded (or clear it), and delete older files. */
export async function setGroupLogo(slug: string, path: string | null): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  if (path !== null && !path.startsWith(`${group.id}/`)) return { error: "That file doesn't belong to this group." };

  const logoUrl = path ? supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null;
  const { error } = await supabase.from("groups").update({ logo_url: logoUrl }).eq("id", group.id);
  if (error) return { error: error.message };

  // Best effort: remove every other file in the group's folder.
  const { data: files } = await supabase.storage.from(BUCKET).list(group.id);
  const stale = (files ?? []).map((f) => `${group.id}/${f.name}`).filter((p) => p !== path);
  if (stale.length) await supabase.storage.from(BUCKET).remove(stale);

  revalidatePath(`/g/${slug}`, "layout");
  return { message: path ? "Logo updated." : "Logo removed." };
}

export async function renameGroup(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 60) return { error: "Group name must be 2–60 characters." };
  const { error } = await supabase.from("groups").update({ name }).eq("id", group.id);
  if (error) return { error: error.message };
  revalidatePath(`/g/${slug}`, "layout");
  return { message: "Group name saved." };
}

export async function resetInviteCode(slug: string): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const { error } = await supabase.rpc("regenerate_invite_code", { p_group_id: group.id });
  if (error) return { error: error.message };
  revalidatePath(`/g/${slug}`, "layout");
  return { message: "New invite link created. The old one no longer works." };
}

/** Any member can change their own display name in the group. */
export async function renameMe(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, me } = await getGroupContext(slug);
  const name = String(formData.get("displayName") ?? "").trim();
  if (name.length < 2 || name.length > 30) return { error: "Name must be 2–30 characters." };
  const { error } = await supabase.from("players").update({ display_name: name }).eq("id", me.id);
  if (error) {
    if (error.code === "23505") return { error: `Someone in this group is already called "${name}".` };
    return { error: error.message };
  }
  revalidatePath(`/g/${slug}`, "layout");
  return { message: "Your name is updated." };
}

export async function updateRatingWeights(slug: string, weights: Record<string, number>): Promise<FormState> {
  const { supabase, group } = await requireAdmin(slug);
  const clean: Record<string, number> = {};
  for (const { key, label } of WEIGHT_FIELDS) {
    const v = weights[key];
    if (!Number.isInteger(v) || v < WEIGHT_MIN || v > WEIGHT_MAX)
      return { error: `${label} points must be a whole number from ${WEIGHT_MIN} to ${WEIGHT_MAX}.` };
    clean[key] = v;
  }
  const { error } = await supabase.from("groups").update({ rating_weights: clean }).eq("id", group.id);
  if (error) return { error: error.message };
  revalidatePath(`/g/${slug}`, "layout");
  return { message: "Points saved. Suggestions and session pages use them straight away." };
}
