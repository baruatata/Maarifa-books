-- Preserve legacy application UUIDs while accepting Neon Managed Auth subjects.
-- Neon Auth assigns new IDs; existing books/orders/profiles remain keyed by
-- the original Supabase UUID. This bridge keeps auth.uid() compatible with
-- existing RLS policies during the staged identity migration.
--
-- Supabase-issued tokens continue to work: when a subject has no migration
-- mapping, the original UUID is returned unchanged.

create or replace function auth.uid()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(
    (
      select m.legacy_user_id
      from public.auth_migration_map as m
      where m.neon_auth_user_id = auth.jwt() ->> 'sub'
      limit 1
    ),
    case
      when (auth.jwt() ->> 'sub') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$function$;

comment on function auth.uid() is
  'Returns legacy application UUID for mapped Neon Auth subjects; preserves UUID subjects from legacy Supabase Auth during staged migration.';
