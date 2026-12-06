"use server";

import { revalidatePath } from "next/cache";
import { getGroupContext } from "@/lib/group";
import type { FormState } from "@/lib/form-state";

const MONTH_RE = /^\d{4}-\d{2}-01$/;

/** Set (or clear, with playerId = null) player of the month. `month` is the 1st, e.g. 2026-12-01. */
export async function setPlayerOfMonth(slug: string, month: string, playerId: string | null): Promise<FormState> {
  const { supabase, group, isAdmin } = await getGroupContext(slug);
  if (!isAdmin) return { error: "Only group admins can award player of the month." };
  if (!MONTH_RE.test(month)) return { error: "Invalid month." };

  if (playerId === null) {
    const { error } = await supabase.from("monthly_awards").delete().eq("group_id", group.id).eq("month", month);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("monthly_awards")
      .upsert({ group_id: group.id, month, player_id: playerId }, { onConflict: "group_id,month" });
    if (error) return { error: error.message };
  }
  revalidatePath(`/g/${slug}`, "layout");
  return { message: playerId ? "Player of the month awarded. 🏅" : "Award removed." };
}
