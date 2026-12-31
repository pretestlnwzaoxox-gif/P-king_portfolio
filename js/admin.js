/* =========================================================
   admin.js — หน้า admin: login แล้วจัดการกิจกรรม (รูป) และวิดีโอ
   ใช้ REST API ของ Supabase ตรงด้วย fetch (ไม่มี library)
   ค่าคงที่ URL_SUPABASE / ANNON_API_KEY / SUPABASE_BUCKET / sbUrl() มาจาก js/supabase.js

   สิทธิ์: request ที่เขียนข้อมูลจะส่ง access_token ของ admin ที่ login แล้ว
   (ไม่ใช่ anon key) และ RLS ใน supabase/admin-policies.sql เป็นตัวอนุญาต
   ========================================================= */

const MAX_SIDE = 2000;      // ย่อรูปให้ด้านยาวไม่เกินนี้ (px) ก่อนอัปโหลด
const JPEG_QUALITY = 0.85;
const SESSION_KEY = "8916ef0c-8d1f-4ba7-b4e3-ecaa7b06b48d";

const $ = (sel, root = document) => root.querySelector(sel);

/* ---------- Session ---------- */
let session = null;   // { access_token, refresh_token, expires_at, email }

function saveSession(data) {
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    email: data.user?.email || session?.email || "",
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function clearSession() {
  session = null;
  localStorage.removeItem(SESSION_KEY);
}

async function authRequest(grant, body) {
  const res = await fetch(`${URL_SUPABASE}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { apikey: ANNON_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || data.msg || `login failed (${res.status})`);
  saveSession(data);
}

/* ---------- รหัสผ่าน ---------- */
const MIN_PASSWORD = 8;

function checkNewPassword(password, confirmation) {
  if (password.length < MIN_PASSWORD) throw new Error(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร`);
  if (password !== confirmation) throw new Error("รหัสผ่านใหม่ทั้ง 2 ช่องไม่ตรงกัน");
}

async function updatePassword(token, password) {
  const res = await fetch(`${URL_SUPABASE}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: ANNON_API_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  if (data.error_code === "same_password") throw new Error("รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม");
  if (data.error_code === "weak_password") throw new Error("รหัสผ่านนี้เดาง่ายเกินไป ลองใช้ให้ยาวหรือซับซ้อนขึ้น");
  throw new Error(data.msg || data.message || `เปลี่ยนรหัสผ่านไม่สำเร็จ (${res.status})`);
}

// ส่งลิงก์ตั้งรหัสใหม่ทางอีเมล → ลิงก์พากลับมาหน้านี้ (ต้องอยู่ใน Redirect URLs ของ Supabase)
async function sendRecovery(email) {
  const back = encodeURIComponent(location.origin + location.pathname);
  const res = await fetch(`${URL_SUPABASE}/auth/v1/recover?redirect_to=${back}`, {
    method: "POST",
    headers: { apikey: ANNON_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (res.ok) return;
  if (res.status === 429) throw new Error("ขอลิงก์บ่อยเกินไป รอสักพักแล้วลองใหม่");
  const data = await res.json().catch(() => ({}));
  throw new Error(data.msg || data.message || `ส่งอีเมลไม่สำเร็จ (${res.status})`);
}

// token หมดอายุภายใน 1 นาที → ขอใหม่ด้วย refresh_token
async function getToken() {
  if (!session) throw new Error("ยังไม่ได้เข้าสู่ระบบ");
  if (Date.now() > session.expires_at - 60_000) {
    try {
      await authRequest("refresh_token", { refresh_token: session.refresh_token });
    } catch (err) {
      clearSession();
      showLogin();
      throw new Error("session หมดอายุ กรุณาเข้าสู่ระบบใหม่");
    }
  }
  return session.access_token;
}

/* ---------- REST / Storage ---------- */
async function api(path, { method = "GET", body, headers = {}, raw = false } = {}) {
  const token = await getToken();
  const res = await fetch(`${URL_SUPABASE}${path}`, {
    method,
    headers: {
      apikey: ANNON_API_KEY,
      Authorization: `Bearer ${token}`,
      ...(body && !raw ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.msg)) || res.statusText;
    throw new Error(`${method} ${path.split("?")[0]} → ${res.status}: ${msg}`);
  }
  return data;
}

const rest = (table, query = "", opts = {}) =>
  api(`/rest/v1/${table}${query ? "?" + query : ""}`, {
    ...opts,
    headers: { Prefer: "return=representation", ...(opts.headers || {}) },
  });

// แก้ / ลบแถวที่มีอยู่ → ต้องโดนอย่างน้อย 1 แถว
// (ถ้า RLS ไม่อนุญาต Supabase จะตอบว่าสำเร็จแต่ได้ 0 แถว จึงต้องเช็กเอง)
async function restChange(table, query, opts) {
  const rows = await rest(table, query, opts);
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error("ไม่มีข้อมูลถูกเปลี่ยน — บัญชีนี้อาจไม่มีสิทธิ์ หรือรายการถูกลบไปแล้ว ลองโหลดหน้าใหม่");
  }
  return rows;
}

const objectPath = (name, bucket = SUPABASE_BUCKET) =>
  `/storage/v1/object/${encodeURIComponent(bucket)}/${name.split("/").map(encodeURIComponent).join("/")}`;

const uploadFile = (name, blob) =>
  api(objectPath(name), { method: "POST", body: blob, raw: true, headers: { "Content-Type": blob.type, "x-upsert": "false" } });

// path ในตาราง → { bucket, name } ของไฟล์ใน Storage
// ชื่อไฟล์เฉยๆ = bucket หลัก / URL เต็มของ Supabase นี้ = bucket ตาม URL / เว็บอื่นหรือไฟล์ในเครื่อง = null
function fileLocation(path) {
  const p = String(path || "").trim();
  const prefix = `${URL_SUPABASE}/storage/v1/object/public/`;
  if (p.startsWith(prefix)) {
    try {
      const [bucket, ...rest] = p.slice(prefix.length).split(/[?#]/)[0].split("/").map(decodeURIComponent);
      const name = rest.join("/");
      return bucket && name ? { bucket, name } : null;
    } catch { return null; }
  }
  if (!p || /^(https?:\/\/|\.{0,2}\/)/i.test(p)) return null;
  return { bucket: SUPABASE_BUCKET, name: p };
}

// ใช้เทียบว่าเป็นไฟล์เดียวกัน แม้ในตารางจะเขียนคนละแบบ (ชื่อไฟล์ / URL เต็ม)
const fileKey = (path) => {
  const loc = fileLocation(path);
  return loc ? `${loc.bucket}/${loc.name}` : path;
};

async function deleteFile(path) {
  const loc = fileLocation(path);
  if (loc) await api(objectPath(loc.name, loc.bucket), { method: "DELETE" });
}

// ลบไฟล์ที่ไม่มีใครใช้แล้ว → คืนข้อความเตือนถ้ามีไฟล์ที่ลบไม่ได้ (แถวในตารางถูกลบไปแล้ว จึงไม่ throw)
async function deleteUnusedFiles(paths) {
  let left = 0;
  for (const p of paths) {
    if (fileStillUsed(p)) continue;
    try { await deleteFile(p); } catch (err) { left++; console.warn(err); }
  }
  return left ? `แต่ลบไฟล์ใน Storage ไม่ได้ ${left} ไฟล์ (ไฟล์ยังค้างอยู่ — ตรวจสิทธิ์ของ bucket)` : "";
}

/* ---------- ย่อรูปก่อนอัปโหลด ---------- */
async function resizeImage(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`เปิดไฟล์ ${file.name} ไม่ได้ (รองรับ JPG / PNG / WebP — ถ้าเป็น HEIC ให้แปลงเป็น JPG ก่อน)`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("แปลงรูปไม่สำเร็จ"))), "image/jpeg", JPEG_QUALITY)
  );
}

// ชื่อไฟล์ไม่ซ้ำ เช่น 20261224-153012-a1b2.jpg (ไฟล์อยู่ที่ root ของ bucket เหมือนไฟล์เดิม)
function newFileName() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  return `${stamp}-${Math.random().toString(36).slice(2, 6)}.jpg`;
}

/* ---------- State ---------- */
let activities = [];   // แถวจากตาราง activities
let images = [];       // แถวจากตาราง activities_images
let videos = [];       // แถวจากตาราง videos
let videosError = "";  // โหลดตาราง videos ไม่ได้ (เช่นยังไม่ได้รัน supabase/videos.sql) → ส่วนกิจกรรมยังใช้ได้

let visits = [];       // แถวจากตาราง site_visits (วันละ 1 แถว ใหม่ → เก่า)
let visitsError = "";  // ยังไม่ได้รัน supabase/visits.sql → ส่วนอื่นยังใช้ได้

async function loadVisits() {
  try {
    visits = await rest("site_visits", "select=*&order=day.desc");
    visitsError = "";
  } catch (err) {
    console.warn(err);
    visits = [];
    visitsError = err.message;
  }
}

async function loadVideos() {
  try {
    videos = await rest("videos", "select=*&order=sort_order.asc,id.asc");
    videosError = "";
  } catch (err) {
    console.warn(err);
    videos = [];
    videosError = err.message;
  }
}

// มีคอลัมน์ is_published หรือยัง (ยังไม่รัน supabase/drafts.sql → ซ่อนฟีเจอร์ฉบับร่าง ส่วนอื่นใช้ได้ปกติ)
let draftsReady = false;
async function checkDrafts() {
  try {
    await rest("activities", "select=is_published&limit=1");
    draftsReady = true;
  } catch (err) {
    console.warn(err);
    draftsReady = false;
  }
}
const isDraft = (a) => draftsReady && a.is_published === false;

// ลำดับเดียวกับหน้าเว็บ: sort_order น้อย → มาก แล้ววันที่ใหม่ → เก่า
const sortActivities = () => activities.sort((x, y) =>
  (x.sort_order || 0) - (y.sort_order || 0) || (y.activity_date || "9999").localeCompare(x.activity_date || "9999") || x.id - y.id);

async function loadAll() {
  loadState = "loading";
  render();
  try {
    [activities, images] = await Promise.all([
      rest("activities", "select=*&order=sort_order.asc,activity_date.desc"),
      rest("activities_images", "select=*&order=sort_order.asc,id.asc"),
      loadVideos(),
      loadVisits(),
      checkDrafts(),
    ]);
    sortActivities();
    loadState = "ready";
  } catch (err) {
    loadState = "error";
    throw err;
  } finally {
    render();
  }
}

const reload = () => run("โหลดข้อมูล", loadAll);

const imagesOf = (actId) => images.filter((i) => i.activities_id === actId);

// ไฟล์นี้ยังถูกใช้ที่อื่นไหม (ปกกิจกรรม แถวรูปอื่น หรือปกวิดีโอ) → ถ้ายังใช้ จะไม่ลบไฟล์ใน storage
function fileStillUsed(path, { exceptImageId, exceptCoverOf } = {}) {
  const key = fileKey(path);
  return (
    activities.some((a) => fileKey(a.cover_path) === key && a.id !== exceptCoverOf) ||
    images.some((i) => fileKey(i.images_path) === key && i.id !== exceptImageId) ||
    videos.some((v) => fileKey(v.cover_path) === key)
  );
}

/* ---------- Route (hash) ----------
   #/                 ภาพรวม (หน้าแรกหลัง login)
   #/all              กิจกรรมทั้งหมด
   #/cat/<type>       กิจกรรมในหมวด (#/cat/_none = ไม่มีหมวด)
   #/new[/<type>]     ฟอร์มเพิ่มกิจกรรม (ใส่หมวดให้ล่วงหน้าได้)
   #/act/<id>[/info]  กิจกรรม: แท็บรูป / แท็บข้อมูล
   #/videos           วิดีโอทั้งหมด
   #/video/new        ฟอร์มเพิ่มวิดีโอ
   #/video/<id>       แก้วิดีโอ
   #/account          เปลี่ยนรหัสผ่าน */
const NO_TYPE = "_none";
// ไปยัง route ที่กำหนด (ถ้าอยู่ที่ route นั้นแล้ว hashchange ไม่ยิง → วาดใหม่เอง)
// ใช้หลังทำงานสำเร็จ → ถือว่าฟอร์มบันทึกแล้ว ไม่ต้องเตือน
const go = (hash) => {
  formSnapshot = null;
  if (location.hash === hash) render();
  else location.hash = hash;
};
const enc = encodeURIComponent;
let loadState = "idle";   // idle | loading | ready | error

function parseRoute() {
  const [view = "", arg = "", sub = ""] = location.hash.replace(/^#\/?/, "").split("/").map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (view === "new") return { view: "new", type: arg === NO_TYPE ? "" : arg };
  if (view === "act" && arg) return { view: "act", id: Number(arg), tab: sub === "info" ? "info" : "photos" };
  if (view === "videos") return { view: "videos" };
  if (view === "video" && arg) return { view: "video", id: arg === "new" ? null : Number(arg) };
  if (view === "cat" && arg) return { view: "cat", type: arg };
  if (view === "account") return { view: "account" };
  if (view === "all") return { view: "cat", type: "" };
  return { view: "home" };
}

const catHref = (type) => (type ? `#/cat/${enc(type)}` : "#/all");
const typeKey = (a) => a.type || NO_TYPE;

// หมวด = อัลบั้มที่มี type ใน data.js + type อื่นที่มีในกิจกรรม
function categories() {
  const cats = new Map();
  const albums = typeof SITE !== "undefined" && Array.isArray(SITE.albums) ? SITE.albums : [];
  albums.forEach((al) => {
    if (al.type && !cats.has(al.type)) cats.set(al.type, { type: al.type, label: al.title?.th || al.title?.en || al.type });
  });
  activities.forEach((a) => {
    if (a.type && !cats.has(a.type)) cats.set(a.type, { type: a.type, label: a.type });
  });
  return [...cats.values()];
}

function catLabel(type) {
  if (!type) return "กิจกรรมทั้งหมด";
  if (type === NO_TYPE) return "ไม่มีหมวด";
  return categories().find((c) => c.type === type)?.label || type;
}

const actsOfType = (type) => (type ? activities.filter((a) => typeKey(a) === type) : activities);
const fileLabel = (path) => {
  const last = String(path || "").split("/").pop();
  try { return decodeURIComponent(last); } catch { return last; }
};

/* ---------- Render ---------- */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  children.flat().forEach((c) => c != null && node.append(c));
  return node;
}

// ไอคอนเส้น (24x24)
const ICON_PATHS = {
  lock: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  alert: "M12 4l9 16H3zM12 10v4M12 17h.01",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  folder: "M3 6.5h6l2 2.5h10v10.5H3z",
  video: "M3 5h18v14H3zM10 9v6l5-3z",
  image: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9h.01",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  trash: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
};
function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "adm-icon");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICON_PATHS[name]);
  svg.append(path);
  return svg;
}

