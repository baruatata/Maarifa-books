-- In-app account notifications and seller-triggered customer coupon SMS.
create table if not exists public.account_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  notification_type text not null,
  link_url text,
  sms_status text not null default 'not_applicable' check (sms_status in ('not_applicable','pending','sent','failed')),
  sms_error text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists account_notifications_user_created_idx
  on public.account_notifications(user_id, created_at desc);
alter table public.account_notifications enable row level security;
grant select, update on public.account_notifications to authenticated;
grant update (read_at) on public.account_notifications to authenticated;
drop policy if exists "users read own account notifications" on public.account_notifications;
create policy "users read own account notifications" on public.account_notifications
 for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "users mark own account notifications read" on public.account_notifications;
create policy "users mark own account notifications read" on public.account_notifications
 for update to authenticated using (user_id = (select auth.uid()))
 with check (user_id = (select auth.uid()));
drop policy if exists "seller notifies customer after coupon fulfilment" on public.account_notifications;
create policy "seller notifies customer after coupon fulfilment" on public.account_notifications
 for insert to authenticated with check (
  notification_type = 'coupon_received'
  and sms_status = 'pending'
  and exists (
    select 1 from public.book_coupon_requests r
    where r.customer_user_id = account_notifications.user_id
      and r.seller_id = (select auth.uid())
      and r.status = 'fulfilled'
      and r.fulfilled_at > now() - interval '10 minutes'
  )
);
