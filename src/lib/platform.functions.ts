import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePlatform, logPlatformAccess } from "@/lib/platform-auth";
import { isGrantActive, levelRank } from "@/lib/family-rules";
import { APP_VERSION } from "@/lib/app-version";

/** Console session state. Never throws for non-staff: the console shows the reason. */
export const getPlatformMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const claims: any = context.claims;
    const methods: string[] = (Array.isArray(claims?.amr) ? claims.amr : []).map((a: any) => a?.method);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: staff } = await supabaseAdmin
      .from("platform_staff").select("level, status, email, legacy_dual_identity").eq("user_id", context.userId).maybeSingle();
    return {
      isStaff: !!staff && staff.status === "active",
      level: (staff?.level ?? null) as "support" | "operations" | "owner" | null,
      email: staff?.email ?? null,
      legacyDual: !!staff?.legacy_dual_identity,
      password: methods.includes("password"),
      aal: (claims?.aal ?? "aal1") as string,
    };
  });

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400_000).toISOString();
}

export const getPlatformOverview = createServerFn({ method: "GET" })
  .middleware([requirePlatform("support")])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [fam, a7, a30, kids, chans] = await Promise.all([
      supabaseAdmin.from("family_members").select("id", { count: "exact", head: true }).eq("role", "owner").eq("status", "active"),
      supabaseAdmin.from("sync_settings").select("parent_user_id", { count: "exact", head: true }).gte("last_active_at", daysAgo(7)),
      supabaseAdmin.from("sync_settings").select("parent_user_id", { count: "exact", head: true }).gte("last_active_at", daysAgo(30)),
      supabaseAdmin.from("child_profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("whitelist_channels").select("id", { count: "exact", head: true }),
    ]);
    return {
      families: fam.count ?? 0, active7: a7.count ?? 0, active30: a30.count ?? 0,
      profiles: kids.count ?? 0, channels: chans.count ?? 0, version: APP_VERSION,
    };
  });

/** Platform-level data only: no child names, no viewing history. */
export const listPlatformFamilies = createServerFn({ method: "GET" })
  .middleware([requirePlatform("support")])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = daysAgo(30).slice(0, 10);
    const [{ data: members }, { data: kids }, { data: chans }, { data: sync }, { data: usage }] = await Promise.all([
      supabaseAdmin.from("family_members").select("family_id, user_id, role, status").in("status", ["active", "invited"]),
      supabaseAdmin.from("child_profiles").select("parent_user_id"),
      supabaseAdmin.from("whitelist_channels").select("parent_user_id"),
      supabaseAdmin.from("sync_settings").select("parent_user_id, last_active_at"),
      supabaseAdmin.from("youtube_api_usage").select("parent_user_id, units").gte("day", since),
    ]);
    const owners = (members ?? []).filter((m) => m.role === "owner" && m.status === "active");
    const ownerIds = owners.map((o) => o.user_id as string);
    const { data: profs } = ownerIds.length
      ? await supabaseAdmin.from("profiles").select("id, email").in("id", ownerIds) : { data: [] as any[] };
    const email = new Map((profs ?? []).map((p: any) => [p.id, p.email]));
    const count = (rows: any[] | null, key: string, id: string) => (rows ?? []).filter((r) => r[key] === id).length;
    return owners.map((o) => {
      const fid = o.family_id as string;
      return {
        familyId: fid,
        ownerEmail: (email.get(o.user_id) ?? "") as string,
        adults: (members ?? []).filter((m) => m.family_id === fid && m.role === "adult").length,
        profiles: count(kids, "parent_user_id", fid),
        channels: count(chans, "parent_user_id", fid),
        plan: "—",
        lastActive: ((sync ?? []).find((s) => s.parent_user_id === fid)?.last_active_at ?? null) as string | null,
        quota30: (usage ?? []).filter((u) => u.parent_user_id === fid).reduce((a, u) => a + (u.units ?? 0), 0),
      };
    }).sort((a, b) => (b.lastActive ?? "").localeCompare(a.lastActive ?? ""));
  });