const button = (label, onclick, cls = "") => el("button", { type: "button", class: `adm-btn ${cls}`, onclick }, label);
const linkBtn = (label, href, cls = "") => el("a", { href, class: `adm-btn ${cls}` }, label);
// ปุ่มที่มีแต่ไอคอน: label ใช้เป็น tooltip และให้ screen reader อ่าน
const iconBtn = (name, label, onclick, { disabled = false, cls = "" } = {}) =>
  el("button", { type: "button", class: `adm-icon-btn ${cls}`, title: label, "aria-label": label, disabled, onclick }, icon(name));

// "2026-12-25" → "25 ธ.ค. 2026"
function showDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || "");
  if (!m) return "ไม่ระบุวันที่";
  return new Date(Date.UTC(+m[1], m[2] - 1, +m[3])).toLocaleDateString("th-TH-u-ca-gregory",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function render() {
  const route = parseRoute();
  document.body.dataset.view = route.view;   // ให้ CSS รู้ว่าอยู่หน้าไหน
  renderNav(route);
  renderTypeOptions();
  let view;
  if (loadState === "loading" || loadState === "idle") view = [el("p", { class: "adm-empty" }, "กำลังโหลดข้อมูล…")];
  else if (loadState === "error") view = renderLoadError();
  else if (route.view === "home") view = renderHome();
  else if (route.view === "account") view = renderAccount();
  else if (route.view === "new") view = renderNew(route.type);
  else if (route.view === "act") {
    const a = activities.find((x) => x.id === route.id);
    view = a ? renderActivity(a, route.tab) : renderMissing(route.id);
  } else if (route.view === "videos") view = renderVideoList();
  else if (route.view === "video") view = renderVideoPage(route.id);
  else view = renderCategory(route.type);
  $("#adm-content").replaceChildren(...view.filter(Boolean));
  formSnapshot = formState();
}

/* ---------- เตือนก่อนข้อมูลหาย ----------
   จำค่าในฟอร์มตอนวาดหน้า แล้วเทียบกับค่าตอนจะออก: ต่างกัน = ยังไม่ได้บันทึก */
let formSnapshot = null;

const currentForm = () => $("#adm-content form.adm-form");
function formState() {
  const form = currentForm();
  if (!form) return null;
  return JSON.stringify([...new FormData(form)].map(([k, v]) => [k, v instanceof File ? `${v.name}:${v.size}` : v]));
}
const formDirty = () => formSnapshot !== null && formState() !== formSnapshot;
const confirmLeave = () => !formDirty() || confirm("มีข้อมูลที่แก้แล้วยังไม่ได้บันทึก\nออกจากหน้านี้โดยไม่บันทึก?");

function renderNav(route) {
  let active = null;
  if (route.view === "cat") active = route.type;
  else if (route.view === "act") {
    const a = activities.find((x) => x.id === route.id);
    if (a) active = typeKey(a);
  }
  const item = (href, ic, label, count, on) =>
    el("a", { href, class: "adm-cat" + (on ? " is-active" : ""), "aria-current": on ? "page" : null },
      icon(ic), el("span", {}, label), count == null ? null : el("b", {}, String(count)));
  const cat = (type, label, ic = "folder") => item(catHref(type), ic, label, actsOfType(type).length, active === type);

  $("#home-nav").replaceChildren(item("#/", "home", "ภาพรวม", null, route.view === "home"));
  $("#cat-nav").replaceChildren(
    cat("", "ทั้งหมด", "grid"),
    ...categories().map((c) => cat(c.type, c.label)),
    ...(actsOfType(NO_TYPE).length ? [cat(NO_TYPE, "ไม่มีหมวด")] : [])
  );
  $("#account-nav").replaceChildren(item("#/account", "lock", "เปลี่ยนรหัสผ่าน", null, route.view === "account"));
  $("#content-nav").replaceChildren(
    item("#/videos", "video", "วิดีโอทั้งหมด", videosError ? "!" : videos.length, route.view === "videos" || route.view === "video"));
}

function renderTypeOptions() {
  $("#type-options").replaceChildren(...categories().map((c) => el("option", { value: c.type }, c.label)));
}

// หัวหน้า: ชื่อ + คำอธิบายสั้น + ปุ่มหลัก (มีได้ปุ่มเดียวต่อหน้า)
function head(title, sub, action = null) {
  return el("div", { class: "adm-head" },
    el("div", {}, el("h1", {}, title), sub ? el("p", {}, sub) : null), action);
}

const backLink = (href, label) => el("a", { href, class: "adm-back" }, icon("left"), label);
const emptyBox = (msg, action) => el("div", { class: "adm-empty-box" }, el("p", {}, msg), action);
const noCover = () => el("span", { class: "adm-no-cover" }, icon("image"), "ยังไม่มีรูปปก");

function renderLoadError() {
  return [emptyBox("โหลดข้อมูลไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง", button("ลองใหม่", reload, "is-primary"))];
}

function renderMissing(id) {
  return [emptyBox(`ไม่พบกิจกรรม #${id} (อาจถูกลบไปแล้ว)`, linkBtn("กลับไปหน้ากิจกรรมทั้งหมด", "#/all", "is-primary"))];
}

/* ---------- ภาพรวม ---------- */
// รายการที่ข้อมูลยังไม่ครบ → [{ title, missing: [...], href }]
function incompleteItems() {
  const items = [];
  activities.forEach((a) => {
    const photos = [!imagesOf(a.id).length && "รูป", !a.cover_path && "รูปปก"].filter(Boolean);
    const info = [!(a.description || "").trim() && "คำอธิบาย", !a.activity_date && "วันที่", !a.type && "หมวด"].filter(Boolean);
    if (photos.length || info.length) {
      items.push({ title: a.title || "(ไม่มีชื่อ)", note: `ยังไม่มี${[...photos, ...info].join(", ")}`,
        href: `#/act/${a.id}${photos.length ? "" : "/info"}` });
    }
  });
  activities.filter(isDraft).forEach((a) =>
    items.push({ title: a.title || "(ไม่มีชื่อ)", note: "เป็นฉบับร่าง ยังไม่แสดงบนเว็บ", href: `#/act/${a.id}` }));
  videos.forEach((v) => {
    const notes = [!v.cover_path && "ยังไม่มีรูปปก", !checkVideoUrl(v.url).plays && "ลิงก์นี้เล่นในเว็บไม่ได้"].filter(Boolean);
    if (notes.length) items.push({ title: `วิดีโอ: ${videoTitle(v)}`, note: notes.join(", "), href: `#/video/${v.id}` });
  });
  if (videosError) items.push({ title: "ส่วนวิดีโอ", note: "ยังใช้งานไม่ได้ กดเพื่อดูวิธีแก้", href: "#/videos" });
  return items;
}

const num = (n) => Number(n).toLocaleString("th-TH");

// ยอดผู้เข้าชม: ตัวเลขสรุป + กราฟแท่ง 14 วันล่าสุด
function visitsPanel() {
  if (visitsError) {
    return el("p", { class: "adm-visits adm-visits-note" }, visitsError.includes("→ 404")
      ? "ยังไม่ได้เปิดใช้การนับยอด — รันไฟล์ supabase/visits.sql ใน Supabase → SQL Editor แล้วรีเฟรชหน้านี้"
      : `โหลดยอดผู้เข้าชมไม่สำเร็จ: ${visitsError}`);
  }
  const byDay = new Map(visits.map((v) => [v.day, v]));
  const lastDays = (n) => Array.from({ length: n }, (_, i) => {
    const day = thaiDay(i - n + 1);
    return { day, views: byDay.get(day)?.views || 0, visitors: byDay.get(day)?.visitors || 0 };
  });
  const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);
  const figure = (label, rows) => el("div", {}, el("span", {}, label),
    el("strong", {}, num(sum(rows, "visitors"))), el("small", {}, `เปิดดู ${num(sum(rows, "views"))} ครั้ง`));

  const days = lastDays(14);
  const max = Math.max(1, ...days.map((d) => d.visitors));
  const bars = days.map((d, i) => {
    const tip = `${showDate(d.day)}: ${num(d.visitors)} คน · เปิดดู ${num(d.views)} ครั้ง`;
    const bar = el("i", { class: d.visitors ? "" : "is-zero" });
    bar.style.height = `${(d.visitors / max) * 100}%`;
    return el("li", { tabindex: 0, "aria-label": tip, "data-tip": tip, class: i === 13 ? "is-today" : "" },
      el("div", { class: "adm-bar" }, bar), el("span", {}, i === 13 ? "วันนี้" : String(Number(d.day.slice(8)))));
  });
  return el("div", { class: "adm-visits" },
    el("div", { class: "adm-visit-nums" }, figure("วันนี้", lastDays(1)), figure("7 วันล่าสุด", lastDays(7)),
      figure("30 วันล่าสุด", lastDays(30)), figure("ทั้งหมด", visits)),
    el("p", { class: "adm-visit-title" }, `ผู้เข้าชมต่อวัน (คน) 14 วันล่าสุด · สูงสุด ${num(Math.max(...days.map((d) => d.visitors)))} คน`),
    el("ul", { class: "adm-bars" }, bars),
    el("p", { class: "adm-visit-title" }, "คนเดิมเข้าหลายวัน นับวันละ 1 คน · ไม่นับเครื่องที่เคย login หน้า admin"));
}

