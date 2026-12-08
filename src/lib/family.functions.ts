import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireFamily, requireFamilyOwner } from "@/lib/family-auth";
import { requireParentUnlocked } from "@/lib/parent-unlock";
import { canInviteAdult, grantHoursValid, isGrantActive, MAX_SUPPORT_GRANT_HOURS } from "@/lib/family-rules";

/** Who am I in my family. Never throws on access problems: returns the reason instead. */
export const getFamilyMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { resolveFamilyAccess } = await import("@/lib/family-access.server");
    const a = await resolveFamilyAccess(context.userId, context.claims);
    if (!a.ok) return { ok: false as const, error: a.error, role: null, familyId: null, legacyDual: false };
    return { ok: true as const, error: null, role: a.role, familyId: a.familyId, legacyDual: a.legacyDual };
  });

export const listFamilyAdults = createServerFn({ method: "GET" })
  .middleware([requireFamily])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("family_members")
      .select("id, user_id, role, status, invited_email, created_at")
      .eq("family_id", context.userId)
      .in("status", ["active", "invited"])
      .order("created_at");
    if (error) throw new Error(error.message);
    const ids = (data ?? []).map((m) => m.user_id).filter(Boolean) as string[];
    const { data: profs } = ids.length
      ? await supabaseAdmin.from("profiles").select("id, email, name").in("id", ids)
      : { data: [] as any[] };
    const byId = new Map((profs ?? []).map((p: any) => [p.id, p]));
    return {
      me: context.actorUserId,
      myRole: context.familyRole,
      members: (data ?? []).map((m) => ({
        id: m.id,
        userId: m.user_id,
        role: m.role as "owner" | "adult",
        status: m.status as "active" | "invited",
        email: (byId.get(m.user_id ?? "")?.email ?? m.invited_email ?? "") as string,
        name: (byId.get(m.user_id ?? "")?.name ?? null) as string | null,
      })),
    };
  });

export const inviteAdult = createServerFn({ method: "POST" })
  .middleware([requireParentUnlocked, requireFamilyOwner])
  .inputValidator((d: unknown) => z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("family_members").select("id, role, status, invited_email, user_id")
      .eq("family_id", context.userId).in("status", ["active", "invited"]);
    const adults = (rows ?? []).filter((r) => r.role === "adult");
    if (!canInviteAdult(adults.length)) throw new Error("limit");
    const { data: ownerProf } = await supabaseAdmin.from("profiles").select("email").eq("id", context.actorUserId).maybeSingle();
    if ((ownerProf?.email ?? "").toLowerCase() === data.email) throw new Error("self");
    if ((rows ?? []).some((r) => (r.invited_email ?? "").toLowerCase() === data.email)) throw new Error("duplicate");
    const { data: staff } = await supabaseAdmin.from("platform_staff").select("user_id").ilike("email", data.email).maybeSingle();
    if (staff) throw new Error("platform_account");
    const { data: pending } = await supabaseAdmin.from("family_members").select("id")
      .eq("status", "invited").ilike("invited_email", data.email).maybeSingle();
    if (pending) throw new Error("taken");
    const { data: prof } = await supabaseAdmin.from("profiles").select("id").ilike("email", data.email).maybeSingle();
    if (prof) {
      const { data: fm } = await supabaseAdmin.from("family_members").select("role, family_id")
        .eq("user_id", prof.id).eq("status", "active").maybeSingle();
      if (fm && fm.role === "adult") throw new Error("taken");
      const [{ count: kids }, { count: chans }] = await Promise.all([
        supabaseAdmin.from("child_profiles").select("id", { count: "exact", head: true }).eq("parent_user_id", prof.id),
        supabaseAdmin.from("whitelist_channels").select("id", { count: "exact", head: true }).eq("parent_user_id", prof.id),
      ]);
      if ((kids ?? 0) > 0 || (chans ?? 0) > 0) throw new Error("hasData");
    }
    const { error } = await supabaseAdmin.from("family_members").insert({
      family_id: context.userId, role: "adult", status: "invited", invited_email: data.email,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removeAdult = createServerFn({ method: "POST" })
  .middleware([requireParentUnlocked, requireFamilyOwner])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("family_members")
      .update({ status: "removed" })
      .eq("id", data.id).eq("family_id", context.userId).eq("role", "adult");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const transferOwnership = createServerFn({ method: "POST" })
  .middleware([requireParentUnlocked, requireFamilyOwner])
  .inputValidator((d: unknown) => z.object({ toUserId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("transfer_family_ownership", {
      _family: context.userId, _from: context.actorUserId, _to: data.toUserId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- support access ----------
export const listSupportAccess = createServerFn({ method: "GET" })
  .middleware([requireFamilyOwner])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: grants }, { data: log }] = await Promise.all([
      supabaseAdmin.from("support_grants").select("id, reason, starts_at, expires_at, revoked_at, created_at")
        .eq("family_id", context.userId).order("created_at", { ascending: false }).limit(20),
      supabaseAdmin.from("platform_access_log").select("id, actor_user_id, actor_level, action, reason, created_at")
        .eq("family_id", context.userId)
        .in("action", ["support_session_start", "support_session_end"])
        .order("created_at", { ascending: false }).limit(50),
    ]);
    const actorIds = [...new Set((log ?? []).map((l) => l.actor_user_id))];
    const { data: staff } = actorIds.length
      ? await supabaseAdmin.from("platform_staff").select("user_id, email").in("user_id", actorIds)
      : { data: [] as any[] };
    const emails = new Map((staff ?? []).map((s: any) => [s.user_id, s.email]));
    return {
      maxHours: MAX_SUPPORT_GRANT_HOURS,
      grants: (grants ?? []).map((g) => ({ ...g, active: isGrantActive(g as any) })),
      entries: (log ?? []).map((l) => ({
        id: l.id, action: l.action, at: l.created_at, who: emails.get(l.actor_user_id) ?? "SafeTube", level: l.actor_level,
      })),
    };
  });

export const grantSupportAccess = createServerFn({ method: "POST" })
  .middleware([requireParentUnlocked, requireFamilyOwner])
  .inputValidator((d: unknown) =>
    z.object({ hours: z.number().int(), reason: z.string().trim().max(300).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!grantHoursValid(data.hours)) throw new Error("invalid_duration");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date();
    const { error } = await supabaseAdmin.from("support_grants").insert({
      family_id: context.userId, granted_by: context.actorUserId, reason: data.reason || null,
      starts_at: now.toISOString(), expires_at: new Date(now.getTime() + data.hours * 3600_000).toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeSupportAccess = createServerFn({ method: "POST" })
  .middleware([requireFamilyOwner])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("support_grants")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.id).eq("family_id", context.userId).is("revoked_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
