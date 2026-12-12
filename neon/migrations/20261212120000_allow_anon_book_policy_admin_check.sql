-- Public book visibility policy calls private.is_admin().
-- Permit anonymous requests to evaluate that harmless predicate; it returns
-- false when auth.uid() is NULL. Keep every other private helper inaccessible.
GRANT USAGE ON SCHEMA private TO anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO anon;
