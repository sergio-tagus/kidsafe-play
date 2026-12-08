import { describe, it, expect } from "vitest";
import {
  canFamily, hasLevel, canInviteAdult, decideFamilyAccess, boundaryAllowsStaff,
  platformKeepsOwner, familyKeepsOwner, isGrantActive, grantHoursValid,
} from "./family-rules";

describe("owner / adult permissions", () => {
  it("adults manage profiles, channels, categories, limits and history", () => {
    for (const a of ["manage_profiles", "manage_channels", "manage_categories", "manage_limits", "view_history"] as const)
      expect(canFamily("adult", a)).toBe(true);
  });
  it("only the owner invites, changes PIN, deletes, transfers, subscribes and grants support", () => {
    for (const a of ["manage_adults", "change_pin", "delete_account", "transfer_ownership", "manage_subscription", "grant_support"] as const) {
      expect(canFamily("adult", a)).toBe(false);
      expect(canFamily("owner", a)).toBe(true);
    }
  });
  it("max 3 adults besides the owner", () => {
    expect(canInviteAdult(2)).toBe(true);
    expect(canInviteAdult(3)).toBe(false);
  });
});

describe("platform / family boundary", () => {
  const base = { membership: null, amr: [{ method: "oauth", timestamp: 1 }], legacyLinkCutoff: null, familyHasAdults: false, actorUserId: "u" };
  it("a platform account cannot use the parent panel", () => {
    expect(decideFamilyAccess({ ...base, staff: { status: "active", legacy_dual_identity: false } })).toEqual({ ok: false, error: "platform_account" });
  });
  it("the legacy dual identity keeps its family", () => {
    const r = decideFamilyAccess({ ...base, staff: { status: "active", legacy_dual_identity: true } });
    expect(r.ok).toBe(true);
  });
  it("password sessions never open a family", () => {
    expect(decideFamilyAccess({ ...base, staff: null, amr: [{ method: "password" }] })).toEqual({ ok: false, error: "password_session" });
  });
  it("family members cannot become staff unless legacy", () => {
    expect(boundaryAllowsStaff(true, false)).toBe(false);
    expect(boundaryAllowsStaff(true, true)).toBe(true);
    expect(boundaryAllowsStaff(false, false)).toBe(true);
  });
  it("adults act on their family's data", () => {
    const r = decideFamilyAccess({ ...base, staff: null, membership: { familyId: "f", role: "adult" } });
    expect(r).toEqual({ ok: true, familyId: "f", role: "adult", legacyDual: false });
  });
});

describe("old shared sessions are closed after the cutoff", () => {
  const base = { staff: null, membership: { familyId: "f", role: "owner" as const }, familyHasAdults: true, actorUserId: "f", legacyLinkCutoff: 1000 };
  it("magic-link session before cutoff must sign in again", () => {
    expect(decideFamilyAccess({ ...base, amr: [{ method: "magiclink", timestamp: 999 }] })).toEqual({ ok: false, error: "relogin_required" });
  });
  it("owner's Google session is kept", () => {
    expect(decideFamilyAccess({ ...base, amr: [{ method: "oauth", timestamp: 1 }] }).ok).toBe(true);
  });
  it("magic-link after cutoff is kept", () => {
    expect(decideFamilyAccess({ ...base, amr: [{ method: "magiclink", timestamp: 1001 }] }).ok).toBe(true);
  });
});

describe("last owner", () => {
  it("platform always keeps an active owner", () => {
    const staff = [{ user_id: "a", level: "owner", status: "active" }, { user_id: "b", level: "support", status: "active" }];
    expect(platformKeepsOwner(staff, { user_id: "a", status: "suspended" })).toBe(false);
    expect(platformKeepsOwner([...staff, { user_id: "c", level: "owner", status: "active" }], { user_id: "a", status: "suspended" })).toBe(true);
  });
  it("family keeps exactly one active owner", () => {
    const m = [{ user_id: "o", role: "owner", status: "active" }, { user_id: "a", role: "adult", status: "active" }];
    expect(familyKeepsOwner(m, { user_id: "o", role: "adult" })).toBe(false);
    expect(familyKeepsOwner(m, { user_id: "a", status: "removed" })).toBe(true);
  });
});

describe("platform levels", () => {
  it("support < operations < owner", () => {
    expect(hasLevel({ level: "support", status: "active" }, "operations")).toBe(false);
    expect(hasLevel({ level: "operations", status: "active" }, "support")).toBe(true);
    expect(hasLevel({ level: "owner", status: "active" }, "owner")).toBe(true);
    expect(hasLevel({ level: "owner", status: "suspended" }, "support")).toBe(false);
  });
});

describe("support grants", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  it("active only between start and expiry and not revoked", () => {
    expect(isGrantActive({ starts_at: "2026-12-08T10:00:00Z", expires_at: "2026-12-08T13:00:00Z", revoked_at: null }, now)).toBe(true);
    expect(isGrantActive({ starts_at: "2026-12-08T10:00:00Z", expires_at: "2026-12-08T11:00:00Z", revoked_at: null }, now)).toBe(false);
    expect(isGrantActive({ starts_at: "2026-12-08T10:00:00Z", expires_at: "2026-12-08T13:00:00Z", revoked_at: "2026-12-08T11:00:00Z" }, now)).toBe(false);
  });
  it("max 72 hours", () => {
    expect(grantHoursValid(72)).toBe(true);
    expect(grantHoursValid(73)).toBe(false);
    expect(grantHoursValid(0)).toBe(false);
  });
});
