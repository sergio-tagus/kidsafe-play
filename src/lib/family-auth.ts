import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Family gate for every parent/kid server function.
 * After it, `context.userId` is the FAMILY id (the key data rows use), and
 * `context.actorUserId` is the real signed-in person.
 */
export const requireFamily = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { resolveFamilyAccess } = await import("@/lib/family-access.server");
    const access = await resolveFamilyAccess(context.userId, context.claims);
    if (!access.ok) throw new Error(`family_access:${access.error}`);
    return next({
      context: {
        userId: access.familyId,
        actorUserId: context.userId,
        familyRole: access.role,
        legacyDual: access.legacyDual,
      },
    });
  });

/** Only the family owner (titular) may proceed. */
export const requireFamilyOwner = createMiddleware({ type: "function" })
  .middleware([requireFamily])
  .server(async ({ next, context }) => {
    if (context.familyRole !== "owner") throw new Error("owner_only");
    return next();
  });
