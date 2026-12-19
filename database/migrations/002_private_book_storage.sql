-- Apply to the NEW MaarifaBooks PostgreSQL database after the initial schema.
-- Object keys point to private R2 objects; do not store public object URLs.
alter table books add column if not exists full_file_key text;
alter table books add column if not exists sample_file_key text;
alter table books add column if not exists cover_image_key text;
