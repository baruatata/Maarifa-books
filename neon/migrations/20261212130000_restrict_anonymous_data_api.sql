-- Minimize direct Data API access for unauthenticated visitors.
-- Public catalogue and reader pages use the server-only read-only catalog
-- connection; guest coupon requests continue through the dedicated SECURITY
-- DEFINER RPC below. Anonymous users do not need direct table/sequence access.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE USAGE ON SCHEMA private FROM anon;

-- Keep anonymous execution only for the guest coupon-request entry point.
REVOKE EXECUTE ON FUNCTION public.create_book_coupon_for_request(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_book_coupon_for_request(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.set_book_coupon_payment_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_book_coupon_payment_status(uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.redeem_book_access_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.redeem_book_access_code(text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_seller_whatsapp(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_seller_whatsapp(uuid) TO authenticated;

-- Trigger-only function; it is not an RPC endpoint.
REVOKE EXECUTE ON FUNCTION public.touch_support_ticket_updated_at() FROM PUBLIC;

-- Explicitly preserve the guest coupon request flow.
REVOKE EXECUTE ON FUNCTION public.submit_book_coupon_request(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_book_coupon_request(uuid, text, text, text) TO anon, authenticated;
