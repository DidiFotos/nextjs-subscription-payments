create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'free', -- 'free' | 'vip' | 'blocked'
  tokens_balance integer not null default 0,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  media_url text not null,
  is_album boolean not null default false,
  album_price numeric(10,2) not null default 0,
  token_price integer not null default 0,
  is_vip boolean not null default false,
  is_secret boolean not null default false,
  force_blur boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz default now()
);

alter table public.posts
  add column if not exists force_blur boolean not null default false;

create table if not exists public.album_items (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  media_url text not null,
  sort_order integer not null default 0,
  included_in_full_album boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null default '🎁',
  tokens_cost integer not null default 10,
  active boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.live_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  message text not null,
  gift_name text,
  tokens_spent integer not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kind text not null, -- 'album' | 'vip' | 'tokens' | 'gift'
  reference_title text not null,
  amount_brl numeric(10,2) default 0,
  tokens_delta integer default 0,
  status text not null default 'pending', -- 'pending' | 'paid'
  asaas_payment_id text,
  created_at timestamptz default now()
);

create table if not exists public.asaas_events (
  id bigserial primary key,
  asaas_event_id text unique not null,
  event_type text not null,
  created_at timestamptz default now()
);
