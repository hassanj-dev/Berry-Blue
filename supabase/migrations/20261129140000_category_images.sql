-- Category card images, set in the admin. Keyed by slug, so it covers both
-- main categories and tag categories. Safe to run twice.
create table if not exists public.category_images (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  image_url text not null,
  updated_at timestamptz not null default now()
);

alter table public.category_images enable row level security;

drop policy if exists "Category images are public" on public.category_images;
create policy "Category images are public" on public.category_images
  for select to anon, authenticated using (true);

grant select on public.category_images to anon, authenticated;
grant all on public.category_images to service_role;
grant select on public.tag_category_counts to service_role;

notify pgrst, 'reload schema';