/** Opening a family's detail is always logged. Returns channels (names only) for console actions. */
export const getPlatformFamily = createServerFn({ method: "POST" })
  .middleware([requirePlatform("support")])
  .inputValidator((d: unknown) => z.object({ familyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "view_family", familyId: data.familyId });
    const [{ data: members }, { data: chans }, { data: sync }, { data: grants }] = await Promise.all([
      supabaseAdmin.from("family_members").select("user_id, role, status, invited_email").eq("family_id", data.familyId).in("status", ["active", "invited"]),
      supabaseAdmin.from("whitelist_channels").select("id, channel_name, active, last_synced_at").eq("parent_user_id", data.familyId).order("channel_name"),
      supabaseAdmin.from("sync_settings").select("frequency, last_run_at, auto_paused").eq("parent_user_id", data.familyId).maybeSingle(),
      supabaseAdmin.from("support_grants").select("id, starts_at, expires_at, revoked_at, reason").eq("family_id", data.familyId).order("created_at", { ascending: false }).limit(5),
    ]);
    const ids = (members ?? []).map((m) => m.user_id).filter(Boolean) as string[];
    const { data: profs } = ids.length ? await supabaseAdmin.from("profiles").select("id, email").in("id", ids) : { data: [] as any[] };
    const email = new Map((profs ?? []).map((p: any) => [p.id, p.email]));
    return {
      familyId: data.familyId,
      members: (members ?? []).map((m) => ({ role: m.role, status: m.status, email: (email.get(m.user_id ?? "") ?? m.invited_email ?? "") as string })),
      channels: chans ?? [],
      sync: sync ?? { frequency: "biweekly", last_run_at: null, auto_paused: false },
      activeGrant: (grants ?? []).find((g) => isGrantActive(g as any)) ?? null,
      canOperate: levelRank(context.staffLevel) >= levelRank("operations"),
    };
  });

// ---------- support ----------
export const listActiveSupportGrants = createServerFn({ method: "GET" })
  .middleware([requirePlatform("support")])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const nowIso = new Date().toISOString();
    const [{ data: grants }, { data: sessions }] = await Promise.all([
      supabaseAdmin.from("support_grants").select("id, family_id, reason, starts_at, expires_at, revoked_at")
        .is("revoked_at", null).gt("expires_at", nowIso).order("expires_at"),
      supabaseAdmin.from("platform_access_log").select("id, actor_user_id, actor_level, action, family_id, reason, created_at")
        .in("action", ["support_session_start", "support_session_end"]).order("created_at", { ascending: false }).limit(50),
    ]);
    const fam = [...new Set([...(grants ?? []).map((g) => g.family_id), ...(sessions ?? []).map((s) => s.family_id)].filter(Boolean))] as string[];
    const actors = [...new Set((sessions ?? []).map((s) => s.actor_user_id))];
    const [{ data: profs }, { data: staff }] = await Promise.all([
      fam.length ? supabaseAdmin.from("profiles").select("id, email").in("id", fam) : Promise.resolve({ data: [] as any[] }),
      actors.length ? supabaseAdmin.from("platform_staff").select("user_id, email").in("user_id", actors) : Promise.resolve({ data: [] as any[] }),
    ]);
    const fEmail = new Map((profs ?? []).map((p: any) => [p.id, p.email]));
    const sEmail = new Map((staff ?? []).map((p: any) => [p.user_id, p.email]));
    return {
      grants: (grants ?? []).filter((g) => isGrantActive(g as any)).map((g) => ({ ...g, ownerEmail: fEmail.get(g.family_id) ?? "" })),
      sessions: (sessions ?? []).map((s) => ({ ...s, ownerEmail: fEmail.get(s.family_id ?? "") ?? "", actorEmail: sEmail.get(s.actor_user_id) ?? "" })),
    };
  });

async function assertActiveGrant(familyId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("support_grants").select("starts_at, expires_at, revoked_at")
    .eq("family_id", familyId).is("revoked_at", null).gt("expires_at", new Date().toISOString());
  if (!(data ?? []).some((g) => isGrantActive(g as any))) throw new Error("no_support_grant");
}

