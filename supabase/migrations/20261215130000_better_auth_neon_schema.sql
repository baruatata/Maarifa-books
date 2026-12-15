-- MaarifaBooks self-hosted Better Auth schema.
-- Apply only to the isolated Neon branch "maarifabooks-live-candidate".
-- Existing public profiles, books, orders and Supabase Auth are not modified.

create schema if not exists better_auth;

create table if not exists better_auth."user" (
  "id" text primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null default false,
  "image" text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "phoneNumber" text unique,
  "phoneNumberVerified" boolean not null default false
);

create table if not exists better_auth."session" (
  "id" text primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references better_auth."user"("id") on delete cascade,
  "impersonatedBy" text
);

create index if not exists better_auth_session_user_id_idx
  on better_auth."session" ("userId");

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
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create index if not exists better_auth_account_user_id_idx
  on better_auth."account" ("userId");

create table if not exists better_auth."verification" (
  "id" text primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz,
  "updatedAt" timestamptz
);

create index if not exists better_auth_verification_identifier_idx
  on better_auth."verification" ("identifier");

create table if not exists better_auth."jwks" (
  "id" text primary key,
  "publicKey" text not null,
  "privateKey" text not null,
  "createdAt" timestamptz not null,
  "expiresAt" timestamptz
);
