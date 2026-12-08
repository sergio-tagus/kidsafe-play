import { createServerFn } from "@tanstack/react-start";

/**
 * DEPRECATED: adults now sign in with their own account (family_members).
 * Kept as a no-op so old clients still loaded on a device never swap into the owner's account.
 */
export const resolveLinkedLogin = createServerFn({ method: "POST" }).handler(async () => {
  return { tokenHash: null as string | null, email: null as string | null };
});
