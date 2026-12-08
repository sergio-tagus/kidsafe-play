
CREATE TABLE public.family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL,
  user_id uuid,
  role text NOT NULL CHECK (role IN ('owner','adult')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','removed')),
  invited_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR invited_email IS NOT NULL)
);
CREATE UNIQUE INDEX family_one_active_owner ON public.family_members(family_id) WHERE role='owner' AND status='active';
CREATE UNIQUE INDEX family_user_one_active ON public.family_members(user_id) WHERE status='active' AND user_id IS NOT NULL;
CREATE INDEX family_members_family_idx ON public.family_members(family_id);
GRANT SELECT ON public.family_members TO authenticated;
GRANT ALL ON public.family_members TO service_role;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.platform_staff (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  level text NOT NULL CHECK (level IN ('support','operations','owner')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','invited')),
  legacy_dual_identity boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  notes text
);
GRANT SELECT ON public.platform_staff TO authenticated;
GRANT ALL ON public.platform_staff TO service_role;
ALTER TABLE public.platform_staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff read own row" ON public.platform_staff FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.platform_access_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL,
  actor_level text,
  action text NOT NULL,
  family_id uuid,
  reason text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX platform_access_log_family_idx ON public.platform_access_log(family_id, created_at DESC);
GRANT SELECT, INSERT ON public.platform_access_log TO service_role;
ALTER TABLE public.platform_access_log ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.platform_access_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'platform_access_log is append-only'; END $$;
CREATE TRIGGER platform_access_log_no_change BEFORE UPDATE OR DELETE ON public.platform_access_log
  FOR EACH ROW EXECUTE FUNCTION public.platform_access_log_append_only();

CREATE TABLE public.support_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL,
  granted_by uuid NOT NULL,
  reason text,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_grants_family_idx ON public.support_grants(family_id, expires_at DESC);
GRANT SELECT ON public.support_grants TO authenticated;
GRANT ALL ON public.support_grants TO service_role;
ALTER TABLE public.support_grants ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.support_grants_validate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.expires_at <= NEW.starts_at THEN RAISE EXCEPTION 'expires_at must be after starts_at'; END IF;
  IF NEW.expires_at > NEW.starts_at + interval '72 hours' THEN RAISE EXCEPTION 'support grant longer than 72h'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER support_grants_validate BEFORE INSERT OR UPDATE ON public.support_grants
  FOR EACH ROW EXECUTE FUNCTION public.support_grants_validate();

CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Helpers
CREATE OR REPLACE FUNCTION public.is_family_member_of(_user uuid, _family uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user IS NOT NULL AND _family IS NOT NULL AND (
    _user = _family OR EXISTS (
      SELECT 1 FROM public.family_members fm
      WHERE fm.family_id = _family AND fm.user_id = _user AND fm.status = 'active'))
$$;
CREATE OR REPLACE FUNCTION public.is_family_member(_family uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_family_member_of(auth.uid(), _family)
$$;
CREATE OR REPLACE FUNCTION public.effective_family_id(_user uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT family_id FROM public.family_members WHERE user_id = _user AND status = 'active' LIMIT 1),
    _user)
$$;
CREATE OR REPLACE FUNCTION public.platform_level_rank(_level text)
RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _level WHEN 'support' THEN 1 WHEN 'operations' THEN 2 WHEN 'owner' THEN 3 ELSE 0 END
$$;
CREATE OR REPLACE FUNCTION public.has_platform_level(_user_id uuid, _min_level text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_staff
    WHERE user_id = _user_id AND status = 'active'
      AND public.platform_level_rank(level) >= public.platform_level_rank(_min_level))
$$;
REVOKE EXECUTE ON FUNCTION public.has_platform_level(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_platform_level(uuid, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_family_member_of(uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_family_member_of(uuid, uuid) TO service_role;
REVOKE EXECUTE ON FUNCTION public.is_family_member(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_family_member(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.effective_family_id(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.effective_family_id(uuid) TO authenticated, service_role;

CREATE POLICY "members read own family" ON public.family_members FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));
CREATE POLICY "owner reads support grants" ON public.support_grants FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

-- Fingerprint BEFORE (current rule: parent_user_id = user)
CREATE TEMP TABLE _fp_before ON COMMIT DROP AS
SELECT p.id AS user_id,
  (SELECT count(*) FROM child_profiles c WHERE c.parent_user_id = p.id) AS kids,
  (SELECT count(*) FROM whitelist_channels w WHERE w.parent_user_id = p.id) AS chans,
  (SELECT count(*) FROM watch_history h JOIN child_profiles c ON c.id = h.child_profile_id WHERE c.parent_user_id = p.id) AS hist,
  (SELECT md5(coalesce(string_agg(c.id::text, ',' ORDER BY c.id), '')) FROM child_profiles c WHERE c.parent_user_id = p.id) AS kids_hash
FROM public.profiles p;

-- Backfill family members
INSERT INTO public.family_members (family_id, user_id, role, status, invited_email)
SELECT la.primary_user_id, la.linked_user_id, 'adult', 'active', la.email
FROM public.linked_accounts la WHERE la.linked_user_id IS NOT NULL;
INSERT INTO public.family_members (family_id, user_id, role, status, invited_email)
SELECT la.primary_user_id, NULL, 'adult', 'invited', la.email
FROM public.linked_accounts la WHERE la.linked_user_id IS NULL;
INSERT INTO public.family_members (family_id, user_id, role, status)
SELECT p.id, p.id, 'owner', 'active' FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.family_members fm WHERE fm.user_id = p.id AND fm.status = 'active');

-- Platform staff from user_roles
INSERT INTO public.platform_staff (user_id, email, level, status, legacy_dual_identity, notes)
SELECT ur.user_id, coalesce(p.email, ''), 'owner', 'active', true, 'Migrated from user_roles superadmin'
FROM public.user_roles ur LEFT JOIN public.profiles p ON p.id = ur.user_id
WHERE ur.role = 'superadmin'
ON CONFLICT (user_id) DO NOTHING;

-- has_role(superadmin) now means "active platform staff"
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN _role = 'superadmin'
    THEN EXISTS (SELECT 1 FROM public.platform_staff WHERE user_id = _user_id AND status = 'active')
    ELSE EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) END
$$;

-- Boundary triggers
CREATE OR REPLACE FUNCTION public.family_members_boundary() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.user_id IS NOT NULL AND NEW.status = 'active' AND EXISTS (
    SELECT 1 FROM public.platform_staff s WHERE s.user_id = NEW.user_id AND s.status <> 'suspended' AND NOT s.legacy_dual_identity) THEN
    RAISE EXCEPTION 'platform accounts cannot be family members';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER family_members_boundary BEFORE INSERT OR UPDATE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.family_members_boundary();

CREATE OR REPLACE FUNCTION public.platform_staff_boundary() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status <> 'suspended' AND NOT NEW.legacy_dual_identity AND EXISTS (
    SELECT 1 FROM public.family_members fm WHERE fm.user_id = NEW.user_id AND fm.status = 'active') THEN
    RAISE EXCEPTION 'family accounts cannot be platform staff';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_staff_boundary BEFORE INSERT OR UPDATE ON public.platform_staff
  FOR EACH ROW EXECUTE FUNCTION public.platform_staff_boundary();

-- Last-owner guards
CREATE OR REPLACE FUNCTION public.platform_staff_last_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.level = 'owner' AND OLD.status = 'active'
     AND (TG_OP = 'DELETE' OR NEW.level <> 'owner' OR NEW.status <> 'active')
     AND NOT EXISTS (SELECT 1 FROM public.platform_staff s WHERE s.user_id <> OLD.user_id AND s.level = 'owner' AND s.status = 'active') THEN
    RAISE EXCEPTION 'platform must keep at least one active owner';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_staff_last_owner BEFORE UPDATE OR DELETE ON public.platform_staff
  FOR EACH ROW EXECUTE FUNCTION public.platform_staff_last_owner();

CREATE OR REPLACE FUNCTION public.family_members_last_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.role = 'owner' AND OLD.status = 'active'
     AND (TG_OP = 'DELETE' OR NEW.role <> 'owner' OR NEW.status <> 'active')
     AND coalesce(current_setting('app.transferring_owner', true), '') <> 'on' THEN
    RAISE EXCEPTION 'family must keep one active owner';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER family_members_last_owner BEFORE UPDATE OR DELETE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.family_members_last_owner();

-- Atomic ownership transfer (called by server with service role)
CREATE OR REPLACE FUNCTION public.transfer_family_ownership(_family uuid, _from uuid, _to uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM family_members WHERE family_id=_family AND user_id=_from AND role='owner' AND status='active') THEN
    RAISE EXCEPTION 'not the owner'; END IF;
  IF NOT EXISTS (SELECT 1 FROM family_members WHERE family_id=_family AND user_id=_to AND role='adult' AND status='active') THEN
    RAISE EXCEPTION 'target is not an active adult'; END IF;
  PERFORM set_config('app.transferring_owner', 'on', true);
  UPDATE family_members SET role='adult' WHERE family_id=_family AND user_id=_from AND role='owner';
  UPDATE family_members SET role='owner' WHERE family_id=_family AND user_id=_to;
  PERFORM set_config('app.transferring_owner', 'off', true);
END $$;
REVOKE EXECUTE ON FUNCTION public.transfer_family_ownership(uuid, uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_family_ownership(uuid, uuid, uuid) TO service_role;

-- Family-scoped RLS (adds adult access, keeps owner access)
DROP POLICY IF EXISTS "own quota settings" ON public.api_quota_settings;
CREATE POLICY "family quota settings" ON public.api_quota_settings FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "Users insert own categories" ON public.categories;
DROP POLICY IF EXISTS "Users delete own non-default categories" ON public.categories;
DROP POLICY IF EXISTS "Read default or own categories" ON public.categories;
DROP POLICY IF EXISTS "Users update own non-default categories" ON public.categories;
CREATE POLICY "Read default or family categories" ON public.categories FOR SELECT TO authenticated
  USING (is_default = true OR public.is_family_member(created_by));
CREATE POLICY "Family insert categories" ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.is_family_member(created_by) AND is_default = false);
CREATE POLICY "Family update non-default categories" ON public.categories FOR UPDATE TO authenticated
  USING (public.is_family_member(created_by) AND is_default = false)
  WITH CHECK (public.is_family_member(created_by) AND is_default = false);
CREATE POLICY "Family delete non-default categories" ON public.categories FOR DELETE TO authenticated
  USING (public.is_family_member(created_by) AND is_default = false);

DROP POLICY IF EXISTS "own rec delete" ON public.channel_recommendations_cache;
DROP POLICY IF EXISTS "own rec update" ON public.channel_recommendations_cache;
DROP POLICY IF EXISTS "own rec select" ON public.channel_recommendations_cache;
DROP POLICY IF EXISTS "own rec insert" ON public.channel_recommendations_cache;
CREATE POLICY "family rec all" ON public.channel_recommendations_cache FOR ALL TO authenticated
  USING (public.is_family_member(user_id)) WITH CHECK (public.is_family_member(user_id));

DROP POLICY IF EXISTS "Parents manage own kids" ON public.child_profiles;
CREATE POLICY "Family manages kids" ON public.child_profiles FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "Parents manage kid favorites" ON public.favorites;
CREATE POLICY "Family manages kid favorites" ON public.favorites FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.child_profiles cp WHERE cp.id = favorites.child_profile_id AND public.is_family_member(cp.parent_user_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.child_profiles cp WHERE cp.id = favorites.child_profile_id AND public.is_family_member(cp.parent_user_id)));

DROP POLICY IF EXISTS "Parents manage kid history" ON public.watch_history;
CREATE POLICY "Family manages kid history" ON public.watch_history FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.child_profiles cp WHERE cp.id = watch_history.child_profile_id AND public.is_family_member(cp.parent_user_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.child_profiles cp WHERE cp.id = watch_history.child_profile_id AND public.is_family_member(cp.parent_user_id)));

DROP POLICY IF EXISTS "Parents read kid screen time" ON public.screen_time_daily;
CREATE POLICY "Family reads kid screen time" ON public.screen_time_daily FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.child_profiles cp WHERE cp.id = screen_time_daily.child_profile_id AND public.is_family_member(cp.parent_user_id)));