function renderHome() {
  const stat = (href, ic, label, value, note) => el("a", { href, class: "adm-stat" },
    icon(ic), el("span", {}, label), el("strong", {}, value), el("small", {}, note));
  const section = (title, action, ...body) => el("section", { class: "adm-section" },
    el("div", { class: "adm-section-head" }, el("h2", {}, title), action), ...body);

  const usedCats = new Set(activities.map((a) => a.type).filter(Boolean)).size;
  const todo = incompleteItems();
  const recent = [...activities]
    .sort((x, y) => (y.activity_date || "").localeCompare(x.activity_date || "") || y.id - x.id)
    .slice(0, 4);

  return [
    head("ภาพรวม", "สรุปเนื้อหาทั้งหมดบนเว็บ", el("div", { class: "adm-quick" },
      videosError ? null : linkBtn("＋ เพิ่มวิดีโอ", "#/video/new"),
      linkBtn("＋ เพิ่มกิจกรรม", "#/new", "is-primary"))),
    el("div", { class: "adm-stats" },
      stat("#/all", "grid", "กิจกรรม", activities.length.toLocaleString("th-TH"), `ใน ${usedCats} หมวด`),
      stat("#/all", "image", "รูปภาพ", images.length.toLocaleString("th-TH"), "จากทุกกิจกรรม"),
      stat("#/videos", "video", "วิดีโอ", videosError ? "–" : videos.length.toLocaleString("th-TH"), videosError ? "ยังใช้งานไม่ได้" : "Instagram / TikTok")),
    section("ผู้เข้าชมเว็บ", null, visitsPanel()),
    section(todo.length ? `ต้องตรวจสอบ (${todo.length})` : "ต้องตรวจสอบ", null,
      todo.length
        ? el("ul", { class: "adm-todo" }, todo.map((t) => el("li", {},
            el("a", { href: t.href }, icon("alert"),
              el("span", {}, el("strong", {}, t.title), el("small", {}, t.note)), icon("right")))))
        : el("p", { class: "adm-todo-ok" }, "✓ ข้อมูลครบทุกรายการ")),
    section("กิจกรรมล่าสุด", el("a", { href: "#/all", class: "adm-more-link" }, "ดูทั้งหมด"),
      recent.length ? el("div", { class: "adm-cards adm-recent" }, recent.map(actCard)) : el("p", { class: "adm-empty" }, "ยังไม่มีกิจกรรม")),
  ];
}