export const startSupportSession = createServerFn({ method: "POST" })
  .middleware([requirePlatform("support")])
  .inputValidator((d: unknown) => z.object({ familyId: z.string().uuid(), reason: z.string().trim().min(3).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertActiveGrant(data.familyId);
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "support_session_start", familyId: data.familyId, reason: data.reason });
    return { ok: true };
  });

export const endSupportSession = createServerFn({ method: "POST" })
  .middleware([requirePlatform("support")])
  .inputValidator((d: unknown) => z.object({ familyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "support_session_end", familyId: data.familyId });
    return { ok: true };
  });

/** Read-only view of a family's data, only while the owner's grant is active. */
export const getSupportView = createServerFn({ method: "POST" })
  .middleware([requirePlatform("support")])
  .inputValidator((d: unknown) => z.object({ familyId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await assertActiveGrant(data.familyId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: kids }, { data: chans }, { data: cats }] = await Promise.all([
      supabaseAdmin.from("child_profiles").select("id, profile_name, age, avatar_emoji, daily_screen_time_minutes").eq("parent_user_id", data.familyId),
      supabaseAdmin.from("whitelist_channels").select("id, channel_name, category, language, active, last_synced_at").eq("parent_user_id", data.familyId).order("channel_name"),
      supabaseAdmin.from("categories").select("slug, name_es").eq("created_by", data.familyId),
    ]);
    const kidIds = (kids ?? []).map((k) => k.id);
    const { data: hist } = kidIds.length
      ? await supabaseAdmin.from("watch_history").select("child_profile_id, youtube_video_id, watched_at").in("child_profile_id", kidIds).order("watched_at", { ascending: false }).limit(50)
      : { data: [] as any[] };
    return { kids: kids ?? [], channels: chans ?? [], categories: cats ?? [], history: hist ?? [] };
  });

// ---------- YouTube quota (project-wide) ----------
const DEFAULT_QUOTA = 10000;
function dayKey(d: Date) { return d.toISOString().slice(0, 10); }

export const getQuotaSummary = createServerFn({ method: "POST" })
  .middleware([requirePlatform("operations")])
  .inputValidator((d: unknown) => z.object({ days: z.number().int().min(1).max(90).default(30) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(); since.setUTCDate(since.getUTCDate() - (data.days - 1));
    const [{ data: rows, error }, { data: q }] = await Promise.all([
      supabaseAdmin.from("youtube_api_usage").select("day, operation, units, calls").gte("day", dayKey(since)),
      supabaseAdmin.from("platform_settings").select("value").eq("key", "youtube_daily_quota").maybeSingle(),
    ]);
    if (error) throw new Error(error.message);
    const dailyQuota = Number((q?.value as any)?.units) || DEFAULT_QUOTA;
    const byDayMap = new Map<string, number>();
    const byOpMap = new Map<string, { units: number; calls: number }>();
    for (const r of rows ?? []) {
      byDayMap.set(r.day, (byDayMap.get(r.day) ?? 0) + (r.units ?? 0));
      const cur = byOpMap.get(r.operation) ?? { units: 0, calls: 0 };
      cur.units += r.units ?? 0; cur.calls += r.calls ?? 0; byOpMap.set(r.operation, cur);
    }
    const byDay: { day: string; units: number }[] = [];
    for (let i = data.days - 1; i >= 0; i--) {
      const d = new Date(); d.setUTCDate(d.getUTCDate() - i);
      byDay.push({ day: dayKey(d), units: byDayMap.get(dayKey(d)) ?? 0 });
    }
    return {
      dailyQuota,
      todayUnits: byDayMap.get(dayKey(new Date())) ?? 0,
      totalUnits: [...byDayMap.values()].reduce((a, b) => a + b, 0),
      byDay,
      byOperation: [...byOpMap.entries()].map(([operation, v]) => ({ operation, ...v })).sort((a, b) => b.units - a.units),
    };
  });

export const listPlatformSyncRuns = createServerFn({ method: "GET" })
  .middleware([requirePlatform("operations")])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("youtube_sync_runs")
      .select("id, source, started_at, finished_at, channels_processed, videos_imported, units_used, errors")
      .order("started_at", { ascending: false }).limit(30);
    return data ?? [];
  });

