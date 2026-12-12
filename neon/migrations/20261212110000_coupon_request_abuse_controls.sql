-- Add abuse controls to public coupon requests while preserving guest requests.
-- Limits are keyed by verified-format customer phone; no IP address is stored.
CREATE INDEX IF NOT EXISTS book_coupon_requests_phone_created_idx
  ON public.book_coupon_requests (customer_phone, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS book_coupon_requests_unique_payment_reference_idx
  ON public.book_coupon_requests (seller_id, book_id, lower(btrim(transaction_reference)));

CREATE OR REPLACE FUNCTION public.submit_book_coupon_request(
  p_book_id uuid,
  p_customer_phone text,
  p_transaction_reference text,
  p_customer_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_book public.books%rowtype;
  v_customer_user_id uuid;
  v_request_id uuid;
  v_recent_count integer;
  v_daily_count integer;
  v_reference text;
BEGIN
  IF p_customer_phone IS NULL OR p_customer_phone !~ '^255[67][0-9]{8}$' THEN
    RAISE EXCEPTION 'Namba ya simu si sahihi';
  END IF;

  v_reference := btrim(coalesce(p_transaction_reference, ''));
  IF length(v_reference) < 3 OR length(v_reference) > 100 THEN
    RAISE EXCEPTION 'Kumbukumbu ya muamala si sahihi';
  END IF;

  SELECT *
    INTO v_book
    FROM public.books
   WHERE id = p_book_id
     AND status = 'approved'::public.book_review_status
     AND price_tzs > 0;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kitabu hiki hakipokei maombi ya coupon';
  END IF;

  -- Serialize requests for the same phone to prevent concurrent limit bypass.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_customer_phone, 0)
  );

  IF EXISTS (
    SELECT 1
      FROM public.book_coupon_requests
     WHERE seller_id = v_book.seller_id
       AND book_id = v_book.id
       AND lower(btrim(transaction_reference)) = lower(v_reference)
  ) THEN
    RAISE EXCEPTION 'Ombi lenye kumbukumbu hii ya malipo lipo tayari';
  END IF;

  SELECT count(*)::integer
    INTO v_recent_count
    FROM public.book_coupon_requests
   WHERE customer_phone = p_customer_phone
     AND created_at >= now() - interval '30 minutes';

  IF v_recent_count >= 3 THEN
    RAISE EXCEPTION 'Umetuma maombi mengi. Subiri dakika 30 kisha ujaribu tena';
  END IF;

  SELECT count(*)::integer
    INTO v_daily_count
    FROM public.book_coupon_requests
   WHERE customer_phone = p_customer_phone
     AND created_at >= now() - interval '24 hours';

  IF v_daily_count >= 8 THEN
    RAISE EXCEPTION 'Umefikia kikomo cha maombi ya coupon kwa siku. Jaribu tena baadaye';
  END IF;

  IF coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' THEN
    v_customer_user_id := NULL;
  ELSE
    v_customer_user_id := auth.uid();
  END IF;

  INSERT INTO public.book_coupon_requests (
    book_id, seller_id, customer_user_id, customer_name,
    customer_phone, transaction_reference, status, payment_status
  )
  VALUES (
    v_book.id, v_book.seller_id, v_customer_user_id,
    nullif(left(trim(coalesce(p_customer_name, '')), 100), ''),
    p_customer_phone, v_reference, 'pending', 'unverified'
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.submit_book_coupon_request(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_book_coupon_request(uuid, text, text, text) TO anon, authenticated;
