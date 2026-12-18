CREATE OR REPLACE FUNCTION public.admin_create_seller(
  p_user_id uuid,
  p_store_name text,
  p_phone text,
  p_full_name text,
  p_admin_id uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_phone text;
  v_store text := nullif(btrim(p_store_name), '');
BEGIN
  IF v_actor IS NULL OR p_admin_id IS NULL OR v_actor <> p_admin_id THEN
    RAISE EXCEPTION 'Admin session is not valid';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_actor AND role = 'admin') THEN
    RAISE EXCEPTION 'Only an administrator can create a seller';
  END IF;
  IF p_user_id IS NULL OR v_store IS NULL OR length(v_store) > 120 THEN
    RAISE EXCEPTION 'Seller details are invalid';
  END IF;

  v_phone := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  IF length(v_phone) = 10 AND left(v_phone, 1) = '0' THEN
    v_phone := '255' || right(v_phone, 9);
  ELSIF length(v_phone) = 9 AND left(v_phone, 1) IN ('6','7') THEN
    v_phone := '255' || v_phone;
  END IF;
  IF v_phone !~ '^255[67][0-9]{8}$' THEN
    RAISE EXCEPTION 'Seller phone number is invalid';
  END IF;
  v_phone := '+' || v_phone;

  UPDATE public.profiles
     SET role = 'seller',
         seller_status = 'approved',
         phone = v_phone,
         full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
         updated_at = now()
   WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seller profile was not found';
  END IF;

  INSERT INTO public.seller_applications
    (user_id, store_name, phone_number, status, reviewed_by, reviewed_at,
     review_note, terms_accepted_at, terms_version)
  VALUES
    (p_user_id, v_store, v_phone, 'approved', v_actor, now(),
     'Akaunti imeundwa na Admin.', now(), 'admin-created-v1')
  ON CONFLICT (user_id) DO UPDATE
    SET store_name = EXCLUDED.store_name,
        phone_number = EXCLUDED.phone_number,
        status = 'approved',
        reviewed_by = v_actor,
        reviewed_at = now(),
        review_note = EXCLUDED.review_note;

END;
$function$;
REVOKE ALL ON FUNCTION public.admin_create_seller(uuid,text,text,text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_create_seller(uuid,text,text,text,uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_create_seller(uuid,text,text,text,uuid) TO authenticated;
