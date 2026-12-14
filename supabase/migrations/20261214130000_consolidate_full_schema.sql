-- ============================================================================
-- MIGRATION CONSOLIDADA: TABELAS, COLUNAS, GATILHO DE PERFIL E RLS
-- ============================================================================

-- 1. PROFILES (Clientes e Membros)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'free', -- 'free' | 'vip' | 'blocked'
  tokens_balance integer not null default 0,
  vip_until timestamptz,
  is_blocked boolean not null default false,
  last_seen_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists role text not null default 'free',
  add column if not exists tokens_balance integer not null default 0,
  add column if not exists vip_until timestamptz,
  add column if not exists is_blocked boolean not null default false,
  add column if not exists last_seen_at timestamptz default now(),
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

-- 2. SETTINGS (Site, Tokens, Live e Notificações)
create table if not exists public.site_settings (
  id integer primary key default 1,
  brand_name text not null default 'Didifotos VIP',
  creator_handle text not null default '@didifotos',
  bio_text text default '',
  avatar_url text default '',
  vip_price_brl numeric(10,2) not null default 29.90,
  vip_duration_days integer not null default 30,
  vip_badge_text text not null default 'VIP',
  vip_description text default '',
  show_demo_posts boolean not null default false,
  show_stories boolean not null default true,
  stories_json jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

alter table public.site_settings
  add column if not exists brand_name text not null default 'Didifotos VIP',
  add column if not exists creator_handle text not null default '@didifotos',
  add column if not exists bio_text text default '',
  add column if not exists avatar_url text default '',
  add column if not exists vip_price_brl numeric(10,2) not null default 29.90,
  add column if not exists vip_duration_days integer not null default 30,
  add column if not exists vip_badge_text text not null default 'VIP',
  add column if not exists vip_description text default '',
  add column if not exists show_demo_posts boolean not null default false,
  add column if not exists show_stories boolean not null default true,
  add column if not exists stories_json jsonb default '[]'::jsonb,
  add column if not exists updated_at timestamptz default now();

create table if not exists public.token_settings (
  id integer primary key default 1,
  unit_price_brl numeric(10,2) not null default 1.50,
  min_tokens_purchase integer not null default 10,
  welcome_tokens integer not null default 10,
  bonus_percent integer not null default 0,
  popup_title text not null default 'Recarregar Tokens',
  popup_subtitle text default '',
  allow_custom_amount boolean not null default true,
  updated_at timestamptz default now()
);

create table if not exists public.token_packages (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  tokens_amount integer not null default 10,
  price_brl numeric(10,2) not null default 15.00,
  badge text default '',
  is_popular boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.live_settings (
  id integer primary key default 1,
  is_live boolean not null default false,
  title text not null default 'Live Exclusiva com Membros',
  stream_url text default '',
  vip_only boolean not null default false,
  updated_at timestamptz default now()
);

create table if not exists public.notification_settings (
  id integer primary key default 1,
  notify_email text not null default 'diegopixcaixa01@gmail.com',
  sender_name text not null default 'Didifotos VIP',
  notify_vip_purchase boolean not null default true,
  notify_token_purchase boolean not null default true,
  notify_gifts boolean not null default true,
  updated_at timestamptz default now()
);

-- 3. POSTS, ÁLBUNS, LIKES E COMENTÁRIOS
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  media_url text not null,
  media_type text not null default 'image',
  album_name text default 'Geral',
  is_album boolean not null default false,
  album_price numeric(10,2) not null default 0,
  token_price integer not null default 0,
  is_vip boolean not null default false,
  is_secret boolean not null default false,
  is_story boolean not null default false,
  force_blur boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz default now()
);

alter table public.posts
  add column if not exists media_type text not null default 'image',
  add column if not exists album_name text default 'Geral',
  add column if not exists is_story boolean not null default false,
  add column if not exists force_blur boolean not null default false,
  add column if not exists is_published boolean not null default true;

create table if not exists public.album_items (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  media_url text not null,
  sort_order integer not null default 0,
  included_in_full_album boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  visitor_key text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz default now(),
  unique(post_id, visitor_key)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_name text not null default 'Visitante',
  user_id uuid references auth.users(id) on delete set null,
  content text not null,
  created_at timestamptz default now()
);

-- 4. PRESENTES E PEDIDOS DE PRESENTES
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null default '🎁',
  token_cost integer not null default 10,
  active boolean not null default true,
  created_at timestamptz default now()
);