let search = "";   // คำค้นหากิจกรรม (จำไว้ตอนกลับมาหน้ารายการ)

function renderCategory(type) {
  const acts = actsOfType(type);
  const photoCount = acts.reduce((n, a) => n + imagesOf(a.id).length, 0);
  const add = linkBtn("＋ เพิ่มกิจกรรม", `#/new${type && type !== NO_TYPE ? "/" + enc(type) : ""}`, "is-primary");
  if (!acts.length) return [head(catLabel(type)), emptyBox("ยังไม่มีกิจกรรมในหมวดนี้", add)];

  // การ์ด + ปุ่มเลื่อนลำดับ (ซ่อนปุ่มตอนค้นหา เพราะการ์ดข้างๆ ถูกซ่อนอยู่)
  const movable = (a, idx) => {
    const tools = el("div", { class: "adm-tools" },
      iconBtn("left", "เลื่อนไปก่อน", () => moveActivity(type, idx, -1), { disabled: idx === 0 }),
      iconBtn("right", "เลื่อนไปหลัง", () => moveActivity(type, idx, 1), { disabled: idx === acts.length - 1 }));
    return { tools, node: el("li", { class: "adm-card" }, el("a", { href: `#/act/${a.id}` }, actCardBody(a)), tools) };
  };
  const cards = acts.map((a, idx) => ({ ...movable(a, idx), text: `${a.title || ""} ${a.description || ""}`.toLowerCase() }));
  const none = el("p", { class: "adm-hint", role: "status" });
  const filter = () => {
    const q = search.trim().toLowerCase();
    let shown = 0;
    cards.forEach((c) => { c.node.hidden = !c.text.includes(q); c.tools.hidden = !!q; if (!c.node.hidden) shown++; });
    none.textContent = shown ? "" : `ไม่พบกิจกรรมที่ตรงกับ “${search.trim()}”`;
  };
  filter();
  return [
    head(catLabel(type), `${acts.length} กิจกรรม · ${photoCount} รูป · เว็บแสดงตามลำดับนี้ ใช้ลูกศรเพื่อเลื่อน`, add),
    el("input", { type: "search", class: "adm-search", placeholder: "ค้นหากิจกรรม", "aria-label": "ค้นหากิจกรรม",
      value: search, oninput: (e) => { search = e.target.value; filter(); } }),
    none,
    el("ul", { class: "adm-cards" }, cards.map((c) => c.node)),
  ];
}

const actCard = (a) => el("a", { href: `#/act/${a.id}`, class: "adm-card" }, actCardBody(a));

function actCardBody(a) {
  return [
    el("div", { class: "adm-thumb" }, a.cover_path ? el("img", { src: sbUrl(a.cover_path), alt: "", loading: "lazy" }) : noCover(),
      isDraft(a) ? el("span", { class: "adm-badge is-warn" }, "ฉบับร่าง") : null),
    el("div", { class: "adm-card-body" },
      el("strong", {}, a.title || "(ไม่มีชื่อ)"),
      el("span", {}, `${showDate(a.activity_date)} · ${imagesOf(a.id).length} รูป`)),
  ];
}

// ช่องฟอร์มกิจกรรม (ใช้ทั้งหน้าเพิ่มใหม่และแท็บข้อมูล) — ชื่อช่องตรงกับ formValues()
function activityFields(a = {}) {
  return [
    el("label", {}, "ชื่อกิจกรรม", el("input", { name: "title", value: a.title || "", required: true })),
    el("label", {}, "คำอธิบาย", el("textarea", { name: "description", rows: 4 }, a.description || "")),
    el("div", { class: "adm-form-row" },
      el("label", {}, "วันที่", el("input", { type: "date", name: "activity_date", value: a.activity_date || "" })),
      el("label", {}, "หมวด",
        el("input", { name: "type", value: a.type || "", list: "type-options", placeholder: "เช่น portrait" }),
        el("small", {}, "เลือกจากรายการ รูปจะขึ้นในอัลบั้มนั้นบนเว็บ"))),
  ];
}

// แถบปุ่มท้ายฟอร์ม (ติดขอบล่างจอ ไม่ต้องเลื่อนหา)
const formActions = (label, cancelHref) => el("div", { class: "adm-actions" },
  el("button", { type: "submit", class: "adm-btn is-primary" }, label),
  cancelHref ? linkBtn("ยกเลิก", cancelHref) : null);

const dangerZone = (msg, label, onclick) => el("div", { class: "adm-danger-zone" }, el("p", {}, msg), button(label, onclick, "is-danger"));

