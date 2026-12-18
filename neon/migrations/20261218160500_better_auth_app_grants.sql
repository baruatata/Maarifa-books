-- Least-privilege grants for the dedicated Better Auth runtime role.
-- The role is provisioned separately by Neon on Development only.

grant usage on schema better_auth to mb_auth_app;
grant select, insert, update, delete on all tables in schema better_auth to mb_auth_app;
grant usage, select, update on all sequences in schema better_auth to mb_auth_app;
alter default privileges in schema better_auth
  grant select, insert, update, delete on tables to mb_auth_app;

grant usage on schema auth_bridge to mb_auth_app;
grant execute on function auth_bridge.get_profile_id_for_better_auth(uuid) to mb_auth_app;
grant execute on function auth_bridge.get_profile_role(uuid) to mb_auth_app;
grant execute on function auth_bridge.sync_profile_full_name(uuid,text) to mb_auth_app;
grant execute on function auth_bridge.mark_profile_phone_verified(uuid,text) to mb_auth_app;
grant execute on function auth_bridge.create_profile_for_better_auth(uuid,text,text,text,text,boolean) to mb_auth_app;
grant execute on function auth_bridge.link_anonymous_user(uuid,uuid) to mb_auth_app;
grant execute on function auth_bridge.get_admin_notification_phones() to mb_auth_app;
