-- Short preview video for a game (plays on the home page banner and on card hover).
-- Safe to run twice. Existing rows are untouched.
alter table public.games
  add column if not exists preview_url text
  check (preview_url is null or char_length(preview_url) <= 2048);

-- Storage bucket for preview videos uploaded in the admin (public read, written by the admin server only).
-- 12 MB per file, MP4 or WebM.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('previews', 'previews', true, 12582912, array['video/mp4', 'video/webm'])
on conflict (id) do nothing;

notify pgrst, 'reload schema';