function renderNew(type) {
  const back = catHref(type);
  const form = el("form", { class: "adm-form adm-panel", onsubmit: (e) => { e.preventDefault(); createActivity(form); } },
    ...activityFields({ type }), formActions("สร้างแล้วไปเพิ่มรูป", back));
  return [backLink(back, catLabel(type)), head("เพิ่มกิจกรรม", draftsReady
    ? "กรอกข้อมูลก่อน แล้วอัปโหลดรูปในหน้าถัดไป กิจกรรมจะเป็นฉบับร่างจนกว่าจะกดเผยแพร่"
    : "กรอกข้อมูลก่อน แล้วอัปโหลดรูปในหน้าถัดไป"), form];
}

function renderActivity(a, tab) {
  const imgs = imagesOf(a.id);
  const tabLink = (key, label) =>
    el("a", { href: `#/act/${a.id}${key === "info" ? "/info" : ""}`, class: "adm-tab" + (tab === key ? " is-active" : ""),
      "aria-current": tab === key ? "page" : null }, label);

  return [
    backLink(catHref(typeKey(a)), catLabel(typeKey(a))),
    head(a.title || "(ไม่มีชื่อ)", showDate(a.activity_date) + (isDraft(a) ? " · ฉบับร่าง ยังไม่แสดงบนเว็บ" : ""),
      !draftsReady ? null : isDraft(a)
        ? button("เผยแพร่", () => setPublished(a, true), "is-primary")
        : button("ซ่อนจากเว็บ", () => setPublished(a, false))),
    el("nav", { class: "adm-tabs", "aria-label": "ส่วนของกิจกรรม" },
      tabLink("photos", `รูป (${imgs.length})`), tabLink("info", "ข้อมูล")),
    ...(tab === "info"
      ? [infoPanel(a), dangerZone(`ลบกิจกรรมนี้และรูปทั้งหมด ${imgs.length} รูป ย้อนกลับไม่ได้`, "ลบกิจกรรม", () => deleteActivity(a))]
      : photosPanel(a, imgs)),
  ];
}

function infoPanel(a) {
  const form = el("form", { class: "adm-form adm-panel", onsubmit: (e) => { e.preventDefault(); saveActivity(a.id, form); } },
    ...activityFields(a), formActions("บันทึก"));
  return form;
}

function photosPanel(a, imgs) {
  const fileInput = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true,
    onchange: (e) => { uploadImages(a, [...e.target.files]); e.target.value = ""; } });

  const drop = el("div", { class: "adm-drop", tabindex: 0, role: "button",
      onclick: () => fileInput.click(),
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } },
      ondragover: (e) => { e.preventDefault(); drop.classList.add("is-over"); },
      ondragleave: () => drop.classList.remove("is-over"),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove("is-over"); uploadImages(a, [...e.dataTransfer.files]); } },
    icon("upload"),
    el("strong", {}, "เพิ่มรูป"),
    el("span", {}, "ลากมาวางหรือกดเพื่อเลือก ได้หลายรูป ระบบย่อขนาดให้เอง"),
    fileInput);

  // ปกที่ไม่ได้อยู่ในรายการรูป (เช่นตั้งเป็น URL ไว้เอง)
  const coverOutside = a.cover_path && !imgs.some((i) => i.images_path === a.cover_path)
    ? el("div", { class: "adm-cover-only" },
        el("img", { src: sbUrl(a.cover_path), alt: "", loading: "lazy" }),
        el("span", {}, `รูปปก: ${fileLabel(a.cover_path)} (ไม่อยู่ในรายการด้านล่าง)`))
    : null;

  const grid = el("ul", { class: "adm-photos" },
    imgs.map((img, idx) => {
      const isCover = img.images_path === a.cover_path;
      return el("li", { class: "adm-photo" + (isCover ? " is-cover" : "") },
        el("div", { class: "adm-photo-img" },
          el("img", { src: sbUrl(img.images_path), alt: fileLabel(img.images_path), title: fileLabel(img.images_path), loading: "lazy" }),
          isCover ? el("span", { class: "adm-badge" }, "รูปปก") : null),
        el("div", { class: "adm-tools" },
          iconBtn("left", "เลื่อนไปก่อน", () => moveImage(a.id, idx, -1), { disabled: idx === 0 }),
          iconBtn("right", "เลื่อนไปหลัง", () => moveImage(a.id, idx, 1), { disabled: idx === imgs.length - 1 }),
          isCover ? null : button("ตั้งเป็นปก", () => setCover(a, img.images_path), "is-small"),
          iconBtn("trash", "ลบรูป", () => deleteImage(img), { cls: "is-danger" })));
    }));

  return [
    coverOutside,
    drop,
    el("p", { class: "adm-hint" }, imgs.length
      ? "เว็บแสดงรูปตามลำดับนี้ ใช้ลูกศรเพื่อเลื่อน"
      : "ยังไม่มีรูป รูปแรกที่อัปโหลดจะเป็นรูปปก"),
    imgs.length ? grid : null,
  ].filter(Boolean);
}

/* ---------- Actions ---------- */
let busy = false;
async function run(label, fn) {
  if (busy) return toast("กำลังทำงานอยู่ รอสักครู่…");
  busy = true;
  document.body.classList.add("is-busy");
  toast(label + "…", true);
  try {
    const warning = await fn();   // งานสำเร็จแต่มีเรื่องต้องแจ้ง → fn คืนข้อความ
    if (warning) toast(`${label} เสร็จแล้ว ${warning}`, false, true);
    else toast(label + " เสร็จแล้ว ✓");
  } catch (err) {
    console.error(err);
    toast(`ผิดพลาด: ${err.message}`, false, true);
  } finally {
    busy = false;
    document.body.classList.remove("is-busy");
  }
}

function formValues(form) {
  const v = Object.fromEntries(new FormData(form));
  return {
    title: v.title.trim(),
    description: v.description.trim(),
    activity_date: v.activity_date || null,
    type: v.type.trim() || null,
  };
}

const createActivity = (form) => run("เพิ่มกิจกรรม", async () => {
  const [row] = await rest("activities", "", { method: "POST", body: {
    ...formValues(form),
    sort_order: Math.min(1, ...activities.map((a) => a.sort_order || 0)) - 1,   // กิจกรรมใหม่ขึ้นก่อน
    ...(draftsReady ? { is_published: false } : {}),
  } });
  activities.push(row);
  sortActivities();
  go(`#/act/${row.id}`);   // ไปหน้ากิจกรรมใหม่ เพื่ออัปโหลดรูปต่อ
});

const saveActivity = (id, form) => run("บันทึกข้อมูล", async () => {
  const [row] = await restChange("activities", `id=eq.${id}`, { method: "PATCH", body: formValues(form) });
  Object.assign(activities.find((a) => a.id === id), row);
  sortActivities();
  render();
});

const setPublished = (a, on) => {
  if (!confirmLeave()) return;   // หน้าจะวาดใหม่ → เตือนถ้าแท็บข้อมูลยังไม่ได้บันทึก
  if (on && !imagesOf(a.id).length && !confirm("กิจกรรมนี้ยังไม่มีรูป เผยแพร่เลยไหม?")) return;
  return run(on ? "เผยแพร่" : "ซ่อนจากเว็บ", async () => {
    const [row] = await restChange("activities", `id=eq.${a.id}`, { method: "PATCH", body: { is_published: on } });
    Object.assign(a, row);
    render();
  });
};

