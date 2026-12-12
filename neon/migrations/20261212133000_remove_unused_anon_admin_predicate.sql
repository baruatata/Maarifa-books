-- Anonymous users have no direct public-table access; remove the now-unneeded
-- explicit execute grant left on the private admin predicate.
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM anon;
