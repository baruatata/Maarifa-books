-- Secure Better Auth helpers for the isolated Neon candidate branch.
-- Resolve migrated Better Auth identities to their existing legacy profile IDs.
CREATE OR REPLACE FUNCTION auth_bridge.get_profile_id_for_better_auth(p_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth_bridge
AS $function$
  SELECT COALESCE(
    (SELECT m.legacy_user_id
       FROM public.auth_migration_map AS m
      WHERE m.neon_auth_user_id = p_user_id::text
      LIMIT 1),
    p_user_id
  );
$function$;
REVOKE ALL ON FUNCTION auth_bridge.get_profile_id_for_better_auth(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_bridge.get_profile_id_for_better_auth(uuid) TO mb_auth_app;

CREATE OR REPLACE FUNCTION auth_bridge.get_profile_role(p_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth_bridge
AS $function$
  SELECT p.role::text
    FROM public.profiles AS p
   WHERE p.id = auth_bridge.get_profile_id_for_better_auth(p_user_id)
   LIMIT 1;
$function$;
REVOKE ALL ON FUNCTION auth_bridge.get_profile_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_bridge.get_profile_role(uuid) TO mb_auth_app;

CREATE OR REPLACE FUNCTION auth_bridge.sync_profile_full_name(
  p_user_id uuid,
  p_full_name text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth_bridge
AS $function$
DECLARE
  v_profile_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_full_name IS NULL
     OR length(btrim(p_full_name)) < 2
     OR length(btrim(p_full_name)) > 160 THEN
    RAISE EXCEPTION 'Jina la mtumiaji si sahihi';
  END IF;

  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  UPDATE public.profiles
     SET full_name = btrim(p_full_name)
   WHERE id = v_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wasifu wa mtumiaji haujapatikana';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION auth_bridge.sync_profile_full_name(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_bridge.sync_profile_full_name(uuid,text) TO mb_auth_app;

CREATE OR REPLACE FUNCTION auth_bridge.mark_profile_phone_verified(
  p_user_id uuid,
  p_phone text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth_bridge
AS $function$
DECLARE
  v_profile_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_phone IS NULL
     OR length(btrim(p_phone)) < 8 OR length(btrim(p_phone)) > 32 THEN
    RAISE EXCEPTION 'Verified phone details are invalid';
  END IF;

  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  UPDATE public.profiles
     SET phone = btrim(p_phone), phone_verified_at = now()
   WHERE id = v_profile_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for verified phone';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION auth_bridge.mark_profile_phone_verified(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_bridge.mark_profile_phone_verified(uuid,text) TO mb_auth_app;

-- The Neon Data API does not grant anonymous table access automatically.
-- Keep public access constrained by the existing anon RLS policies.
GRANT SELECT ON public.books, public.book_audio_chapters TO anon;
GRANT INSERT ON public.book_coupon_requests TO anon;

-- Public RLS policies call this SECURITY DEFINER helper; anon must be able
-- to execute it so the policy can safely evaluate to false for guests.
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon;