// สลับกับกิจกรรมข้างๆ ในหมวดที่ดูอยู่ แล้วให้เลขลำดับทั้งหมดเป็น 1..n (บันทึกเฉพาะแถวที่เปลี่ยน)
const moveActivity = (type, idx, dir) => run("เรียงกิจกรรม", async () => {
  const shown = actsOfType(type);
  const list = [...activities];
  const from = list.indexOf(shown[idx]);
  const to = list.indexOf(shown[idx + dir]);
  [list[from], list[to]] = [list[to], list[from]];
  const changed = list.map((a, i) => ({ a, order: i + 1 })).filter(({ a, order }) => a.sort_order !== order);
  await Promise.all(changed.map(({ a, order }) =>
    restChange("activities", `id=eq.${a.id}`, { method: "PATCH", body: { sort_order: order } })
      .then(() => (a.sort_order = order))
  ));
  sortActivities();
  render();
});

const deleteActivity = (a) => {
  const imgs = imagesOf(a.id);
  if (!confirm(`ลบกิจกรรม “${a.title}” และรูปทั้งหมด ${imgs.length} รูป?\nย้อนกลับไม่ได้`)) return;
  return run("ลบกิจกรรม", async () => {
    // ลบแถวรูปก่อน (foreign key) แล้วค่อยลบกิจกรรม
    if (imgs.length) await restChange("activities_images", `activities_id=eq.${a.id}`, { method: "DELETE" });
    await restChange("activities", `id=eq.${a.id}`, { method: "DELETE" });
    const files = new Set([a.cover_path, ...imgs.map((i) => i.images_path)].filter(Boolean));
    activities = activities.filter((x) => x.id !== a.id);
    images = images.filter((i) => i.activities_id !== a.id);
    const warning = await deleteUnusedFiles(files);
    go(catHref(typeKey(a)));
    return warning;
  });
};

const uploadImages = (a, files) => {
  files = files.filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
  if (!files.length) return;
  return run(`อัปโหลด ${files.length} รูป`, async () => {
    let order = Math.max(0, ...imagesOf(a.id).map((i) => i.sort_order || 0));
    for (const [n, file] of files.entries()) {
      toast(`กำลังอัปโหลด ${n + 1}/${files.length}: ${file.name}`, true);
      const blob = await resizeImage(file);
      const name = newFileName();
      await uploadFile(name, blob);
      try {
        const [row] = await rest("activities_images", "", {
          method: "POST",
          body: { activities_id: a.id, images_path: name, sort_order: ++order },
        });
        images.push(row);
      } catch (err) {
        await deleteFile(name).catch(() => {});   // บันทึกแถวไม่ได้ → ลบไฟล์ที่เพิ่งอัป ไม่ให้ค้าง
        throw err;
      }
      // ยังไม่มีปก → ใช้รูปแรกที่อัปเป็นปก
      if (!a.cover_path) {
        const [act] = await restChange("activities", `id=eq.${a.id}`, { method: "PATCH", body: { cover_path: name } });
        Object.assign(a, act);
      }
      if (!currentForm()) render();   // ระหว่างอัปไปเปิดฟอร์มอื่นไว้ → ไม่วาดทับสิ่งที่กำลังพิมพ์
    }
  });
};

const deleteImage = (img) => {
  const a = activities.find((x) => x.id === img.activities_id);
  const others = imagesOf(img.activities_id).filter((i) => i.id !== img.id);
  // เป็นรูปปก (และไม่มีแถวอื่นในกิจกรรมนี้ที่ใช้ไฟล์เดียวกัน) → ต้องเปลี่ยนปกด้วย
  const losesCover = a?.cover_path === img.images_path && !others.some((i) => i.images_path === img.images_path);
  const nextCover = others[0]?.images_path || null;
  const note = !losesCover ? "" : nextCover
    ? "\nรูปนี้เป็นรูปปก ระบบจะใช้รูปถัดไปเป็นปกแทน"
    : "\nรูปนี้เป็นรูปปก กิจกรรมนี้จะไม่มีรูปปก";
  if (!confirm(`ลบรูป ${img.images_path}?${note}`)) return;
  return run("ลบรูป", async () => {
    // เปลี่ยนปกให้สำเร็จก่อน แล้วค่อยลบรูป
    if (losesCover) {
      const [row] = await restChange("activities", `id=eq.${a.id}`, { method: "PATCH", body: { cover_path: nextCover } });
      Object.assign(a, row);
      render();
    }
    await restChange("activities_images", `id=eq.${img.id}`, { method: "DELETE" });
    images = images.filter((i) => i.id !== img.id);
    render();
    return deleteUnusedFiles([img.images_path]);
  });
};

const moveImage = (actId, idx, dir) => run("เรียงรูป", async () => {
  const imgs = imagesOf(actId);
  [imgs[idx], imgs[idx + dir]] = [imgs[idx + dir], imgs[idx]];
  // ให้เลขลำดับเป็น 1..n ใหม่ แล้วบันทึกเฉพาะแถวที่เปลี่ยน
  const changed = imgs.map((img, i) => ({ img, order: i + 1 })).filter(({ img, order }) => img.sort_order !== order);
  await Promise.all(changed.map(({ img, order }) =>
    restChange("activities_images", `id=eq.${img.id}`, { method: "PATCH", body: { sort_order: order } })
      .then(() => (img.sort_order = order))
  ));
  images.sort((x, y) => (x.sort_order - y.sort_order) || (x.id - y.id));
  render();
});

const setCover = (a, path) => run("ตั้งรูปปก", async () => {
  const [row] = await restChange("activities", `id=eq.${a.id}`, { method: "PATCH", body: { cover_path: path } });
  Object.assign(a, row);
  render();
});

/* ---------- วิดีโอ ---------- */
// ตรวจลิงก์: videoEmbed() มาจาก js/supabase.js (ตัวเดียวกับที่หน้าเว็บใช้)
function checkVideoUrl(raw) {
  const url = String(raw || "").trim();
  if (!url) return { ok: false, level: "", msg: "" };
  let u;
  try { u = new URL(url); } catch { u = null; }
  if (!u || u.protocol !== "https:") return { ok: false, level: "bad", msg: "✗ ลิงก์ต้องขึ้นต้นด้วย https://" };
  const host = u.hostname.replace(/^www\./, "");
  const isOf = (d) => host === d || host.endsWith("." + d);
  const platform = isOf("instagram.com") ? "Instagram" : isOf("tiktok.com") ? "TikTok"
    : isOf("youtube.com") || host === "youtu.be" ? "YouTube" : isOf("facebook.com") || host === "fb.watch" ? "Facebook" : "";
  if (videoEmbed(url)) return { ok: true, plays: true, platform, level: "ok", msg: `✓ เล่นในหน้าเว็บได้ (${platform})` };
  const hint = platform === "TikTok" ? "เปิดลิงก์ในเบราว์เซอร์ แล้วคัดลอกลิงก์เต็มที่มี /video/ตัวเลข"
    : platform === "Instagram" ? "ใช้ลิงก์ของรีลหรือโพสต์ (/reel/... หรือ /p/...)"
    : "เล่นในเว็บได้เฉพาะ Instagram และ TikTok";
  return { ok: true, plays: false, platform, level: "warn", msg: `⚠ บันทึกได้ แต่กดแล้วจะเปิดไปเว็บต้นทาง — ${hint}` };
}

const videoTitle = (v) => v.title_th || v.title_en || "(ไม่มีชื่อ)";

function renderVideosError() {
  const missing = videosError.includes("→ 404");
  return [head("วิดีโอ"), emptyBox(missing
    ? "ยังไม่มีตาราง videos — รันไฟล์ supabase/videos.sql ใน Supabase → SQL Editor ก่อน แล้วกดลองใหม่"
    : `โหลดวิดีโอไม่สำเร็จ: ${videosError}`, button("ลองใหม่", reload, "is-primary"))];
}

