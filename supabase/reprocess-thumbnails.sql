-- OPTIONAL: makes the thumbnail job rebuild the OLD small (400 x 300) provider thumbnails at the new size.
-- Run this in the Supabase SQL editor, then IMMEDIATELY run the job:   pnpm --filter @berryblue/worker process-thumbnails
-- (Until the job has run, those games point at the provider's own image link.)
-- Thumbnails you uploaded yourself in the admin are not touched.
with reverted as (
  update public.games g
  set thumbnail_url = t.source_url
  from public.game_thumbnails t
  where t.game_id = g.id
    and g.thumbnail_url = t.webp_url
    and t.source_url like 'http%'
  returning g.id
)
delete from public.game_thumbnails
where game_id in (select id from reverted);
