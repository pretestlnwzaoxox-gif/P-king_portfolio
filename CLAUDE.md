# P'king_Portfolio — context for Claude Code

Portfolio website for **Patipan Kamkueang** (photographer / content creator).
Plain HTML + CSS + JavaScript only — **no framework, no build step**.

## Working rules (from the owner)
- **Ask before fixing.** When you find an error, bug, or mistake (in code, in data, or something the owner changed), do NOT fix it right away. First tell the owner:
  1. What the problem is and where (`file:line`)
  2. Why it is a problem / what breaks
  3. How you propose to fix it

  Then wait for the owner to approve before editing. This applies even to small or obvious fixes.
- Reply to the owner in Thai.

## The task
Redesign the site in the style of `design-reference.jpg`, following `DESIGN_BRIEF.md` exactly (written in Thai).
- Use the owner's own content only. Never copy names or text from the template (e.g. "Arden Vale").
- Work **one section at a time** and stop for the owner to review before the next.
- **First step:** Design System + Navbar + Hero.
- Hero photo: use a **gray placeholder** for now, with a `<!-- TODO -->` saying a background-removed black & white PNG of the owner is needed.
- Before editing, re-read all files: the owner has been editing them (`js/i18n.js`, `images/`, and `js/supabase.js` changed recently, and there are uncommitted changes). Do not overwrite their work. Suggest committing first.

## Supabase (already set up and verified 2026-12-15)
Project URL and anon key live in `js/supabase.js` (anon role; it's fine to ship this key client-side, never use a service_role key).

Tables (RLS on, policy "Public read" = SELECT for `anon`):
- `activities`: `id` int8 PK, `title` text, `description` text, `activity_date` date, `cover_path` text
- `activities_images`: `id` int8 PK, `activities_id` int8 → activities.id, `images_path` text, `sort_order` int4

Note the exact column names: `activities_id` and `images_path` (plural).

Storage:
- Bucket `can you stay with me` (public, the name has spaces, so URL-encode it). Files sit at the bucket root, e.g. `INTRO.JPG`, `IMG_9025.JPG`. Names are case-sensitive (`.JPG`).
- Public URL: `${URL_SUPABASE}/storage/v1/object/public/can%20you%20stay%20with%20me/<file>`. `sbUrl(path)` in `js/supabase.js` already builds it.
- anon **cannot list** bucket contents (the list endpoint returns []). Always name files explicitly: put paths in the tables, or write them in `js/data.js` (e.g. `cover: "INTRO.JPG"`). There is no folder auto-listing in the code.
- Current data: 1 activity (id 1) with cover `INTRO.JPG` and 10 images. Each image is about 3 MB, so use `loading="lazy"` and suggest the owner resize them.

## Activities (section 7 of the brief)
Data: `sbLoadActivities()` in `js/supabase.js` reads `activities` (order by `activity_date` desc) and `activities_images` (order by `sort_order`) via REST `fetch` (no library). Each activity's `photos` = `cover_path` first, then its images.

Page flow (`js/main.js`, bottom of file):
1. `resolveImagePaths()` turns bucket paths in `data.js` into URLs (sync), then the page renders right away.
2. While `loadSupabaseActivities()` runs, `actState = "loading"` and `renderActivities()` shows 2 skeleton cards.
3. When it's done: the Supabase rows replace `SITE.activities`. An empty table shows "ยังไม่มีกิจกรรม" (`activities.empty`). If the fetch fails, the sample activities in `js/data.js` are kept.
- Clicking a card with photos opens the shared lightbox (`openLightbox()`, also used by album.html) at the slide being shown. The "ดูรูปทั้งหมด" button starts at photo 1. Lightbox CSS lives in `css/base.css`.
- Dates `YYYY-MM-DD` are shown via `fmtDate()` (Gregorian year in both languages).

## Video Content (IG + TikTok embeds)
- Links live in `SITE.videos` in `js/data.js` for now. The owner plans to move them to a Supabase table later: load them into `SITE.videos` with the same shape (`title`, `description`, `platform`, `cover`, `url`), like `loadSupabaseActivities()` does.
- `videoEmbed(url)` in `js/main.js` turns an IG reel/post link or a full TikTok `/video/<id>` link into an embed URL. Any other link (profile, YouTube, short `vt.tiktok.com`) stays a plain outbound link card.
- Clicking an embed card opens `#video-modal` (in `html/index.html`) with an iframe. Closing it removes the iframe, which stops playback. The CSP has `frame-src https://www.instagram.com https://www.tiktok.com`. Add any new platform there too.