function renderVideoList() {
  if (videosError) return renderVideosError();
  const add = linkBtn("＋ เพิ่มวิดีโอ", "#/video/new", "is-primary");
  if (!videos.length) return [head("วิดีโอ"), emptyBox("ยังไม่มีวิดีโอ ส่วนวิดีโอบนเว็บจะถูกซ่อนไว้จนกว่าจะเพิ่ม", add)];
  return [
    head("วิดีโอ", "เว็บแสดงวิดีโอตามลำดับนี้ ใช้ลูกศรเพื่อเลื่อน", add),
    el("ul", { class: "adm-cards adm-videos" }, videos.map((v, idx) => el("li", { class: "adm-card" },
      el("a", { href: `#/video/${v.id}` },
        el("div", { class: "adm-thumb is-tall" },
          v.cover_path ? el("img", { src: sbUrl(v.cover_path), alt: "", loading: "lazy" }) : noCover(),
          checkVideoUrl(v.url).plays ? null : el("span", { class: "adm-badge is-warn" }, "เล่นในเว็บไม่ได้")),
        el("div", { class: "adm-card-body" }, el("strong", {}, videoTitle(v)), el("span", {}, v.platform || "ไม่ระบุแพลตฟอร์ม"))),
      el("div", { class: "adm-tools" },
        iconBtn("left", "เลื่อนไปก่อน", () => moveVideo(idx, -1), { disabled: idx === 0 }),
        iconBtn("right", "เลื่อนไปหลัง", () => moveVideo(idx, 1), { disabled: idx === videos.length - 1 }),
        linkBtn("แก้ไข", `#/video/${v.id}`, "is-small"),
        iconBtn("trash", "ลบวิดีโอ", () => deleteVideo(v), { cls: "is-danger" })))))];
}

function renderVideoPage(id) {
  if (videosError) return renderVideosError();
  const v = id === null ? {} : videos.find((x) => x.id === id);
  if (!v) {
    return [emptyBox(`ไม่พบวิดีโอ #${id} (อาจถูกลบไปแล้ว)`, linkBtn("กลับไปหน้าวิดีโอ", "#/videos", "is-primary"))];
  }
  const isNew = id === null;

  const status = el("p", { class: "adm-url-status", role: "status" });
  const showStatus = (value) => {
    const c = checkVideoUrl(value);
    status.textContent = c.msg;
    status.className = "adm-url-status" + (c.level ? ` is-${c.level}` : "");
  };
  showStatus(v.url);

  const preview = el("img", { class: "adm-cover-preview", alt: "ตัวอย่างรูปปก", hidden: !v.cover_path, src: v.cover_path ? sbUrl(v.cover_path) : null });
  let blobUrl = "";
  const refreshPreview = () => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    const file = coverInput.files[0];
    blobUrl = file ? URL.createObjectURL(file) : "";
    const src = blobUrl || (v.cover_path && !removeCover?.checked ? sbUrl(v.cover_path) : "");
    preview.hidden = !src;
    pickEmpty.hidden = !!src;
    if (src) preview.src = src;
  };
  const pickEmpty = el("span", { class: "adm-no-cover", hidden: !!v.cover_path }, icon("upload"), "กดเพื่อเลือกรูปปก");
  const coverInput = el("input", { type: "file", name: "cover", accept: "image/*", "aria-label": "เลือกรูปปก",
    onchange: () => { if (removeCover && coverInput.files.length) removeCover.checked = false; refreshPreview(); } });
  const removeCover = v.cover_path
    ? el("input", { type: "checkbox", name: "remove_cover", onchange: () => { if (removeCover.checked) coverInput.value = ""; refreshPreview(); } })
    : null;

  const form = el("form", { class: "adm-form adm-panel", onsubmit: (e) => { e.preventDefault(); saveVideo(isNew ? null : v, form); } },
    el("div", { class: "adm-split" },
      el("div", { class: "adm-cover-pick" },
        el("span", { class: "adm-label" }, "รูปปก (แนวตั้ง 9:16)"),
        el("label", { class: "adm-pick" }, preview, pickEmpty, coverInput),
        removeCover ? el("label", { class: "adm-check" }, removeCover, "เอารูปปกออก") : null),
      el("div", { class: "adm-fields" },
        el("label", {}, "ลิงก์คลิป", el("input", { type: "url", name: "url", value: v.url || "", required: true,
          placeholder: "https://www.instagram.com/reel/...", oninput: (e) => showStatus(e.target.value) })),
        status,
        el("label", {}, "ชื่อ", el("input", { name: "title_th", value: v.title_th || "", required: true })),
        el("label", {}, "คำอธิบาย", el("textarea", { name: "description_th", rows: 3 }, v.description_th || "")),
        // ช่องที่ไม่บังคับ พับไว้ให้ฟอร์มสั้น (เปิดให้เองถ้ามีข้อความภาษาอังกฤษอยู่แล้ว)
        el("details", { class: "adm-more", open: !!(v.title_en || v.description_en) },
          el("summary", {}, "ภาษาอังกฤษและแพลตฟอร์ม (ไม่บังคับ)"),
          el("label", {}, "ชื่อภาษาอังกฤษ", el("input", { name: "title_en", value: v.title_en || "" }),
            el("small", {}, "เว้นว่างไว้ เว็บจะใช้ภาษาไทยแทน")),
          el("label", {}, "คำอธิบายภาษาอังกฤษ", el("textarea", { name: "description_en", rows: 3 }, v.description_en || "")),
          el("label", {}, "แพลตฟอร์ม", el("input", { name: "platform", value: v.platform || "", list: "platform-options" }),
            el("small", {}, "เว้นว่างไว้ ระบบจะใส่ให้ตามลิงก์"))))),
    formActions(isNew ? "เพิ่มวิดีโอ" : "บันทึก", "#/videos"));

  return [
    backLink("#/videos", "วิดีโอ"),
    head(isNew ? "เพิ่มวิดีโอ" : videoTitle(v)),
    form,
    isNew ? null : dangerZone("ลบวิดีโอนี้ออกจากเว็บ คลิปใน IG / TikTok ไม่ถูกลบ", "ลบวิดีโอ", () => deleteVideo(v)),
  ];
}

// v = null → เพิ่มใหม่
const saveVideo = (v, form) => run(v ? "บันทึกวิดีโอ" : "เพิ่มวิดีโอ", async () => {
  const f = Object.fromEntries(new FormData(form));
  const check = checkVideoUrl(f.url);
  if (!check.ok) throw new Error(check.msg || "กรุณาใส่ลิงก์คลิป");
  const body = {
    url: f.url.trim(),
    platform: f.platform.trim() || check.platform || "",
    title_th: f.title_th.trim(),
    title_en: f.title_en.trim(),
    description_th: f.description_th.trim(),
    description_en: f.description_en.trim(),
  };
  const oldCover = v?.cover_path || null;
  let newCover = null;
  if (f.cover?.size) {
    const blob = await resizeImage(f.cover);
    newCover = newFileName();
    await uploadFile(newCover, blob);
    body.cover_path = newCover;
  } else if (f.remove_cover) body.cover_path = null;

  try {
    if (v) {
      const [row] = await restChange("videos", `id=eq.${v.id}`, { method: "PATCH", body });
      Object.assign(v, row);
    } else {
      body.sort_order = Math.max(0, ...videos.map((x) => x.sort_order || 0)) + 1;   // ต่อท้าย
      const [row] = await rest("videos", "", { method: "POST", body });
      videos.push(row);
    }
  } catch (err) {
    if (newCover) await deleteFile(newCover).catch(() => {});   // บันทึกแถวไม่ได้ → ลบไฟล์ที่เพิ่งอัป ไม่ให้ค้าง
    throw err;
  }
  go("#/videos");
  // เปลี่ยน / เอาปกออก → ลบไฟล์ปกเดิมถ้าไม่มีใครใช้แล้ว
  if (oldCover && "cover_path" in body) return deleteUnusedFiles([oldCover]);
});