alter table public.gifts
  add column if not exists token_cost integer not null default 10;

create table if not exists public.gift_orders (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid references public.gifts(id) on delete set null,
  gift_name text not null,
  gift_icon text not null default '🎁',
  tokens_spent integer not null default 0,
  sender_name text not null default 'Membro',
  sender_email text,
  created_at timestamptz default now()
);

-- 5. PRESENÇA AO VIVO, PAGAMENTOS E NOTIFICAÇÕES
create table if not exists public.live_sessions (
  session_id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  visitor_label text not null default 'Visitante',
  role text not null default 'free',
  page_path text not null default '/',
  city text default 'Localização não informada',
  region text default '',
  country text default 'BR',
  latitude double precision,
  longitude double precision,
  started_at timestamptz default now(),
  last_seen_at timestamptz default now()
);

create table if not exists public.processed_payments (
  id bigserial primary key,
  event_id text unique not null,
  payment_id text,
  event_type text not null,
  purchase_type text,
  tokens_credited integer not null default 0,
  target_email text,
  raw_payload jsonb,
  created_at timestamptz default now()
);

create table if not exists public.payment_notifications (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  recipient_email text not null,
  subject text not null,
  details text,
  delivery_status text not null default 'logged_only',
  created_at timestamptz default now()
);

-- 6. GATILHO AUTOMÁTICO AO CADASTRAR CLIENTE (E-mail/Senha ou Google OAuth)
create or replace function public.handle_new_profile()
returns trigger as $$
declare
  initial_tokens integer := 10;
begin
  select coalesce(welcome_tokens, 10)
    into initial_tokens
    from public.token_settings
    where id = 1;

  insert into public.profiles (id, email, full_name, role, tokens_balance)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1)),
    'free',
    coalesce(initial_tokens, 10)
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
        updated_at = now();

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_profile();

-- 7. POLÍTICAS RLS (Leitura e Escrita seguras para funcionamento do App)
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.token_settings enable row level security;
alter table public.token_packages enable row level security;
alter table public.live_settings enable row level security;
alter table public.notification_settings enable row level security;
alter table public.posts enable row level security;
alter table public.album_items enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.gifts enable row level security;
alter table public.gift_orders enable row level security;
alter table public.live_sessions enable row level security;
alter table public.processed_payments enable row level security;
alter table public.payment_notifications enable row level security;

drop policy if exists "profiles_all" on public.profiles;
create policy "profiles_all" on public.profiles for all using (true) with check (true);

drop policy if exists "site_settings_all" on public.site_settings;
create policy "site_settings_all" on public.site_settings for all using (true) with check (true);

drop policy if exists "token_settings_all" on public.token_settings;
create policy "token_settings_all" on public.token_settings for all using (true) with check (true);

drop policy if exists "token_packages_all" on public.token_packages;
create policy "token_packages_all" on public.token_packages for all using (true) with check (true);

drop policy if exists "live_settings_all" on public.live_settings;
create policy "live_settings_all" on public.live_settings for all using (true) with check (true);

drop policy if exists "notification_settings_all" on public.notification_settings;
create policy "notification_settings_all" on public.notification_settings for all using (true) with check (true);

drop policy if exists "posts_all" on public.posts;
create policy "posts_all" on public.posts for all using (true) with check (true);

drop policy if exists "album_items_all" on public.album_items;
create policy "album_items_all" on public.album_items for all using (true) with check (true);

drop policy if exists "post_likes_all" on public.post_likes;
create policy "post_likes_all" on public.post_likes for all using (true) with check (true);

drop policy if exists "post_comments_all" on public.post_comments;
create policy "post_comments_all" on public.post_comments for all using (true) with check (true);

drop policy if exists "gifts_all" on public.gifts;
create policy "gifts_all" on public.gifts for all using (true) with check (true);

drop policy if exists "gift_orders_all" on public.gift_orders;
create policy "gift_orders_all" on public.gift_orders for all using (true) with check (true);

drop policy if exists "live_sessions_all" on public.live_sessions;
create policy "live_sessions_all" on public.live_sessions for all using (true) with check (true);

drop policy if exists "processed_payments_all" on public.processed_payments;
create policy "processed_payments_all" on public.processed_payments for all using (true) with check (true);

drop policy if exists "payment_notifications_all" on public.payment_notifications;
create policy "payment_notifications_all" on public.payment_notifications for all using (true) with check (true);