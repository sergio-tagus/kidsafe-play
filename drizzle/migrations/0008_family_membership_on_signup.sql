
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv uuid;
BEGIN
  INSERT INTO public.profiles (id, email, name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  IF coalesce(NEW.raw_app_meta_data->>'platform_staff', '') = 'true' THEN
    RETURN NEW;
  END IF;

  SELECT id INTO inv FROM public.family_members
   WHERE status = 'invited' AND role = 'adult' AND user_id IS NULL
     AND lower(invited_email) = lower(NEW.email)
   ORDER BY created_at LIMIT 1;
  IF inv IS NOT NULL THEN
    UPDATE public.family_members SET user_id = NEW.id, status = 'active' WHERE id = inv;
  ELSE
    INSERT INTO public.family_members (family_id, user_id, role, status)
    VALUES (NEW.id, NEW.id, 'owner', 'active');
  END IF;
  RETURN NEW;
END $$;