const deleteVideo = (v) => {
  if (!confirm(`ลบวิดีโอ “${videoTitle(v)}”?\nย้อนกลับไม่ได้`)) return;
  return run("ลบวิดีโอ", async () => {
    await restChange("videos", `id=eq.${v.id}`, { method: "DELETE" });
    videos = videos.filter((x) => x.id !== v.id);
    go("#/videos");
    if (v.cover_path) return deleteUnusedFiles([v.cover_path]);
  });
};

const moveVideo = (idx, dir) => run("เรียงวิดีโอ", async () => {
  const list = [...videos];
  [list[idx], list[idx + dir]] = [list[idx + dir], list[idx]];
  // ให้เลขลำดับเป็น 1..n ใหม่ แล้วบันทึกเฉพาะแถวที่เปลี่ยน
  const changed = list.map((v, i) => ({ v, order: i + 1 })).filter(({ v, order }) => v.sort_order !== order);
  await Promise.all(changed.map(({ v, order }) =>
    restChange("videos", `id=eq.${v.id}`, { method: "PATCH", body: { sort_order: order } })
      .then(() => (v.sort_order = order))
  ));
  videos.sort((x, y) => (x.sort_order - y.sort_order) || (x.id - y.id));
  render();
});

/* ---------- บัญชี: เปลี่ยนรหัสผ่าน ---------- */
function renderAccount() {
  const field = (label, name, autocomplete, min) => el("label", {}, label,
    el("input", { type: "password", name, autocomplete, required: true, minlength: min }));
  const form = el("form", { class: "adm-form adm-panel", onsubmit: (e) => { e.preventDefault(); changePassword(form); } },
    field("รหัสผ่านปัจจุบัน", "current", "current-password"),
    field(`รหัสผ่านใหม่ (อย่างน้อย ${MIN_PASSWORD} ตัวอักษร)`, "password", "new-password", MIN_PASSWORD),
    field("พิมพ์รหัสผ่านใหม่อีกครั้ง", "confirm", "new-password", MIN_PASSWORD),
    formActions("เปลี่ยนรหัสผ่าน", "#/"));
  return [head("เปลี่ยนรหัสผ่าน", session?.email), form];
}

const changePassword = (form) => run("เปลี่ยนรหัสผ่าน", async () => {
  const f = Object.fromEntries(new FormData(form));
  checkNewPassword(f.password, f.confirm);
  // login ซ้ำด้วยรหัสเดิม เพื่อยืนยันว่าเป็นเจ้าของบัญชีจริง
  try {
    await authRequest("password", { email: session.email, password: f.current });
  } catch (err) {
    throw new Error(/invalid login/i.test(err.message) ? "รหัสผ่านปัจจุบันไม่ถูกต้อง" : err.message);
  }
  await updatePassword(session.access_token, f.password);
  go("#/");
});

/* ---------- UI ---------- */
let toastTimer;
function toast(msg, sticky = false, isError = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.toggle("is-error", isError);
  t.hidden = false;
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => (t.hidden = true), isError ? 8000 : 2500);
}

// มาจากลิงก์ในอีเมลลืมรหัสผ่าน: Supabase แนบ token (หรือ error) มาหลัง # → อ่านแล้วลบออกจาก URL ทันที
let recovery = null;   // { access_token, refresh_token, expires_in }
function readRecoveryLink() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (!p.has("access_token") && !p.has("error")) return "";
  history.replaceState(null, "", location.pathname + location.search);
  if (p.get("type") === "recovery" && p.get("access_token")) {
    recovery = { access_token: p.get("access_token"), refresh_token: p.get("refresh_token"), expires_in: Number(p.get("expires_in")) || 3600 };
    return "";
  }
  return "ลิงก์ตั้งรหัสผ่านหมดอายุหรือถูกใช้ไปแล้ว กด “ลืมรหัสผ่าน?” เพื่อขอลิงก์ใหม่";
}

function showLogin() {
  formSnapshot = null;
  $("#dash-view").hidden = true;
  $("#login-view").hidden = false;
  $("#login-form").hidden = !!recovery;
  $("#reset-form").hidden = !recovery;
}

async function showDashboard() {
  $("#login-view").hidden = true;
  $("#dash-view").hidden = false;
  $("#adm-user").textContent = session.email;
  localStorage.setItem(OWNER_KEY, "1");   // เครื่องนี้เป็นของเจ้าของเว็บ → หน้าเว็บไม่นับยอด
  await reload();
}

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { email, password } = Object.fromEntries(new FormData(e.target));
  const errBox = $("#login-error");
  errBox.textContent = "";
  try {
    await authRequest("password", { email, password });
    e.target.reset();
    showDashboard();
  } catch (err) {
    errBox.textContent = "เข้าสู่ระบบไม่สำเร็จ: " + err.message;
  }
});

$("#forgot-btn").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  const input = $("#login-form").elements.email;
  const errBox = $("#login-error");
  const note = $("#login-note");
  errBox.textContent = note.textContent = "";
  if (!input.value.trim() || !input.checkValidity()) {
    errBox.textContent = "กรอกอีเมลในช่องด้านบนก่อน แล้วกด “ลืมรหัสผ่าน?” อีกครั้ง";
    return input.focus();
  }
  btn.disabled = true;
  try {
    await sendRecovery(input.value.trim());
    note.textContent = "ถ้าอีเมลนี้มีบัญชีอยู่ จะได้รับลิงก์ตั้งรหัสผ่านใหม่ (ดูในอีเมลขยะด้วย)";
    setTimeout(() => (btn.disabled = false), 60_000);   // Supabase ให้ขอได้ทุก 60 วินาที
  } catch (err) {
    errBox.textContent = err.message;
    btn.disabled = false;
  }
});

$("#reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const f = Object.fromEntries(new FormData(form));
  const errBox = $("#reset-error");
  errBox.textContent = "";
  try {
    checkNewPassword(f.password, f.confirm);
    const user = await updatePassword(recovery.access_token, f.password);
    saveSession({ ...recovery, user });
    recovery = null;
    form.reset();
    showDashboard();
  } catch (err) {
    errBox.textContent = err.message;
  }
});

$("#logout-btn").addEventListener("click", async () => {
  if (busy && !confirm("ระบบกำลังทำงานอยู่ (เช่น อัปโหลดรูป)\nออกจากระบบตอนนี้งานจะไม่เสร็จ ออกเลยไหม?")) return;
  if (!confirmLeave()) return;
  try {
    await fetch(`${URL_SUPABASE}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: ANNON_API_KEY, Authorization: `Bearer ${session?.access_token}` },
    });
  } catch {}
  clearSession();
  showLogin();
});

// เปลี่ยนเมนู / แท็บ → วาดหน้าใหม่ตาม hash
window.addEventListener("hashchange", (e) => {
  if (!session) return;
  // ยังไม่ได้บันทึกและเลือกอยู่ต่อ → คืน URL เดิม ไม่วาดหน้าใหม่ ข้อมูลในฟอร์มจึงอยู่ครบ
  if (!confirmLeave()) return history.replaceState(null, "", e.oldURL);
  render();
  window.scrollTo(0, 0);
});

// ปิด / รีเฟรชหน้า ตอนฟอร์มยังไม่บันทึก หรือกำลังอัปโหลด / บันทึกอยู่ → ให้เบราว์เซอร์ถามก่อน
window.addEventListener("beforeunload", (e) => {
  if (!formDirty() && !(busy && loadState !== "loading")) return;
  e.preventDefault();
  e.returnValue = "";
});

// เริ่มต้น: มี session เดิม → เข้า dashboard เลย
try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { session = null; }
const linkError = readRecoveryLink();
if (recovery) {
  clearSession();   // ตั้งรหัสใหม่ก่อน แล้วค่อยเข้า dashboard ด้วยบัญชีจากลิงก์
  showLogin();
} else if (session) showDashboard();
else {
  showLogin();
  $("#login-error").textContent = linkError;
}
