-- Keep seller payout details private to the owning seller.
-- Buyers contact sellers through the published WhatsApp flow; the payment RPC
-- reads the payout row internally as SECURITY DEFINER when needed.
DROP POLICY IF EXISTS "public read seller payout details" ON public.seller_payout_methods;

REVOKE ALL PRIVILEGES ON TABLE public.seller_payout_methods FROM anon;
REVOKE DELETE ON TABLE public.seller_payout_methods FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.seller_payout_methods TO authenticated;
