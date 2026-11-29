alter table if exists public.posts
  add column if not exists description text default '',
  add column if not exists is_album boolean not null default false,
  add column if not exists album_price numeric(10,2) not null default 0,
  add column if not exists token_price integer not null default 0,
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

alter table if exists public.posts enable row level security;
alter table if exists public.album_items enable row level security;
alter table if exists public.gifts enable row level security;

drop policy if exists "Allow all posts" on public.posts;
create policy "Allow all posts"
on public.posts for all
using (true)
with check (true);

drop policy if exists "Allow all album_items" on public.album_items;
create policy "Allow all album_items"
on public.album_items for all
using (true)
with check (true);

drop policy if exists "Allow read gifts" on public.gifts;
create policy "Allow read gifts"
on public.gifts for select
using (true);

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read media bucket" on storage.objects;
create policy "Public read media bucket"
on storage.objects for select
using (bucket_id = 'media');

drop policy if exists "Allow upload media bucket" on storage.objects;
create policy "Allow upload media bucket"
on storage.objects for insert
with check (bucket_id = 'media');

drop policy if exists "Allow update media bucket" on storage.objects;
create policy "Allow update media bucket"
on storage.objects for update
using (bucket_id = 'media')
with check (bucket_id = 'media');
