/* =========================================================
   Supabase Storage — ดึงรูปจาก Supabase มาใช้ในเว็บ
   (เรียก REST API ตรงด้วย fetch ไม่ต้องโหลด library เพิ่ม)

   ข้อมูลกิจกรรม: อ่านจากตาราง activities และ activities_images
   (cover_path / images_path = ชื่อไฟล์ใน bucket เช่น "INTRO.JPG" — ตัวพิมพ์เล็ก/ใหญ่ต้องตรง)

   รูปอื่นใน data.js ใส่เป็น path ใน bucket ได้เลย:
     cover: "albums/portraits/cover.jpg"
     photos: ["albums/portraits/01.jpg", ...]
     profile.photo: "about/profile.jpg"
   path ที่ขึ้นต้นด้วย http(s):// ../ ./ หรือ / จะถูกใช้ตามเดิม (รูปในเครื่องยังใช้ได้)
   หมายเหตุ: anon ดูรายชื่อไฟล์ใน bucket ไม่ได้ จึงต้องระบุชื่อไฟล์เอง
   ========================================================= */

const URL_SUPABASE = "https://dsvvmduwxnfrpvowxslw.supabase.co";
const ANNON_API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRzdnZtZHV3eG5mcnB2b3d4c2x3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNDQ0NDUsImV4cCI6MjExMjgyMDQ0NX0.wazzypyDrthgCTEAkc0gjs1pSkc7Rv7KGL6yx_sve58";
const SUPABASE_BUCKET = "can you stay with me";


const BUCKET_PATH = encodeURIComponent(SUPABASE_BUCKET);   // ชื่อมีเว้นวรรค ต้อง encode
// path ใน bucket → public URL
function sbUrl(path) {
  const p = String(path || "").trim();
  if (!p) return "";
  if (/^(https?:\/\/|\.{0,2}\/)/i.test(p)) return p;   // URL เต็ม / ไฟล์ในเครื่อง
  const encoded = p.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return `${URL_SUPABASE}/storage/v1/object/public/${BUCKET_PATH}/${encoded}`;
}

