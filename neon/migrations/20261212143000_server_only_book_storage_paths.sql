-- Keep private book object keys out of the authenticated Data API.
-- This view is available only to the server-side read-only catalogue role.
CREATE OR REPLACE VIEW catalog.book_storage_paths AS
SELECT id, seller_id, status, file_path, preview_path, cover_path
FROM public.books;

REVOKE ALL ON catalog.book_storage_paths FROM PUBLIC, anon, authenticated;
GRANT SELECT ON catalog.book_storage_paths TO maarifa_catalog_reader;