DROP POLICY IF EXISTS "own pin select" ON public.parent_pins;
CREATE POLICY "family pin select" ON public.parent_pins FOR SELECT TO authenticated
  USING (public.is_family_member(user_id));

DROP POLICY IF EXISTS "Parents read own alerts" ON public.screen_time_alerts;
CREATE POLICY "Family reads alerts" ON public.screen_time_alerts FOR SELECT TO authenticated
  USING (public.is_family_member(parent_id));

DROP POLICY IF EXISTS "Parents manage their own sync settings" ON public.sync_settings;
CREATE POLICY "Family sync settings" ON public.sync_settings FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "Parents manage own videos" ON public.videos_cache;
CREATE POLICY "Family manages videos" ON public.videos_cache FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "Parents manage own whitelist" ON public.whitelist_channels;
CREATE POLICY "Family manages whitelist" ON public.whitelist_channels FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "own api usage" ON public.youtube_api_usage;
CREATE POLICY "family api usage" ON public.youtube_api_usage FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

DROP POLICY IF EXISTS "own sync runs" ON public.youtube_sync_runs;
CREATE POLICY "family sync runs" ON public.youtube_sync_runs FOR ALL TO authenticated
  USING (public.is_family_member(parent_user_id)) WITH CHECK (public.is_family_member(parent_user_id));

