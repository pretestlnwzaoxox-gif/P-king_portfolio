-- =========================================================
-- ยอดผู้เข้าชมเว็บ (แสดงในหน้า admin → ภาพรวม)
-- รันใน Supabase → SQL Editor (รันซ้ำได้ ยอดเดิมไม่หาย)
--
-- ก่อนรัน: คัดลอก User UID ของ admin มาแทน <OWNER_UUID> (1 จุด ด้านล่าง)
--         (Authentication → Users — ใช้ค่าเดียวกับ admin-policies.sql)
--
-- เก็บแค่ตัวเลขรวมต่อวัน ไม่เก็บ IP หรือข้อมูลส่วนตัวของผู้เข้าชม
-- =========================================================
begin;

create table if not exists public.site_visits (
  day      date primary key,             -- วันตามเวลาไทย
  views    bigint not null default 0,    -- จำนวนครั้งที่เปิดหน้า
  visitors bigint not null default 0     -- จำนวนคน (นับเบราว์เซอร์ละ 1 ครั้งต่อวัน)
);

-- คนทั่วไปอ่าน / แก้ตารางตรงๆ ไม่ได้ ทำได้แค่เรียก track_visit() ด้านล่าง
alter table public.site_visits enable row level security;
revoke all on public.site_visits from anon, authenticated;
grant select on public.site_visits to authenticated;

-- admin เท่านั้นที่เห็นยอด
drop policy if exists "Admin read visits" on public.site_visits;
create policy "Admin read visits" on public.site_visits
  for select to authenticated
  using (auth.uid() = '<9f99d9d3-7bd0-4e51-ad9f-aedd2a1a9350>'::uuid);

-- เว็บเรียกฟังก์ชันนี้ตอนมีคนเปิดหน้า: บวกยอดของวันนี้อย่างเดียว
create or replace function public.track_visit(new_visitor boolean default false)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_visits as s (day, views, visitors)
  values ((now() at time zone 'Asia/Bangkok')::date, 1, case when new_visitor then 1 else 0 end)
  on conflict (day) do update
    set views = s.views + 1,
        visitors = s.visitors + excluded.visitors;
$$;
revoke all on function public.track_visit(boolean) from public;
grant execute on function public.track_visit(boolean) to anon, authenticated;

commit;

-- ให้ API เห็นตาราง / ฟังก์ชันใหม่ทันที
notify pgrst, 'reload schema';
