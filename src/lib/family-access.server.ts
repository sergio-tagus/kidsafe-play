import { decideFamilyAccess, type AmrEntry, type FamilyAccess } from "@/lib/family-rules";

/** Resolve which family the signed-in user acts on, and whether the session may do so. */
export async function resolveFamilyAccess(userId: string, claims: any): Promise<FamilyAccess> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const email = (claims?.email as string | undefined) ?? null;

  let { data: fm } = await supabaseAdmin
    .from("family_members").select("family_id, role")
    .eq("user_id", userId).eq("status", "active").maybeSingle();
  if (email && (!fm || fm.role === "owner")) {
    // An invited email that signs in joins the inviting family (only if its own family is empty).
    const { data: claimed } = await supabaseAdmin.rpc("claim_family_invite", { _user: userId, _email: email });
    if (claimed) fm = { family_id: claimed as string, role: "adult" };
  }
  const { data: staff } = await supabaseAdmin
    .from("platform_staff").select("status, legacy_dual_identity").eq("user_id", userId).maybeSingle();

  const familyId = (fm?.family_id as string | undefined) ?? userId;
  let familyHasAdults = false;
  let cutoff: number | null = null;
  if (!fm || fm.role === "owner") {
    const [{ count }, { data: setting }] = await Promise.all([
      supabaseAdmin.from("family_members").select("id", { count: "exact", head: true })
        .eq("family_id", familyId).eq("role", "adult").eq("status", "active"),
      supabaseAdmin.from("platform_settings").select("value").eq("key", "legacy_link_cutoff").maybeSingle(),
    ]);
    familyHasAdults = (count ?? 0) > 0;
    const v = (setting?.value as any)?.at;
    cutoff = typeof v === "number" ? v : null;
  }
  const amr: AmrEntry[] = Array.isArray(claims?.amr) ? claims.amr : [];
  return decideFamilyAccess({
    membership: fm ? { familyId, role: fm.role as "owner" | "adult" } : null,
    staff: staff ? { status: staff.status as string, legacy_dual_identity: !!staff.legacy_dual_identity } : null,
    amr, legacyLinkCutoff: cutoff, familyHasAdults, actorUserId: userId,
  });
}
