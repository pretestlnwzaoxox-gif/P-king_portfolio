-- =========================================================
-- สิทธิ์เขียนสำหรับหน้า admin
-- รันครั้งเดียวใน Supabase → SQL Editor
--
-- ก่อนรัน:
--   1. Authentication → Users → Add user → สร้าง email + password ของ admin
--   2. Authentication → Sign In / Providers → ปิด "Allow new users to sign up"
--   3. คัดลอก User UID ของ admin มาแทน <OWNER_UUID> ทุกจุดด้านล่าง (6 จุด)
--
-- policy "Public read" เดิม (anon อ่านได้) ไม่ถูกแตะ เว็บหลักทำงานเหมือนเดิม
-- =========================================================

-- ตารางกิจกรรม: admin เพิ่ม / แก้ / ลบ ได้
create policy "Admin write activities" on public.activities
  for all to authenticated
  using (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid)
  with check (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid);

-- ตารางรูปของกิจกรรม
create policy "Admin write activities_images" on public.activities_images
  for all to authenticated
  using (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid)
  with check (auth.uid() = '9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350'::uuid);

-- Storage: อัปโหลด / ลบไฟล์ใน bucket ที่ใช้ในเว็บ (ลบไฟล์ต้องมีสิทธิ์ select ด้วย จึงใช้ for all)
-- เคยรันไฟล์นี้ไปแล้ว → รันเฉพาะตั้งแต่บรรทัด drop policy ลงไป (แทน policy เดิมที่มี bucket เดียว)
-- เพิ่ม bucket ใหม่ทีหลัง → เติมชื่อในรายการทั้ง 2 ชุด แล้วรันส่วนนี้ซ้ำ
drop policy if exists "Admin write bucket" on storage.objects;
create policy "Admin write bucket" on storage.objects
  for all to authenticated
  using (bucket_id in (
    'can you stay with me',
    'congrat_flower',
    'first_golden',
    'Folloe me',
    'Friday smile',
    'Gloden beauty',
    'Kiss you merry me',
    'MISS ICONIC',
    'POP EYE',
    'SUN BUNNY',
    'ROJANAKORN'
  ) and auth.uid() = '<OWNER_UUID>'::uuid)
  with check (bucket_id in (
    'can you stay with me',
    'congrat_flower',
    'first_golden',
    'Folloe me',
    'Friday smile',
    'Gloden beauty',
    'Kiss you merry me',
    'MISS ICONIC',
    'POP EYE',
    'SUN BUNNY',
    'ROJANAKORN'
  ) and auth.uid() = '<OWNER_UUID>'::uuid);
