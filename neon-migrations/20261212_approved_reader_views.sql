-- Public reader metadata is exposed only for approved books.
CREATE OR REPLACE VIEW catalog.approved_book_reader
WITH (security_barrier = true) AS
SELECT
  b.id,
  b.title,
  b.author_name,
  b.description,
  b.language,
  b.category,
  b.format,
  b.price_tzs,
  b.cover_path,
  b.seller_id,
  b.preview_path,
  b.file_path,
  (
    SELECT sa.phone_number
    FROM public.seller_applications sa
    WHERE sa.user_id = b.seller_id
      AND sa.status = 'approved'::public.seller_review_status
    LIMIT 1
  ) AS seller_phone
FROM public.books b
WHERE b.status = 'approved'::public.book_review_status;

CREATE OR REPLACE VIEW catalog.approved_audio_chapters
WITH (security_barrier = true) AS
SELECT
  c.id,
  c.book_id,
  c.title,
  c.audio_path,
  c.chapter_index,
  c.is_preview
FROM public.book_audio_chapters c
JOIN public.books b ON b.id = c.book_id
WHERE b.status = 'approved'::public.book_review_status
  AND b.format = 'audiobook';

GRANT USAGE ON SCHEMA catalog TO maarifa_catalog_reader;
GRANT SELECT ON catalog.approved_book_reader TO maarifa_catalog_reader;
GRANT SELECT ON catalog.approved_audio_chapters TO maarifa_catalog_reader;
