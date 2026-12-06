"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";

export async function createGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser("/groups");
  const name = String(formData.get("groupName") ?? "").trim();
  if (name.length < 2 || name.length > 60) return { error: "Group name must be 2–60 characters." };

  const supabase = await createClient();
  const { data: groupId, error } = await supabase.rpc("create_group", { p_name: name });
  if (error) return { error: error.message };

  const { data: group } = await supabase.from("groups").select("slug").eq("id", groupId).single();
  redirect(group ? `/g/${group.slug}` : "/groups");
}

export async function joinGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").trim();
  await requireUser(`/join/${encodeURIComponent(code)}`);
  const displayName = String(formData.get("displayName") ?? "").trim();
  if (!code) return { error: "Enter an invite code." };

  const supabase = await createClient();
  const { data: groupId, error } = await supabase.rpc("join_group", {
    p_invite_code: code,
    p_display_name: displayName || null,
  });
  if (error) {
    if (error.code === "23505") return { error: `${error.message}` };
    if (error.message.includes("Invalid invite code")) return { error: "That invite code doesn't match any group." };
    return { error: error.message };
  }

  const { data: group } = await supabase.from("groups").select("slug").eq("id", groupId).single();
  redirect(group ? `/g/${group.slug}` : "/groups");
}
