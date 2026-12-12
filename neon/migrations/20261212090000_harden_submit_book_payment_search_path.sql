-- Harden the SECURITY DEFINER payment RPC on Neon Development.
-- All application objects are schema-qualified; built-ins resolve from pg_catalog.
ALTER FUNCTION public.submit_book_payment(uuid, text, text, text)
  SET search_path TO '';
