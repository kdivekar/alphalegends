import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Player } from "@/lib/types";
import { normalizeWeights } from "@/lib/rating";

/**
 * Loads the group for a slug plus the caller's membership. Deduplicated per
 * request. Non-members (and unknown slugs) get a 404: RLS hides the group.
 */
export const getGroupContext = cache(async (slug: string, nextPath?: string) => {
  const user = await requireUser(nextPath ?? `/g/${slug}`);
  const supabase = await createClient();

  const { data: group } = await supabase
    .from("groups").select("id, name, slug, invite_code, logo_url, rating_weights").eq("slug", slug).maybeSingle();
  if (!group) notFound();

  const { data: me } = await supabase
    .from("players").select("id, display_name, role, user_id, is_active")
    .eq("group_id", group.id).eq("user_id", user.id)
    .maybeSingle<Player>();
  if (!me) notFound();

  return {
    user,
    supabase,
    group: group as { id: string; name: string; slug: string; invite_code: string; logo_url: string | null },
    weights: normalizeWeights(group.rating_weights),
    me,
    isAdmin: me.role === "owner" || me.role === "admin",
  };
});