COMMENT ON TABLE public.linked_accounts IS 'DEPRECATED: replaced by family_members';

-- Fingerprint AFTER: each user sees (via family) exactly the data of their effective family,
-- and owners see exactly what they saw before.
DO $$
DECLARE bad int;
BEGIN
  SELECT count(*) INTO bad FROM _fp_before b
  JOIN public.family_members fm ON fm.user_id = b.user_id AND fm.status='active' AND fm.role='owner'
  WHERE (b.kids, b.chans, b.hist, b.kids_hash) IS DISTINCT FROM (
    (SELECT count(*) FROM child_profiles c WHERE public.is_family_member_of(b.user_id, c.parent_user_id)),
    (SELECT count(*) FROM whitelist_channels w WHERE public.is_family_member_of(b.user_id, w.parent_user_id)),
    (SELECT count(*) FROM watch_history h JOIN child_profiles c ON c.id=h.child_profile_id WHERE public.is_family_member_of(b.user_id, c.parent_user_id)),
    (SELECT md5(coalesce(string_agg(c.id::text, ',' ORDER BY c.id), '')) FROM child_profiles c WHERE public.is_family_member_of(b.user_id, c.parent_user_id)));
  IF bad > 0 THEN RAISE EXCEPTION 'fingerprint mismatch for % owners', bad; END IF;

  SELECT count(*) INTO bad FROM public.family_members fm
  JOIN _fp_before o ON o.user_id = fm.family_id
  WHERE fm.role='adult' AND fm.status='active'
    AND (o.kids, o.chans, o.hist, o.kids_hash) IS DISTINCT FROM (
    (SELECT count(*) FROM child_profiles c WHERE public.is_family_member_of(fm.user_id, c.parent_user_id)),
    (SELECT count(*) FROM whitelist_channels w WHERE public.is_family_member_of(fm.user_id, w.parent_user_id)),
    (SELECT count(*) FROM watch_history h JOIN child_profiles c ON c.id=h.child_profile_id WHERE public.is_family_member_of(fm.user_id, c.parent_user_id)),
    (SELECT md5(coalesce(string_agg(c.id::text, ',' ORDER BY c.id), '')) FROM child_profiles c WHERE public.is_family_member_of(fm.user_id, c.parent_user_id)));
  IF bad > 0 THEN RAISE EXCEPTION 'fingerprint mismatch for % adults', bad; END IF;

  IF EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.role='superadmin' AND NOT (
      public.has_platform_level(ur.user_id, 'owner')
      AND EXISTS (SELECT 1 FROM public.family_members fm WHERE fm.user_id=ur.user_id AND fm.role='owner' AND fm.status='active'))) THEN
    RAISE EXCEPTION 'superadmin is not platform owner + family owner';
  END IF;
END $$;
