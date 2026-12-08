/** Pure rules for families and platform staff. Shared by server code and tests. */

export type FamilyRole = "owner" | "adult";
export type PlatformLevel = "support" | "operations" | "owner";

export const MAX_FAMILY_ADULTS = 3;
export const MAX_SUPPORT_GRANT_HOURS = 72;

export type FamilyAction =
  | "manage_profiles" | "manage_channels" | "manage_categories" | "manage_limits" | "view_history"
  | "manage_adults" | "change_pin" | "delete_account" | "transfer_ownership"
  | "manage_subscription" | "grant_support";

const OWNER_ONLY: FamilyAction[] = [
  "manage_adults", "change_pin", "delete_account", "transfer_ownership", "manage_subscription", "grant_support",
];

export function canFamily(role: FamilyRole | null, action: FamilyAction): boolean {
  if (!role) return false;
  if (role === "owner") return true;
  return !OWNER_ONLY.includes(action);
}

export function levelRank(level: string | null | undefined): number {
  return level === "support" ? 1 : level === "operations" ? 2 : level === "owner" ? 3 : 0;
}

export function hasLevel(staff: { level: string; status: string } | null, min: PlatformLevel): boolean {
  return !!staff && staff.status === "active" && levelRank(staff.level) >= levelRank(min);
}

/** Adults counted against the limit: active + pending invitations. */
export function canInviteAdult(currentAdults: number): boolean {
  return currentAdults < MAX_FAMILY_ADULTS;
}

export type AmrEntry = { method?: string; timestamp?: number };

export type FamilyAccessInput = {
  membership: { familyId: string; role: FamilyRole } | null;
  staff: { status: string; legacy_dual_identity: boolean } | null;
  amr: AmrEntry[];
  /** Seconds since epoch; magic-link sessions issued before it are closed for families with adults. */
  legacyLinkCutoff: number | null;
  familyHasAdults: boolean;
  actorUserId: string;
};

export type FamilyAccess =
  | { ok: true; familyId: string; role: FamilyRole; legacyDual: boolean }
  | { ok: false; error: "platform_account" | "password_session" | "relogin_required" };

export function decideFamilyAccess(i: FamilyAccessInput): FamilyAccess {
  const legacy = !!i.staff && i.staff.legacy_dual_identity;
  if (i.staff && i.staff.status !== "suspended" && !legacy) return { ok: false, error: "platform_account" };
  const methods = i.amr.map((a) => a.method ?? "");
  if (methods.includes("password") && !legacy) return { ok: false, error: "password_session" };
  const m = i.membership ?? { familyId: i.actorUserId, role: "owner" as const };
  if (m.role === "owner" && i.familyHasAdults && i.legacyLinkCutoff) {
    const link = i.amr.find((a) => a.method === "magiclink" || a.method === "otp");
    const hasOauth = methods.includes("oauth");
    if (link && !hasOauth && Number(link.timestamp ?? 0) < i.legacyLinkCutoff) {
      return { ok: false, error: "relogin_required" };
    }
  }
  return { ok: true, familyId: m.familyId, role: m.role, legacyDual: legacy };
}

/** A family account (active member) cannot become platform staff unless flagged legacy. */
export function boundaryAllowsStaff(isActiveFamilyMember: boolean, legacy: boolean): boolean {
  return !isActiveFamilyMember || legacy;
}

/** Changing an owner's level/status is allowed only if another active owner remains. */
export function platformKeepsOwner(
  staff: { user_id: string; level: string; status: string }[],
  change: { user_id: string; level?: string; status?: string },
): boolean {
  const after = staff.map((s) => (s.user_id === change.user_id ? { ...s, ...change } : s));
  return after.some((s) => s.level === "owner" && s.status === "active");
}

export function familyKeepsOwner(
  members: { user_id: string | null; role: string; status: string }[],
  change: { user_id: string; role?: string; status?: string },
): boolean {
  const after = members.map((m) => (m.user_id === change.user_id ? { ...m, ...change } : m));
  return after.filter((m) => m.role === "owner" && m.status === "active").length === 1;
}

export type SupportGrant = { starts_at: string; expires_at: string; revoked_at: string | null };

export function isGrantActive(g: SupportGrant, now: Date = new Date()): boolean {
  const t = now.getTime();
  return !g.revoked_at && new Date(g.starts_at).getTime() <= t && new Date(g.expires_at).getTime() > t;
}

export function grantHoursValid(hours: number): boolean {
  return Number.isFinite(hours) && hours > 0 && hours <= MAX_SUPPORT_GRANT_HOURS;
}