export const setPlatformQuota = createServerFn({ method: "POST" })
  .middleware([requirePlatform("operations")])
  .inputValidator((d: unknown) => z.object({ dailyQuota: z.number().int().min(100).max(100_000_000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("platform_settings")
      .upsert({ key: "youtube_daily_quota", value: { units: data.dailyQuota }, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "set_quota", details: { dailyQuota: data.dailyQuota } });
    return { ok: true };
  });

// ---------- staff (owner) ----------
export const listStaff = createServerFn({ method: "GET" })
  .middleware([requirePlatform("owner")])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data }, { data: cutoff }] = await Promise.all([
      supabaseAdmin.from("platform_staff").select("user_id, email, level, status, legacy_dual_identity, created_at, notes").order("created_at"),
      supabaseAdmin.from("platform_settings").select("value, updated_at").eq("key", "legacy_link_cutoff").maybeSingle(),
    ]);
    return { me: context.userId, staff: data ?? [], legacyCutoffAt: (cutoff?.updated_at ?? null) as string | null };
  });

export const inviteStaff = createServerFn({ method: "POST" })
  .middleware([requirePlatform("owner")])
  .inputValidator((d: unknown) => z.object({
    email: z.string().trim().toLowerCase().email().max(254),
    level: z.enum(["support", "operations", "owner"]),
    redirectTo: z.string().url(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin.from("profiles").select("id").ilike("email", data.email).maybeSingle();
    if (prof) throw new Error("family_account"); // dedicated accounts only
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email, email_confirm: true, app_metadata: { platform_staff: true },
    });
    if (error || !created.user) throw new Error(error?.message ?? "create_failed");
    const { error: sErr } = await supabaseAdmin.from("platform_staff").insert({
      user_id: created.user.id, email: data.email, level: data.level, status: "active", created_by: context.userId,
    });
    if (sErr) throw new Error(sErr.message);
    // Sends the "set your password" email; the link lands on /plataforma/invitacion.
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const { error: mErr } = await anon.auth.resetPasswordForEmail(data.email, { redirectTo: data.redirectTo });
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "invite_staff", details: { email: data.email, level: data.level } });
    return { ok: true, emailSent: !mErr };
  });

export const updateStaff = createServerFn({ method: "POST" })
  .middleware([requirePlatform("owner")])
  .inputValidator((d: unknown) => z.object({
    userId: z.string().uuid(),
    level: z.enum(["support", "operations", "owner"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    clearLegacy: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId && (data.level || data.status)) throw new Error("self_change");
    const patch: Record<string, unknown> = {};
    if (data.level) patch.level = data.level;
    if (data.status) patch.status = data.status;
    if (data.clearLegacy) patch.legacy_dual_identity = false;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Database triggers enforce: at least one active owner, and the platform/family boundary.
    const { error } = await supabaseAdmin.from("platform_staff").update(patch as never).eq("user_id", data.userId);
    if (error) throw new Error(error.message.includes("owner") ? "last_owner" : error.message.includes("family") ? "boundary" : error.message);
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "update_staff", details: { target: data.userId, ...patch } });
    return { ok: true };
  });

/** Close every old shared (magic-link) session of families with adults. Owner's Google sessions are kept. */
export const closeLegacyLinkedSessions = createServerFn({ method: "POST" })
  .middleware([requirePlatform("owner")])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const at = Math.floor(Date.now() / 1000);
    const { error } = await supabaseAdmin.from("platform_settings")
      .upsert({ key: "legacy_link_cutoff", value: { at }, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    await logPlatformAccess({ actor: context.userId, level: context.staffLevel, action: "close_legacy_sessions", details: { at } });
    return { ok: true };
  });
