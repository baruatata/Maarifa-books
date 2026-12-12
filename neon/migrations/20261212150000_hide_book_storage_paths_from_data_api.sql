-- Prevent authenticated Data API clients from reading private book object keys.
-- All non-path book columns remain selectable under existing RLS policies.
REVOKE SELECT ON TABLE public.books FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  safe_columns text;
BEGIN
  SELECT string_agg(format('%I', column_name), ', ' ORDER BY ordinal_position)
    INTO safe_columns
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'books'
    AND column_name NOT IN ('file_path', 'preview_path', 'cover_path');

  IF safe_columns IS NULL THEN
    RAISE EXCEPTION 'No safe public.books columns found';
  END IF;

  EXECUTE format(
    'GRANT SELECT (%s) ON TABLE public.books TO authenticated',
    safe_columns
  );
END
$$;
