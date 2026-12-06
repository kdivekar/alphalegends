import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Where a signed-in user's "home" is: their group page if they belong to
 * exactly one group, otherwise the list of their groups.
 */
export async function homePath(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("players")
    .select("groups!inner(slug)")
    .eq("user_id", userId)
    .limit(2)
    .returns<{ groups: { slug: string } }[]>();
  return data?.length === 1 ? `/g/${data[0].groups.slug}` : "/groups";
}
