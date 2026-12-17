-- Secure, server-only profile helpers for Better Auth customer sign-in.
-- Applied only to the isolated Neon candidate branch.
CREATE OR REPLACE FUNCTION auth_bridge.get_profile_role(p_user_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth_bridge
AS $function$
  SELECT role::text
    FROM public.profiles
   WHERE id = p_user_id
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
BEGIN
  IF p_user_id IS NULL OR p_full_name IS NULL
     OR length(btrim(p_full_name)) < 2
     OR length(btrim(p_full_name)) > 160 THEN
    RAISE EXCEPTION 'Jina la mtumiaji si sahihi';
  END IF;

  UPDATE public.profiles
     SET full_name = btrim(p_full_name)
   WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wasifu wa mtumiaji haujapatikana';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION auth_bridge.sync_profile_full_name(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_bridge.sync_profile_full_name(uuid,text) TO mb_auth_app;
