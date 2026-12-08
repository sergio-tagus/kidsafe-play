
CREATE OR REPLACE FUNCTION public.claim_family_invite(_user uuid, _email text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv record;
BEGIN
  SELECT * INTO inv FROM family_members
   WHERE status='invited' AND role='adult' AND user_id IS NULL AND lower(invited_email)=lower(_email)
   ORDER BY created_at LIMIT 1;
  IF inv IS NULL THEN RETURN NULL; END IF;
  IF inv.family_id = _user THEN RETURN NULL; END IF;
  IF EXISTS (SELECT 1 FROM child_profiles WHERE parent_user_id=_user)
     OR EXISTS (SELECT 1 FROM whitelist_channels WHERE parent_user_id=_user)
     OR EXISTS (SELECT 1 FROM family_members WHERE family_id=_user AND user_id <> _user AND status IN ('active','invited')) THEN
    RETURN NULL;
  END IF;
  PERFORM set_config('app.transferring_owner', 'on', true);
  UPDATE family_members SET status='removed' WHERE user_id=_user AND status='active';
  PERFORM set_config('app.transferring_owner', 'off', true);
  UPDATE family_members SET user_id=_user, status='active' WHERE id=inv.id;
  RETURN inv.family_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_family_invite(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_family_invite(uuid, text) TO service_role;
