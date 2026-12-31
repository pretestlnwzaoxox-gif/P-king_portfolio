-- =========================================================
-- ฉบับร่าง: ซ่อน / เผยแพร่กิจกรรมจากหน้า admin
-- รันใน Supabase → SQL Editor (รันซ้ำได้ ข้อมูลเดิมไม่หาย)
-- กิจกรรมเดิมทั้งหมดจะเป็น "เผยแพร่" เหมือนเดิม
--
-- ก่อนรัน: ตรวจว่า UID ด้านล่าง (2 จุด) ตรงกับ admin ใน Authentication → Users
-- =========================================================
begin;

alter table public.activities
  add column if not exists is_published boolean not null default true;

-- คนทั่วไปเห็นเฉพาะกิจกรรมที่เผยแพร่ และรูปของกิจกรรมนั้น
drop policy if exists "Public read" on public.activities;
create policy "Public read" on public.activities
  for select to anon
  using (is_published);

drop policy if exists "Public read" on public.activities_images;
create policy "Public read" on public.activities_images
  for select to anon
  using (exists (
    select 1 from public.activities a
    where a.id = activities_images.activities_id and a.is_published
  ));

-- admin เห็นทั้งหมดรวมฉบับร่าง (แทน "Authenticated read" เดิมที่ให้ทุกบัญชีอ่านได้)
drop policy if exists "Authenticated read" on public.activities;
drop policy if exists "Admin read" on public.activities;
create policy "Admin read" on public.activities
  for select to authenticated
  using (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid);

drop policy if exists "Authenticated read" on public.activities_images;
drop policy if exists "Admin read" on public.activities_images;
create policy "Admin read" on public.activities_images
  for select to authenticated
  using (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid);

commit;

-- ให้ API เห็นคอลัมน์ใหม่ทันที
notify pgrst, 'reload schema';

-- ตรวจผล: แต่ละตารางควรมีแค่ "Public read", "Admin read" และ "Admin write ..."
-- ถ้ามี policy อื่นที่ให้อ่านได้ (qual = true) ฉบับร่างจะยังหลุดให้คนทั่วไปเห็น
select tablename, policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename in ('activities', 'activities_images')
order by tablename, policyname;
