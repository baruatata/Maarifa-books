-- Restrict SECURITY DEFINER RPC execution to the intended application roles.
-- Keep guest coupon requests working; payment/profile sync require an authenticated user.
REVOKE EXECUTE ON FUNCTION public.submit_book_coupon_request(uuid, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.submit_book_payment(uuid, text, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.sync_auth_profile(uuid, text, text, text, text, boolean) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.protect_profile_privileges() FROM PUBLIC;

-- Private helpers are callable by authenticated policies/RPCs only.
REVOKE EXECUTE ON FUNCTION private.get_seller_whatsapp(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_order_buyer(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_order_seller(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.redeem_book_access_code(text) FROM PUBLIC, anon;
