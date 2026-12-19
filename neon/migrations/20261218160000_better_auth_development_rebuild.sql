-- MaarifaBooks unified Better Auth identity bridge for Development only.
-- Additive migration: preserves all existing profiles and marketplace records.
-- Apply only to Neon branch maarifabooks-development (br-mute-mud-bdzr4gnx).

create schema if not exists better_auth;

create table if not exists better_auth."user" (
  "id" text primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null default false,
  "image" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "phoneNumber" text unique,
  "phoneNumberVerified" boolean not null default false,
  "phone" text,
  "preferredLanguage" text,
  "smsWelcomeConsent" boolean not null default false,
  "isAnonymous" boolean not null default false
);

create table if not exists better_auth."session" (
  "id" text primary key default gen_random_uuid()::text,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references better_auth."user"("id") on delete cascade,
  "impersonatedBy" text
);
create index if not exists better_auth_session_user_id_idx on better_auth."session" ("userId");

create table if not exists better_auth."account" (
  "id" text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references better_auth."user"("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists better_auth_account_user_id_idx on better_auth."account" ("userId");

create table if not exists better_auth."verification" (
  "id" text primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz,
  "updatedAt" timestamptz
);
create index if not exists better_auth_verification_identifier_idx on better_auth."verification" ("identifier");

create table if not exists better_auth."jwks" (
  "id" text primary key,
  "publicKey" text not null,
  "privateKey" text not null,
  "alg" text,
  "crv" text,
  "createdAt" timestamptz not null default now(),
  "expiresAt" timestamptz
);

create table if not exists better_auth.legacy_migration (
  "legacyUserId" text primary key,
  "migrationStatus" text not null,
  "importedAt" timestamptz not null default now()
);

create table if not exists better_auth.otp_delivery (
  event_id uuid primary key,
  phone_number text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists better_auth_otp_delivery_phone_created_idx
  on better_auth.otp_delivery (phone_number, created_at desc);

alter table public.auth_migration_map
  add column if not exists better_auth_user_id text;

create unique index if not exists auth_migration_map_better_auth_user_id_key
  on public.auth_migration_map (better_auth_user_id)
  where better_auth_user_id is not null;

create or replace function auth_bridge.get_profile_id_for_better_auth(p_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select coalesce(
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.better_auth_user_id = p_user_id::text
      limit 1),
    p_user_id
  );
$function$;

create or replace function auth_bridge.get_profile_role(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select p.role::text
    from public.profiles p
   where p.id = auth_bridge.get_profile_id_for_better_auth(p_user_id)
   limit 1;
$function$;

create or replace function auth_bridge.sync_profile_full_name(
  p_user_id uuid,
  p_full_name text
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_profile_id uuid;
begin
  if p_user_id is null or p_full_name is null
     or length(btrim(p_full_name)) < 2
     or length(btrim(p_full_name)) > 160 then
    raise exception 'Jina la mtumiaji si sahihi';
  end if;
  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  update public.profiles set full_name = btrim(p_full_name) where id = v_profile_id;
  if not found then raise exception 'Wasifu wa mtumiaji haujapatikana'; end if;
end;
$function$;

create or replace function auth_bridge.mark_profile_phone_verified(
  p_user_id uuid,
  p_phone text
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_profile_id uuid;
begin
  if p_user_id is null or p_phone is null
     or p_phone !~ '^\+255[67][0-9]{8}$'
    raise exception 'Verified phone details are invalid';
  end if;
  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  update public.profiles
     set phone = btrim(p_phone), phone_verified_at = now()
   where id = v_profile_id;
  if not found then raise exception 'Profile not found for verified phone'; end if;
end;
$function$;

create or replace function auth_bridge.create_profile_for_better_auth(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_preferred_language text,
  p_sms_welcome_consent boolean
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_legacy_profile_id uuid;
begin
  if p_user_id is null then raise exception 'User ID is required'; end if;
  if p_full_name is not null and length(btrim(p_full_name)) > 160 then raise exception 'Full name is too long'; end if;
  if p_phone is not null and length(btrim(p_phone)) > 32 then raise exception 'Phone number is too long'; end if;
  if p_email is not null and length(btrim(p_email)) > 320 then raise exception 'Email address is too long'; end if;

  if p_phone is not null then
    select m.legacy_user_id into v_legacy_profile_id
      from public.auth_migration_map m
     where m.migration_status = 'phone_link_required'
       and m.better_auth_user_id is null
       and m.phone_e164 = btrim(p_phone)
     order by m.created_at
     limit 1
     for update;
  end if;

  if v_legacy_profile_id is not null then
    update public.auth_migration_map
       set better_auth_user_id = p_user_id::text,
           migration_status = 'created',
           migration_note = 'Linked after successful phone OTP verification',
           updated_at = now()
     where legacy_user_id = v_legacy_profile_id
       and better_auth_user_id is null;

    update public.profiles
       set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
           email = coalesce(nullif(btrim(p_email), ''), email),
           phone = btrim(p_phone),
           preferred_language = case when p_preferred_language = 'en' then 'en' else 'sw' end,
           phone_verified_at = coalesce(phone_verified_at, now())
     where id = v_legacy_profile_id;
  else
    insert into public.profiles
      (id, full_name, email, phone, preferred_language, role)
    values
      (p_user_id, nullif(btrim(p_full_name), ''), nullif(btrim(p_email), ''),
       nullif(btrim(p_phone), ''),
       case when p_preferred_language = 'en' then 'en' else 'sw' end,
       'buyer')
    on conflict (id) do nothing;
  end if;

  if coalesce(p_sms_welcome_consent, false) then
    insert into public.marketing_consents
      (user_id, channel, consented, consent_text_version, consented_at)
    values (coalesce(v_legacy_profile_id, p_user_id), 'sms', true, 'buyer-welcome-sms-v1', now())
    on conflict (user_id, channel) do update
      set consented = true,
          consent_text_version = excluded.consent_text_version,
          consented_at = excluded.consented_at,
          withdrawn_at = null;
  end if;
end;
$function$;

create or replace function auth_bridge.link_anonymous_user(
  p_anonymous_user_id uuid,
  p_new_user_id uuid
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
begin
  if p_anonymous_user_id is null or p_new_user_id is null or p_anonymous_user_id = p_new_user_id then
    raise exception 'Anonymous account link is invalid';
  end if;
  if not exists (select 1 from public.profiles where id = p_anonymous_user_id)
     or not exists (select 1 from public.profiles where id = p_new_user_id) then
    raise exception 'Both profiles must exist before linking';
  end if;

  update public.book_coupon_requests set customer_user_id = p_new_user_id
   where customer_user_id = p_anonymous_user_id;

  insert into public.book_entitlements (buyer_id, book_id, source_code_id, created_at)
  select p_new_user_id, book_id, source_code_id, created_at
    from public.book_entitlements where buyer_id = p_anonymous_user_id
  on conflict do nothing;
  delete from public.book_entitlements where buyer_id = p_anonymous_user_id;

  update public.orders set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.payment_submissions set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.account_notifications set user_id = p_new_user_id where user_id = p_anonymous_user_id;
  update public.support_tickets set user_id = p_new_user_id where user_id = p_anonymous_user_id;

  insert into public.marketing_consents
    (user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at)
  select p_new_user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at
    from public.marketing_consents where user_id = p_anonymous_user_id
  on conflict (user_id, channel) do nothing;
  delete from public.marketing_consents where user_id = p_anonymous_user_id;
end;
$function$;

create or replace function auth_bridge.get_admin_notification_phones()
returns table(phone text)
language sql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select p.phone from public.profiles p
   where p.role = 'admin'::public.app_role
     and p.phone is not null
     and p.phone_verified_at is not null;
$function$;


-- Decouple profile ownership from the legacy Supabase Auth table while keeping
-- every marketplace foreign key attached to the stable public profile UUID.
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_buyer_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_seller_id_fkey;
alter table public.seller_payout_methods drop constraint if exists seller_payout_methods_seller_id_fkey;
alter table public.seller_phone_otps drop constraint if exists seller_phone_otps_user_id_fkey;

alter table public.payment_submissions
  add constraint payment_submissions_buyer_id_fkey foreign key (buyer_id) references public.profiles(id),
  add constraint payment_submissions_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_payout_methods
  add constraint seller_payout_methods_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_phone_otps
  add constraint seller_phone_otps_user_id_fkey foreign key (user_id) references public.profiles(id);

-- PostgREST RLS identity resolves Better Auth UUIDs to the original profile UUID.
create or replace function auth.uid()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.better_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.neon_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    case
      when (auth.jwt() ->> 'sub') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$function$;

-- Import the five existing email identities using their original profile UUIDs.
-- Their source password fields are empty, so each user must set a new password.
-- No source account, profile, seller, book, order, or coupon record is deleted.
insert into better_auth."user"
  ("id","name","email","emailVerified","image","createdAt","updatedAt",
   "phoneNumber","phoneNumberVerified","phone","preferredLanguage","smsWelcomeConsent","isAnonymous")
select
  m.legacy_user_id::text,
  coalesce(nullif(btrim(p.full_name), ''), n.name),
  lower(n.email),
  n."emailVerified",
  n.image,
  n."createdAt",
  n."updatedAt",
  null,
  false,
  case when p.phone_verified_at is not null then p.phone else null end,
  coalesce(p.preferred_language, 'sw'),
  false,
  false
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
join public.profiles p on p.id = m.legacy_user_id
where m.migration_status = 'password_reset_required'
on conflict ("id") do nothing;

insert into better_auth."account"
  ("id","accountId","providerId","userId","password","createdAt","updatedAt")
select
  gen_random_uuid()::text,
  lower(n.email),
  'credential',
  m.legacy_user_id::text,
  null,
  now(),
  now()
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
where m.migration_status = 'password_reset_required'
  and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text)
  and not exists (
    select 1 from better_auth."account" a
     where a."userId" = m.legacy_user_id::text and a."providerId" = 'credential'
  );

update public.auth_migration_map m
   set better_auth_user_id = m.legacy_user_id::text,
       updated_at = now()
 where m.migration_status = 'password_reset_required'
   and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text);

insert into better_auth.legacy_migration ("legacyUserId","migrationStatus")
select legacy_user_id::text, 'password_reset_required'
  from public.auth_migration_map
 where migration_status = 'password_reset_required'
on conflict ("legacyUserId") do nothing;

revoke all on function auth_bridge.get_profile_id_for_better_auth(uuid) from public;
revoke all on function auth_bridge.get_profile_role(uuid) from public;
revoke all on function auth_bridge.sync_profile_full_name(uuid,text) from public;
revoke all on function auth_bridge.mark_profile_phone_verified(uuid,text) from public;
revoke all on function auth_bridge.create_profile_for_better_auth(uuid,text,text,text,text,boolean) from public;
revoke all on function auth_bridge.link_anonymous_user(uuid,uuid) from public;
revoke all on function auth_bridge.get_admin_notification_phones() from public;
 then
    raise exception 'Verified phone details are invalid';
  end if;
  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  update public.profiles
     set phone = btrim(p_phone), phone_verified_at = now()
   where id = v_profile_id;
  if not found then raise exception 'Profile not found for verified phone'; end if;
end;
$function$;

create or replace function auth_bridge.create_profile_for_better_auth(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_preferred_language text,
  p_sms_welcome_consent boolean
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_legacy_profile_id uuid;
begin
  if p_user_id is null then raise exception 'User ID is required'; end if;
  if p_full_name is not null and length(btrim(p_full_name)) > 160 then raise exception 'Full name is too long'; end if;
  if p_phone is not null and length(btrim(p_phone)) > 32 then raise exception 'Phone number is too long'; end if;
  if p_email is not null and length(btrim(p_email)) > 320 then raise exception 'Email address is too long'; end if;

  if p_phone is not null then
    select m.legacy_user_id into v_legacy_profile_id
      from public.auth_migration_map m
     where m.migration_status = 'phone_link_required'
       and m.better_auth_user_id is null
       and m.phone_e164 = btrim(p_phone)
     order by m.created_at
     limit 1
     for update;
  end if;

  if v_legacy_profile_id is not null then
    update public.auth_migration_map
       set better_auth_user_id = p_user_id::text,
           migration_status = 'created',
           migration_note = 'Linked after successful phone OTP verification',
           updated_at = now()
     where legacy_user_id = v_legacy_profile_id
       and better_auth_user_id is null;

    update public.profiles
       set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
           email = coalesce(nullif(btrim(p_email), ''), email),
           phone = btrim(p_phone),
           preferred_language = case when p_preferred_language = 'en' then 'en' else 'sw' end,
           phone_verified_at = coalesce(phone_verified_at, now())
     where id = v_legacy_profile_id;
  else
    insert into public.profiles
      (id, full_name, email, phone, preferred_language, role)
    values
      (p_user_id, nullif(btrim(p_full_name), ''), nullif(btrim(p_email), ''),
       nullif(btrim(p_phone), ''),
       case when p_preferred_language = 'en' then 'en' else 'sw' end,
       'buyer')
    on conflict (id) do nothing;
  end if;

  if coalesce(p_sms_welcome_consent, false) then
    insert into public.marketing_consents
      (user_id, channel, consented, consent_text_version, consented_at)
    values (coalesce(v_legacy_profile_id, p_user_id), 'sms', true, 'buyer-welcome-sms-v1', now())
    on conflict (user_id, channel) do update
      set consented = true,
          consent_text_version = excluded.consent_text_version,
          consented_at = excluded.consented_at,
          withdrawn_at = null;
  end if;
end;
$function$;

create or replace function auth_bridge.link_anonymous_user(
  p_anonymous_user_id uuid,
  p_new_user_id uuid
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
begin
  if p_anonymous_user_id is null or p_new_user_id is null or p_anonymous_user_id = p_new_user_id then
    raise exception 'Anonymous account link is invalid';
  end if;
  if not exists (select 1 from public.profiles where id = p_anonymous_user_id)
     or not exists (select 1 from public.profiles where id = p_new_user_id) then
    raise exception 'Both profiles must exist before linking';
  end if;

  update public.book_coupon_requests set customer_user_id = p_new_user_id
   where customer_user_id = p_anonymous_user_id;

  insert into public.book_entitlements (buyer_id, book_id, source_code_id, created_at)
  select p_new_user_id, book_id, source_code_id, created_at
    from public.book_entitlements where buyer_id = p_anonymous_user_id
  on conflict do nothing;
  delete from public.book_entitlements where buyer_id = p_anonymous_user_id;

  update public.orders set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.payment_submissions set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.account_notifications set user_id = p_new_user_id where user_id = p_anonymous_user_id;
  update public.support_tickets set user_id = p_new_user_id where user_id = p_anonymous_user_id;

  insert into public.marketing_consents
    (user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at)
  select p_new_user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at
    from public.marketing_consents where user_id = p_anonymous_user_id
  on conflict (user_id, channel) do nothing;
  delete from public.marketing_consents where user_id = p_anonymous_user_id;
end;
$function$;

create or replace function auth_bridge.get_admin_notification_phones()
returns table(phone text)
language sql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select p.phone from public.profiles p
   where p.role = 'admin'::public.app_role
     and p.phone is not null
     and p.phone_verified_at is not null;
$function$;


-- Decouple profile ownership from the legacy Supabase Auth table while keeping
-- every marketplace foreign key attached to the stable public profile UUID.
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_buyer_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_seller_id_fkey;
alter table public.seller_payout_methods drop constraint if exists seller_payout_methods_seller_id_fkey;
alter table public.seller_phone_otps drop constraint if exists seller_phone_otps_user_id_fkey;

alter table public.payment_submissions
  add constraint payment_submissions_buyer_id_fkey foreign key (buyer_id) references public.profiles(id),
  add constraint payment_submissions_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_payout_methods
  add constraint seller_payout_methods_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_phone_otps
  add constraint seller_phone_otps_user_id_fkey foreign key (user_id) references public.profiles(id);

-- PostgREST RLS identity resolves Better Auth UUIDs to the original profile UUID.
create or replace function auth.uid()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.better_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.neon_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    case
      when (auth.jwt() ->> 'sub') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$function$;

-- Import the five existing email identities using their original profile UUIDs.
-- Their source password fields are empty, so each user must set a new password.
-- No source account, profile, seller, book, order, or coupon record is deleted.
insert into better_auth."user"
  ("id","name","email","emailVerified","image","createdAt","updatedAt",
   "phoneNumber","phoneNumberVerified","phone","preferredLanguage","smsWelcomeConsent","isAnonymous")
select
  m.legacy_user_id::text,
  coalesce(nullif(btrim(p.full_name), ''), n.name),
  lower(n.email),
  n."emailVerified",
  n.image,
  n."createdAt",
  n."updatedAt",
  null,
  false,
  case when p.phone_verified_at is not null then p.phone else null end,
  coalesce(p.preferred_language, 'sw'),
  false,
  false
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
join public.profiles p on p.id = m.legacy_user_id
where m.migration_status = 'password_reset_required'
on conflict ("id") do nothing;

insert into better_auth."account"
  ("id","accountId","providerId","userId","password","createdAt","updatedAt")
select
  gen_random_uuid()::text,
  lower(n.email),
  'credential',
  m.legacy_user_id::text,
  null,
  now(),
  now()
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
where m.migration_status = 'password_reset_required'
  and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text)
  and not exists (
    select 1 from better_auth."account" a
     where a."userId" = m.legacy_user_id::text and a."providerId" = 'credential'
  );

update public.auth_migration_map m
   set better_auth_user_id = m.legacy_user_id::text,
       updated_at = now()
 where m.migration_status = 'password_reset_required'
   and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text);

insert into better_auth.legacy_migration ("legacyUserId","migrationStatus")
select legacy_user_id::text, 'password_reset_required'
  from public.auth_migration_map
 where migration_status = 'password_reset_required'
on conflict ("legacyUserId") do nothing;

revoke all on function auth_bridge.get_profile_id_for_better_auth(uuid) from public;
revoke all on function auth_bridge.get_profile_role(uuid) from public;
revoke all on function auth_bridge.sync_profile_full_name(uuid,text) from public;
revoke all on function auth_bridge.mark_profile_phone_verified(uuid,text) from public;
revoke all on function auth_bridge.create_profile_for_better_auth(uuid,text,text,text,text,boolean) from public;
revoke all on function auth_bridge.link_anonymous_user(uuid,uuid) from public;
revoke all on function auth_bridge.get_admin_notification_phones() from public;
 then
    raise exception 'Verified phone details are invalid';
  end if;
  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  update public.profiles
     set phone = btrim(p_phone), phone_verified_at = now()
   where id = v_profile_id;
  if not found then raise exception 'Profile not found for verified phone'; end if;
end;
$function$;

create or replace function auth_bridge.create_profile_for_better_auth(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_preferred_language text,
  p_sms_welcome_consent boolean
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_legacy_profile_id uuid;
begin
  if p_user_id is null then raise exception 'User ID is required'; end if;
  if p_full_name is not null and length(btrim(p_full_name)) > 160 then raise exception 'Full name is too long'; end if;
  if p_phone is not null and length(btrim(p_phone)) > 32 then raise exception 'Phone number is too long'; end if;
  if p_email is not null and length(btrim(p_email)) > 320 then raise exception 'Email address is too long'; end if;

  if p_phone is not null then
    select m.legacy_user_id into v_legacy_profile_id
      from public.auth_migration_map m
     where m.migration_status = 'phone_link_required'
       and m.better_auth_user_id is null
       and m.phone_e164 = btrim(p_phone)
     order by m.created_at
     limit 1
     for update;
  end if;

  if v_legacy_profile_id is not null then
    update public.auth_migration_map
       set better_auth_user_id = p_user_id::text,
           migration_status = 'created',
           migration_note = 'Linked after successful phone OTP verification',
           updated_at = now()
     where legacy_user_id = v_legacy_profile_id
       and better_auth_user_id is null;

    update public.profiles
       set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
           email = coalesce(nullif(btrim(p_email), ''), email),
           phone = btrim(p_phone),
           preferred_language = case when p_preferred_language = 'en' then 'en' else 'sw' end,
           phone_verified_at = coalesce(phone_verified_at, now())
     where id = v_legacy_profile_id;
  else
    insert into public.profiles
      (id, full_name, email, phone, preferred_language, role)
    values
      (p_user_id, nullif(btrim(p_full_name), ''), nullif(btrim(p_email), ''),
       nullif(btrim(p_phone), ''),
       case when p_preferred_language = 'en' then 'en' else 'sw' end,
       'buyer')
    on conflict (id) do nothing;
  end if;

  if coalesce(p_sms_welcome_consent, false) then
    insert into public.marketing_consents
      (user_id, channel, consented, consent_text_version, consented_at)
    values (coalesce(v_legacy_profile_id, p_user_id), 'sms', true, 'buyer-welcome-sms-v1', now())
    on conflict (user_id, channel) do update
      set consented = true,
          consent_text_version = excluded.consent_text_version,
          consented_at = excluded.consented_at,
          withdrawn_at = null;
  end if;
end;
$function$;

create or replace function auth_bridge.link_anonymous_user(
  p_anonymous_user_id uuid,
  p_new_user_id uuid
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
begin
  if p_anonymous_user_id is null or p_new_user_id is null or p_anonymous_user_id = p_new_user_id then
    raise exception 'Anonymous account link is invalid';
  end if;
  if not exists (select 1 from public.profiles where id = p_anonymous_user_id)
     or not exists (select 1 from public.profiles where id = p_new_user_id) then
    raise exception 'Both profiles must exist before linking';
  end if;

  update public.book_coupon_requests set customer_user_id = p_new_user_id
   where customer_user_id = p_anonymous_user_id;

  insert into public.book_entitlements (buyer_id, book_id, source_code_id, created_at)
  select p_new_user_id, book_id, source_code_id, created_at
    from public.book_entitlements where buyer_id = p_anonymous_user_id
  on conflict do nothing;
  delete from public.book_entitlements where buyer_id = p_anonymous_user_id;

  update public.orders set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.payment_submissions set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.account_notifications set user_id = p_new_user_id where user_id = p_anonymous_user_id;
  update public.support_tickets set user_id = p_new_user_id where user_id = p_anonymous_user_id;

  insert into public.marketing_consents
    (user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at)
  select p_new_user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at
    from public.marketing_consents where user_id = p_anonymous_user_id
  on conflict (user_id, channel) do nothing;
  delete from public.marketing_consents where user_id = p_anonymous_user_id;
end;
$function$;

create or replace function auth_bridge.get_admin_notification_phones()
returns table(phone text)
language sql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select p.phone from public.profiles p
   where p.role = 'admin'::public.app_role
     and p.phone is not null
     and p.phone_verified_at is not null;
$function$;


-- Decouple profile ownership from the legacy Supabase Auth table while keeping
-- every marketplace foreign key attached to the stable public profile UUID.
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_buyer_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_seller_id_fkey;
alter table public.seller_payout_methods drop constraint if exists seller_payout_methods_seller_id_fkey;
alter table public.seller_phone_otps drop constraint if exists seller_phone_otps_user_id_fkey;

alter table public.payment_submissions
  add constraint payment_submissions_buyer_id_fkey foreign key (buyer_id) references public.profiles(id),
  add constraint payment_submissions_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_payout_methods
  add constraint seller_payout_methods_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_phone_otps
  add constraint seller_phone_otps_user_id_fkey foreign key (user_id) references public.profiles(id);

-- PostgREST RLS identity resolves Better Auth UUIDs to the original profile UUID.
create or replace function auth.uid()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.better_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.neon_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    case
      when (auth.jwt() ->> 'sub') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$function$;

-- Import the five existing email identities using their original profile UUIDs.
-- Their source password fields are empty, so each user must set a new password.
-- No source account, profile, seller, book, order, or coupon record is deleted.
insert into better_auth."user"
  ("id","name","email","emailVerified","image","createdAt","updatedAt",
   "phoneNumber","phoneNumberVerified","phone","preferredLanguage","smsWelcomeConsent","isAnonymous")
select
  m.legacy_user_id::text,
  coalesce(nullif(btrim(p.full_name), ''), n.name),
  lower(n.email),
  n."emailVerified",
  n.image,
  n."createdAt",
  n."updatedAt",
  null,
  false,
  case when p.phone_verified_at is not null then p.phone else null end,
  coalesce(p.preferred_language, 'sw'),
  false,
  false
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
join public.profiles p on p.id = m.legacy_user_id
where m.migration_status = 'password_reset_required'
on conflict ("id") do nothing;

insert into better_auth."account"
  ("id","accountId","providerId","userId","password","createdAt","updatedAt")
select
  gen_random_uuid()::text,
  lower(n.email),
  'credential',
  m.legacy_user_id::text,
  null,
  now(),
  now()
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
where m.migration_status = 'password_reset_required'
  and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text)
  and not exists (
    select 1 from better_auth."account" a
     where a."userId" = m.legacy_user_id::text and a."providerId" = 'credential'
  );

update public.auth_migration_map m
   set better_auth_user_id = m.legacy_user_id::text,
       updated_at = now()
 where m.migration_status = 'password_reset_required'
   and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text);

insert into better_auth.legacy_migration ("legacyUserId","migrationStatus")
select legacy_user_id::text, 'password_reset_required'
  from public.auth_migration_map
 where migration_status = 'password_reset_required'
on conflict ("legacyUserId") do nothing;

revoke all on function auth_bridge.get_profile_id_for_better_auth(uuid) from public;
revoke all on function auth_bridge.get_profile_role(uuid) from public;
revoke all on function auth_bridge.sync_profile_full_name(uuid,text) from public;
revoke all on function auth_bridge.mark_profile_phone_verified(uuid,text) from public;
revoke all on function auth_bridge.create_profile_for_better_auth(uuid,text,text,text,text,boolean) from public;
revoke all on function auth_bridge.link_anonymous_user(uuid,uuid) from public;
revoke all on function auth_bridge.get_admin_notification_phones() from public;
 then
    raise exception 'Verified phone details are invalid';
  end if;
  v_profile_id := auth_bridge.get_profile_id_for_better_auth(p_user_id);
  update public.profiles
     set phone = btrim(p_phone), phone_verified_at = now()
   where id = v_profile_id;
  if not found then raise exception 'Profile not found for verified phone'; end if;
end;
$function$;

create or replace function auth_bridge.create_profile_for_better_auth(
  p_user_id uuid,
  p_full_name text,
  p_phone text,
  p_email text,
  p_preferred_language text,
  p_sms_welcome_consent boolean
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
declare
  v_legacy_profile_id uuid;
begin
  if p_user_id is null then raise exception 'User ID is required'; end if;
  if p_full_name is not null and length(btrim(p_full_name)) > 160 then raise exception 'Full name is too long'; end if;
  if p_phone is not null and length(btrim(p_phone)) > 32 then raise exception 'Phone number is too long'; end if;
  if p_email is not null and length(btrim(p_email)) > 320 then raise exception 'Email address is too long'; end if;

  if p_phone is not null then
    select m.legacy_user_id into v_legacy_profile_id
      from public.auth_migration_map m
     where m.migration_status = 'phone_link_required'
       and m.better_auth_user_id is null
       and m.phone_e164 = btrim(p_phone)
     order by m.created_at
     limit 1
     for update;
  end if;

  if v_legacy_profile_id is not null then
    update public.auth_migration_map
       set better_auth_user_id = p_user_id::text,
           migration_status = 'created',
           migration_note = 'Linked after successful phone OTP verification',
           updated_at = now()
     where legacy_user_id = v_legacy_profile_id
       and better_auth_user_id is null;

    update public.profiles
       set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
           email = coalesce(nullif(btrim(p_email), ''), email),
           phone = btrim(p_phone),
           preferred_language = case when p_preferred_language = 'en' then 'en' else 'sw' end,
           phone_verified_at = coalesce(phone_verified_at, now())
     where id = v_legacy_profile_id;
  else
    insert into public.profiles
      (id, full_name, email, phone, preferred_language, role)
    values
      (p_user_id, nullif(btrim(p_full_name), ''), nullif(btrim(p_email), ''),
       nullif(btrim(p_phone), ''),
       case when p_preferred_language = 'en' then 'en' else 'sw' end,
       'buyer')
    on conflict (id) do nothing;
  end if;

  if coalesce(p_sms_welcome_consent, false) then
    insert into public.marketing_consents
      (user_id, channel, consented, consent_text_version, consented_at)
    values (coalesce(v_legacy_profile_id, p_user_id), 'sms', true, 'buyer-welcome-sms-v1', now())
    on conflict (user_id, channel) do update
      set consented = true,
          consent_text_version = excluded.consent_text_version,
          consented_at = excluded.consented_at,
          withdrawn_at = null;
  end if;
end;
$function$;

create or replace function auth_bridge.link_anonymous_user(
  p_anonymous_user_id uuid,
  p_new_user_id uuid
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
begin
  if p_anonymous_user_id is null or p_new_user_id is null or p_anonymous_user_id = p_new_user_id then
    raise exception 'Anonymous account link is invalid';
  end if;
  if not exists (select 1 from public.profiles where id = p_anonymous_user_id)
     or not exists (select 1 from public.profiles where id = p_new_user_id) then
    raise exception 'Both profiles must exist before linking';
  end if;

  update public.book_coupon_requests set customer_user_id = p_new_user_id
   where customer_user_id = p_anonymous_user_id;

  insert into public.book_entitlements (buyer_id, book_id, source_code_id, created_at)
  select p_new_user_id, book_id, source_code_id, created_at
    from public.book_entitlements where buyer_id = p_anonymous_user_id
  on conflict do nothing;
  delete from public.book_entitlements where buyer_id = p_anonymous_user_id;

  update public.orders set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.payment_submissions set buyer_id = p_new_user_id where buyer_id = p_anonymous_user_id;
  update public.account_notifications set user_id = p_new_user_id where user_id = p_anonymous_user_id;
  update public.support_tickets set user_id = p_new_user_id where user_id = p_anonymous_user_id;

  insert into public.marketing_consents
    (user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at)
  select p_new_user_id, channel, consented, consent_text_version, consented_at, withdrawn_at, created_at
    from public.marketing_consents where user_id = p_anonymous_user_id
  on conflict (user_id, channel) do nothing;
  delete from public.marketing_consents where user_id = p_anonymous_user_id;
end;
$function$;

create or replace function auth_bridge.get_admin_notification_phones()
returns table(phone text)
language sql
security definer
set search_path = pg_catalog, public, auth_bridge
as $function$
  select p.phone from public.profiles p
   where p.role = 'admin'::public.app_role
     and p.phone is not null
     and p.phone_verified_at is not null;
$function$;


-- Decouple profile ownership from the legacy Supabase Auth table while keeping
-- every marketplace foreign key attached to the stable public profile UUID.
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_buyer_id_fkey;
alter table public.payment_submissions drop constraint if exists payment_submissions_seller_id_fkey;
alter table public.seller_payout_methods drop constraint if exists seller_payout_methods_seller_id_fkey;
alter table public.seller_phone_otps drop constraint if exists seller_phone_otps_user_id_fkey;

alter table public.payment_submissions
  add constraint payment_submissions_buyer_id_fkey foreign key (buyer_id) references public.profiles(id),
  add constraint payment_submissions_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_payout_methods
  add constraint seller_payout_methods_seller_id_fkey foreign key (seller_id) references public.profiles(id);
alter table public.seller_phone_otps
  add constraint seller_phone_otps_user_id_fkey foreign key (user_id) references public.profiles(id);

-- PostgREST RLS identity resolves Better Auth UUIDs to the original profile UUID.
create or replace function auth.uid()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select coalesce(
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.better_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    (select m.legacy_user_id
       from public.auth_migration_map m
      where m.neon_auth_user_id = auth.jwt() ->> 'sub'
      limit 1),
    case
      when (auth.jwt() ->> 'sub') ~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$function$;

-- Import the five existing email identities using their original profile UUIDs.
-- Their source password fields are empty, so each user must set a new password.
-- No source account, profile, seller, book, order, or coupon record is deleted.
insert into better_auth."user"
  ("id","name","email","emailVerified","image","createdAt","updatedAt",
   "phoneNumber","phoneNumberVerified","phone","preferredLanguage","smsWelcomeConsent","isAnonymous")
select
  m.legacy_user_id::text,
  coalesce(nullif(btrim(p.full_name), ''), n.name),
  lower(n.email),
  n."emailVerified",
  n.image,
  n."createdAt",
  n."updatedAt",
  null,
  false,
  case when p.phone_verified_at is not null then p.phone else null end,
  coalesce(p.preferred_language, 'sw'),
  false,
  false
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
join public.profiles p on p.id = m.legacy_user_id
where m.migration_status = 'password_reset_required'
on conflict ("id") do nothing;

insert into better_auth."account"
  ("id","accountId","providerId","userId","password","createdAt","updatedAt")
select
  gen_random_uuid()::text,
  lower(n.email),
  'credential',
  m.legacy_user_id::text,
  null,
  now(),
  now()
from public.auth_migration_map m
join neon_auth."user" n on n.id::text = m.neon_auth_user_id
where m.migration_status = 'password_reset_required'
  and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text)
  and not exists (
    select 1 from better_auth."account" a
     where a."userId" = m.legacy_user_id::text and a."providerId" = 'credential'
  );

update public.auth_migration_map m
   set better_auth_user_id = m.legacy_user_id::text,
       updated_at = now()
 where m.migration_status = 'password_reset_required'
   and exists (select 1 from better_auth."user" u where u.id = m.legacy_user_id::text);

insert into better_auth.legacy_migration ("legacyUserId","migrationStatus")
select legacy_user_id::text, 'password_reset_required'
  from public.auth_migration_map
 where migration_status = 'password_reset_required'
on conflict ("legacyUserId") do nothing;

revoke all on function auth_bridge.get_profile_id_for_better_auth(uuid) from public;
revoke all on function auth_bridge.get_profile_role(uuid) from public;
revoke all on function auth_bridge.sync_profile_full_name(uuid,text) from public;
revoke all on function auth_bridge.mark_profile_phone_verified(uuid,text) from public;
revoke all on function auth_bridge.create_profile_for_better_auth(uuid,text,text,text,text,boolean) from public;
revoke all on function auth_bridge.link_anonymous_user(uuid,uuid) from public;
revoke all on function auth_bridge.get_admin_notification_phones() from public;
