-- Remove the remaining explicit anonymous grant on the seller contact RPC.
REVOKE EXECUTE ON FUNCTION public.get_seller_whatsapp(uuid) FROM anon;
-- Trigger function is not an API endpoint; pin its search path as well.
ALTER FUNCTION public.touch_support_ticket_updated_at() SET search_path TO '';
