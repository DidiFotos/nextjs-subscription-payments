-- =============================================================================
-- MIGRATION: BLUR POR FOTO NO ÁLBUM E DESBLOQUEIO DE ÁLBUM POR 10 DIAS
-- =============================================================================

-- 1. Colunas de controle de blur em album_items
-- is_blurred: permite marcar individualmente se a foto/mídia fica com blur
-- blur_from_here: permite marcar o item a partir do qual o blur passa a valer
alter table public.album_items
  add column if not exists is_blurred boolean not null default false,
  add column if not exists blur_from_here boolean not null default false;

create index if not exists idx_album_items_post_sort
  on public.album_items (post_id, sort_order asc, created_at asc);

-- 2. Tabela de desbloqueio de álbuns por 10 dias
create table if not exists public.album_unlocks (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  user_email text,
  payment_id text,
  event_id text,
  amount_brl numeric(10,2) not null default 0,
  unlocked_at timestamptz not null default now(),
  unlocked_until timestamptz not null default (now() + interval '10 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_album_unlocks_post_user
  on public.album_unlocks (post_id, user_id, unlocked_until desc);

create index if not exists idx_album_unlocks_post_email
  on public.album_unlocks (post_id, user_email, unlocked_until desc);

-- Garante que cada usuário (ou e-mail) tenha no máximo 1 linha por álbum para atualizar/renovar 10 dias
create unique index if not exists uq_album_unlocks_post_user
  on public.album_unlocks (post_id, user_id)
  where user_id is not null;

create unique index if not exists uq_album_unlocks_post_email
  on public.album_unlocks (post_id, lower(user_email))
  where user_id is null and user_email is not null;

-- 3. RLS para album_unlocks
alter table public.album_unlocks enable row level security;

drop policy if exists "album_unlocks_all" on public.album_unlocks;
create policy "album_unlocks_all"
  on public.album_unlocks
  for all
  using (true)
  with check (true);