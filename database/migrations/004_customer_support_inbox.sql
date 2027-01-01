create table if not exists support_threads (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references accounts(id) on delete cascade,
  subject varchar(140) not null,
  category varchar(40) not null default 'msaada',
  status varchar(24) not null default 'waiting_admin'
    check (status in ('waiting_admin','waiting_customer','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_threads_customer_idx on support_threads(customer_id, updated_at desc);
create index if not exists support_threads_admin_idx on support_threads(status, updated_at desc);
create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references support_threads(id) on delete cascade,
  sender_id uuid not null references accounts(id) on delete cascade,
  sender_role varchar(12) not null check (sender_role in ('customer','admin')),
  message text not null check (char_length(message) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_thread_idx on support_messages(thread_id, created_at);