// อ่านตารางผ่าน REST API (RLS: anon อ่านได้อย่างเดียว)
async function sbSelect(table, query = "select=*") {
  const res = await fetch(`${URL_SUPABASE}/rest/v1/${table}?${query}`, {
    headers: { apikey: ANNON_API_KEY, Authorization: `Bearer ${ANNON_API_KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase ${table} failed: ${res.status}`);
  return res.json();
}

// ตาราง activities + activities_images → รูปแบบเดียวกับ SITE.activities ใน data.js
// รูปในสไลด์ = cover_path ตามด้วยรูปใน activities_images (เรียงตาม sort_order)
async function sbLoadActivities() {
  const [rows, images] = await Promise.all([
    sbSelect("activities", "order=sort_order.asc,activity_date.desc"),
    sbSelect("activities_images", "select=*&order=sort_order.asc"),
  ]);
  return rows.map((r) => ({
    id: r.id,
    title: r.title || "",
    description: r.description || "",
    date: r.activity_date || "",
    type: r.type || "",          // หมวดหมู่ เช่น "portrait", "event" → ใช้จับคู่กับอัลบั้ม (albums[].type ใน data.js)
    photos: [...new Set([r.cover_path, ...images.filter((i) => i.activities_id === r.id).map((i) => i.images_path)])]
      .filter((x) => x && String(x).trim()),
  }));
}

// แปลง path รูปใน data.js ให้เป็น URL (ทำทันที ไม่ต้องรอเน็ต)
function resolveImagePaths(site = SITE) {
  site.heroPhotos.forEach((p) => {
    p.src = sbUrl(p.src);
    if (p.cutout) p.cutout = sbUrl(p.cutout);
  });
  site.aboutBgPhotos = (site.aboutBgPhotos || []).map(sbUrl);
  (site.tools || []).forEach((x) => (x.logo = sbUrl(x.logo)));
  if (site.profile.photo) site.profile.photo = sbUrl(site.profile.photo);
  site.albums.forEach((a) => {
    a.cover = sbUrl(a.cover);
    a.photos = (a.photos || []).map(sbUrl);
  });
  site.activities.forEach((a) => (a.photos = (a.photos || []).map(sbUrl)));
  site.videos.forEach((v) => (v.cover = sbUrl(v.cover)));
}

// อัลบั้มที่มี type (ใน data.js) → ดึงรูปจากกิจกรรมใน Supabase ที่ type ตรงกัน
// รูป = รูปของทุกกิจกรรมในหมวดนั้น เรียงตามกิจกรรม (ใหม่ → เก่า) แล้วตามลำดับรูปในกิจกรรม
// ปกอัลบั้ม: ใช้ cover ใน data.js ถ้ามี ไม่งั้นใช้รูปแรก
// อัลบั้มที่ไม่มี type หรือไม่มีกิจกรรมตรงหมวด → ใช้ข้อมูลใน data.js ตามเดิม
function fillAlbumsFromActivities(site = SITE) {
  site.albums.forEach((album) => {
    if (!album.type) return;
    const acts = site.activities.filter((a) => a.type === album.type);
    if (!acts.length) return;
    album.photos = [...new Set(acts.flatMap((a) => a.photos))];
    if (!album.cover) album.cover = album.photos[0] || "";
  });
}

// โหลดกิจกรรมจาก Supabase มาแทน SITE.activities
// ได้ข้อมูล (แม้ว่าง) → ใช้ข้อมูลจาก Supabase / โหลดไม่ได้ → ใช้ตัวอย่างใน data.js ตามเดิม
async function loadSupabaseActivities(site = SITE) {
  try {
    const acts = await sbLoadActivities();
    acts.forEach((a) => (a.photos = a.photos.map(sbUrl)));
    site.activities = acts;
    fillAlbumsFromActivities(site);
  } catch (err) {
    console.warn(err);
  }
}

/* ---------- วิดีโอ (ตาราง videos — สร้างด้วย supabase/videos.sql) ---------- */
// แถวในตาราง → รูปแบบเดียวกับ SITE.videos ใน data.js (กรอกภาษาเดียว → ใช้แทนกันทั้งสองภาษา)
async function sbLoadVideos() {
  const rows = await sbSelect("videos", "select=*&order=sort_order.asc,id.asc");
  const both = (th, en) => ({ th: th || en || "", en: en || th || "" });
  return rows.map((r) => ({
    id: r.id,
    title: both(r.title_th, r.title_en),
    description: both(r.description_th, r.description_en),
    platform: r.platform || "",
    cover: sbUrl(r.cover_path),
    url: r.url || "",
  }));
}

// ได้ข้อมูล (แม้ว่าง) → ใช้ข้อมูลจาก Supabase / โหลดไม่ได้ → ใช้ videos ใน data.js ตามเดิม
async function loadSupabaseVideos(site = SITE) {
  try {
    site.videos = await sbLoadVideos();
  } catch (err) {
    console.warn(err);
  }
}

/* =========================================================
   Video — แปลงลิงก์คลิปเป็นลิงก์สำหรับฝัง (รองรับ Instagram, TikTok)
   Instagram: https://www.instagram.com/reel/<code>/  หรือ /p/<code>/
   TikTok:    https://www.tiktok.com/@<user>/video/<ตัวเลข>
   ลิงก์สั้น (vt.tiktok.com / vm.tiktok.com) ใช้ไม่ได้ ต้องเปิดในเบราว์เซอร์แล้วคัดลอกลิงก์เต็ม
   ========================================================= */
function videoEmbed(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\./, "");

  if (host === "instagram.com") {
    const m = /^\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)/.exec(u.pathname);
    if (!m) return null;
    const kind = m[1] === "p" || m[1] === "tv" ? "p" : "reel";
    return { platform: "Instagram", kind: "instagram", src: `https://www.instagram.com/${kind}/${m[2]}/embed/` };
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    const m = /\/video\/(\d+)/.exec(u.pathname);
    if (!m) return null;
    return { platform: "TikTok", kind: "tiktok", src: `https://www.tiktok.com/player/v1/${m[1]}?autoplay=1&music_info=0&rel=0` };
  }
  return null;
}

/* ---------- ยอดผู้เข้าชม (ตาราง site_visits — สร้างด้วย supabase/visits.sql) ---------- */
const OWNER_KEY = "site-owner";        // หน้า admin ตั้งไว้ตอน login → ไม่นับเครื่องของเจ้าของเว็บ
const VISIT_KEY = "last-visit-day";    // วันล่าสุดที่เบราว์เซอร์นี้ถูกนับ

// วันที่ตามเวลาไทย "YYYY-MM-DD" (offset = เลื่อนกี่วัน เช่น -1 = เมื่อวาน)
const thaiDay = (offset = 0) =>
  new Date(Date.now() + 7 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);

// เปิดหน้า 1 ครั้ง = 1 view / เบราว์เซอร์เดิมในวันเดียวกัน = ผู้เข้าชม 1 คน
// ส่งแค่ว่าเป็นคนใหม่ของวันนี้ไหม ไม่ส่งข้อมูลส่วนตัว และถ้าส่งไม่ได้ เว็บทำงานต่อตามปกติ
async function trackVisit() {
  if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.|192\.168\.|\[::1\])/.test(location.hostname)) return;   // ตอนทดสอบในเครื่อง
  if (navigator.webdriver) return;     // บอต
  try {
    if (localStorage.getItem(OWNER_KEY)) return;
    const today = thaiDay();
    const isNew = localStorage.getItem(VISIT_KEY) !== today;
    const res = await fetch(`${URL_SUPABASE}/rest/v1/rpc/track_visit`, {
      method: "POST",
      headers: { apikey: ANNON_API_KEY, Authorization: `Bearer ${ANNON_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ new_visitor: isNew }),
    });
    if (res.ok && isNew) localStorage.setItem(VISIT_KEY, today);
  } catch (err) {
    console.warn(err);
  }
}
