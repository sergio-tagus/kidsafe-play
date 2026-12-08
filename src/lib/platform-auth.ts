import { createMiddleware } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { hasLevel, type PlatformLevel } from "@/lib/family-rules";

/**
 * Console gate: active platform staff with at least `min` level, signed in with
 * email + password and verified with TOTP (aal2). A parent (Google) session never passes.
 */
export function requirePlatform(min: PlatformLevel) {
  return createMiddleware({ type: "function" })
    .middleware([requireSupabaseAuth])
    .server(async ({ next, context }) => {
      const claims: any = context.claims;
      const methods: string[] = (Array.isArray(claims?.amr) ? claims.amr : []).map((a: any) => a?.method);
      if (!methods.includes("password")) throw new Error("platform:password_required");
      if (claims?.aal !== "aal2") throw new Error("platform:mfa_required");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: staff } = await supabaseAdmin
        .from("platform_staff").select("level, status, email").eq("user_id", context.userId).maybeSingle();
      if (!hasLevel(staff as any, min)) throw new Error("platform:forbidden");
      return next({ context: { staffLevel: staff!.level as PlatformLevel, staffEmail: staff!.email as string } });
    });
}

export async function logPlatformAccess(entry: {
  actor: string; level: string; action: string; familyId?: string | null; reason?: string | null; details?: unknown;
}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("platform_access_log").insert({
    actor_user_id: entry.actor, actor_level: entry.level, action: entry.action,
    family_id: entry.familyId ?? null, reason: entry.reason ?? null, details: (entry.details ?? null) as any,
  });
  if (error) throw new Error(error.message);
}

/** Shape every console action on a family must send: which family and why. */
export const platformFamilyShape = {
  familyId: z.string().uuid(),
  reason: z.string().trim().min(3).max(300),
};

/**
 * Console action on one family's channels/videos: logs it and returns an admin
 * client plus the family id to use as `parent_user_id`. Never touches profiles or history.
 */
export async function platformFamily(
  context: { userId: string; staffLevel: string },
  familyId: string,
  reason: string,
  action: string,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: owner } = await supabaseAdmin.from("family_members").select("id")
    .eq("family_id", familyId).eq("role", "owner").eq("status", "active").maybeSingle();
  if (!owner) throw new Error("family_not_found");
  await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action, familyId, reason });
  return { supabase: supabaseAdmin, userId: familyId };
}
