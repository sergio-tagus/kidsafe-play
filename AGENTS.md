<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- TV mode lives in `src/lib/tv-mode.ts` (adds `html.tv`, D-pad spatial focus, remote Back); screen-specific key handlers must call `preventDefault()` so the global navigator skips them.
- TV sign-in uses short codes approved from a signed-in phone (`tv_login_codes`, service-role only); the TV exchanges code+secret for a one-time magic-link token — keeps OAuth off the TV.
- Native Android/iOS is a remote Capacitor shell (`server.url` = published site, `webDir: capacitor-shell`); `scripts/build-capacitor.mjs` only writes the loading shell + `cap sync` — server functions can't be packaged statically.
- Native sign-in: `src/lib/native-auth.ts` handles `com.safetube.kids://auth/callback`; the phone/QR code login is also shown on native because Google blocks OAuth in WebViews.
- Icons/splashes: `scripts/generate-icons.py` (source: `src/assets/brand/logo-mark-source.png`, white bg removed via edge flood-fill) then `scripts/sync-native-assets.mjs` copies every drawable*/mipmap* folder into `android/`. Re-run both after `cap add android` overwrites defaults.
- `scripts/take-store-screenshots.mjs` needs the signed-in session env vars, `safetube.parent_pin_ok=1` in sessionStorage (client gate in `parent/route.tsx`) plus an active server unlock window in `parent_pins.unlocked_until`; `MASK_TEXTS` blurs child names/emails in captures.
- Capacitor `server.url` must be the primary domain (kidsafe-play.mediaatlastv.com) with both domains in `allowNavigation` — a cross-host redirect opens externally and leaves Google TV blank.
- TV simulator lives at `/tv-simulator`: iframes `/?tv=sim` (TV forced per-frame only, never persisted) and drives it by dispatching key events into the iframe — keeps the real app untouched.
- Families: data stays keyed by the owner's user id (`parent_user_id` = family id). Parent/kid server fns use `requireFamily` (src/lib/family-auth.ts), which sets `context.userId` = family id and `context.actorUserId` = real user; RLS uses `is_family_member()`. Owner-only actions use `requireFamilyOwner` — keeps adults on their own sessions without moving data.
- Platform staff live in `platform_staff` and use the `/plataforma` console only (email+password+TOTP, enforced by `requirePlatform(level)`); a parent session never passes and staff accounts can't be family members (DB triggers). Console actions on a family log to append-only `platform_access_log`.
- YouTube-quota actions (refresh/bulk/manual add/sync frequency) are console-only (operations) and take `familyId` + `reason`; family data views need an active `support_grants` row (≤72 h, owner-granted).
- Legacy impersonation and linked-account magic-link swap were retired; `resolveLinkedLogin` stays as a no-op for old clients.
