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

async function loadAll() {
  loadState = "loading";
  render();
  try {
    [activities, images] = await Promise.all([
      rest("activities", "select=*&order=sort_order.asc,activity_date.desc"),
      rest("activities_images", "select=*&order=sort_order.asc,id.asc"),
      loadVideos(),
    ]);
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
   #/                 กิจกรรมทั้งหมด
   #/cat/<type>       กิจกรรมในหมวด (#/cat/_none = ไม่มีหมวด)
   #/new[/<type>]     ฟอร์มเพิ่มกิจกรรม (ใส่หมวดให้ล่วงหน้าได้)
   #/act/<id>[/info]  กิจกรรม: แท็บรูป / แท็บข้อมูล
   #/videos           วิดีโอทั้งหมด
   #/video/new        ฟอร์มเพิ่มวิดีโอ
   #/video/<id>       แก้วิดีโอ */
const NO_TYPE = "_none";
// ไปยัง route ที่กำหนด (ถ้าอยู่ที่ route นั้นแล้ว hashchange ไม่ยิง → วาดใหม่เอง)
const go = (hash) => (location.hash === hash ? render() : (location.hash = hash));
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
  return { view: "cat", type: "" };
}

const catHref = (type) => (type ? `#/cat/${enc(type)}` : "#/");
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

function render() {
  const route = parseRoute();
  document.body.dataset.view = route.view;   // ให้ CSS รู้ว่าอยู่หน้าไหน (เช่น ซ่อนปุ่มลอยบนมือถือ)
  renderNav(route);
  renderTypeOptions();
  let view;
  if (loadState === "loading" || loadState === "idle") view = [el("p", { class: "adm-empty" }, "กำลังโหลดข้อมูล…")];
  else if (loadState === "error") view = renderLoadError();
  else if (route.view === "new") view = renderNew(route.type);
  else if (route.view === "act") {
    const a = activities.find((x) => x.id === route.id);
    view = a ? renderActivity(a, route.tab) : renderMissing(route.id);
  } else if (route.view === "videos") view = renderVideoList();
  else if (route.view === "video") view = renderVideoPage(route.id);
  else view = renderCategory(route.type);
  $("#adm-content").replaceChildren(...view.filter(Boolean));
}

function renderNav(route) {
  let active = null;
  if (route.view === "cat") active = route.type;
  else if (route.view === "act") {
    const a = activities.find((x) => x.id === route.id);
    if (a) active = typeKey(a);
  }
  const item = (type, label, sub, count) =>
    el("a", { href: catHref(type), class: "adm-cat" + (active === type ? " is-active" : ""), "aria-current": active === type ? "page" : null },
      el("span", {}, label, sub ? el("small", {}, sub) : null),
      el("b", {}, String(count)));

  const untyped = actsOfType(NO_TYPE).length;
  $("#cat-nav").replaceChildren(
    item("", "ทั้งหมด", null, activities.length),
    ...categories().map((c) => item(c.type, c.label, c.label !== c.type ? c.type : null, actsOfType(c.type).length)),
    ...(untyped ? [item(NO_TYPE, "ไม่มีหมวด", null, untyped)] : [])
  );

  const onVideos = route.view === "videos" || route.view === "video";
  $("#content-nav").replaceChildren(
    el("a", { href: "#/videos", class: "adm-cat" + (onVideos ? " is-active" : ""), "aria-current": onVideos ? "page" : null },
      el("span", {}, "วิดีโอ"), el("b", {}, videosError ? "!" : String(videos.length))));

  // ปุ่มเพิ่ม: เปลี่ยนตามส่วนที่เปิดอยู่
  const newBtn = $("#new-btn");
  newBtn.href = onVideos ? "#/video/new" : "#/new";
  newBtn.textContent = onVideos ? "＋ เพิ่มวิดีโอ" : "＋ เพิ่มกิจกรรม";
}

function renderTypeOptions() {
  $("#type-options").replaceChildren(...categories().map((c) => el("option", { value: c.type }, c.label)));
}

const stat = (n, label) => el("div", {}, el("b", {}, String(n)), el("span", {}, label));

function head(crumb, title, stats = []) {
  return el("div", { class: "adm-head" },
    el("div", {}, el("p", { class: "adm-crumb" }, crumb), el("h1", {}, title)),
    stats.length ? el("div", { class: "adm-stats" }, stats) : null);
}

function renderLoadError() {
  return [el("div", { class: "adm-empty-box" },
    el("p", {}, "โหลดข้อมูลไม่สำเร็จ (ดูรายละเอียดที่ข้อความแจ้งเตือนด้านล่าง)"),
    el("button", { type: "button", class: "btn btn-red", onclick: reload }, "ลองใหม่"))];
}

function renderMissing(id) {
  return [el("div", { class: "adm-empty-box" },
    el("p", {}, `ไม่พบกิจกรรม #${id} (อาจถูกลบไปแล้ว)`),
    el("a", { href: "#/", class: "btn btn-red" }, "กลับไปหน้ากิจกรรมทั้งหมด"))];
}

function renderCategory(type) {
  const acts = actsOfType(type);
  const photoCount = acts.reduce((n, a) => n + imagesOf(a.id).length, 0);
  const newHref = `#/new${type && type !== NO_TYPE ? "/" + enc(type) : ""}`;
  const top = head(type && type !== NO_TYPE ? `หมวด · ${type}` : "หมวด", catLabel(type),
    [stat(acts.length, "กิจกรรม"), stat(photoCount, "รูป")]);

  if (!acts.length) {
    return [top, el("div", { class: "adm-empty-box" },
      el("p", {}, "ยังไม่มีกิจกรรมในหมวดนี้"),
      el("a", { href: newHref, class: "btn btn-red" }, "＋ เพิ่มกิจกรรม"))];
  }
  return [top, el("div", { class: "adm-cards" },
    acts.map(actCard),
    el("a", { href: newHref, class: "adm-act-card adm-act-add" }, "＋", el("span", {}, "เพิ่มกิจกรรม")))];
}

function actCard(a) {
  const n = imagesOf(a.id).length;
  return el("a", { href: `#/act/${a.id}`, class: "adm-act-card" },
    el("div", { class: "adm-act-thumb" },
      a.cover_path ? el("img", { src: sbUrl(a.cover_path), alt: "", loading: "lazy" }) : "ยังไม่มีรูปปก",
      a.type ? el("span", { class: "adm-badge" }, a.type) : null),
    el("div", { class: "adm-act-body" },
      el("strong", {}, a.title || "(ไม่มีชื่อ)"),
      el("span", {}, `${a.activity_date || "ไม่ระบุวันที่"} · ${n} รูป`)));
}

// ช่องฟอร์มกิจกรรม (ใช้ทั้งหน้าเพิ่มใหม่และแท็บข้อมูล) — ชื่อช่องตรงกับ formValues()
function activityFields(a = {}) {
  return [
    el("fieldset", {},
      el("legend", {}, "ข้อมูลกิจกรรม"),
      el("label", {}, "ชื่อ", el("input", { name: "title", value: a.title || "", required: true })),
      el("label", {}, "คำอธิบาย", el("textarea", { name: "description", rows: 3 }, a.description || ""))),
    el("fieldset", { class: "adm-form-row" },
      el("legend", {}, "การจัดหมวด"),
      el("label", {}, "วันที่", el("input", { type: "date", name: "activity_date", value: a.activity_date || "" })),
      el("label", {}, "หมวด (type)",
        el("input", { name: "type", value: a.type || "", list: "type-options", placeholder: "เช่น portrait" }),
        el("small", {}, "ตรงกับ type ของอัลบั้มใน data.js")),
      el("label", {}, "ลำดับ (sort_order)",
        el("input", { type: "number", name: "sort_order", value: a.sort_order ?? 0 }),
        el("small", {}, "เลขน้อยแสดงก่อน"))),
  ];
}

function renderNew(type) {
  const back = catHref(type);
  const form = el("form", { class: "adm-form", onsubmit: (e) => { e.preventDefault(); createActivity(form); } },
    ...activityFields({ type }),
    el("div", { class: "adm-actions" },
      el("button", { type: "submit", class: "btn btn-red" }, "สร้างกิจกรรม"),
      el("a", { href: back, class: "btn btn-outline" }, "ยกเลิก")));
  return [
    el("a", { href: back, class: "adm-back" }, `← ${catLabel(type)}`),
    head("กิจกรรมใหม่", "เพิ่มกิจกรรม"),
    el("div", { class: "adm-panel" }, form,
      el("p", { class: "adm-hint" }, "สร้างกิจกรรมก่อน แล้วอัปโหลดรูปได้ในหน้าถัดไป")),
  ];
}

function renderActivity(a, tab) {
  const imgs = imagesOf(a.id);
  const tabLink = (key, label) =>
    el("a", { href: `#/act/${a.id}${key === "info" ? "/info" : ""}`, class: "adm-tab" + (tab === key ? " is-active" : ""),
      "aria-current": tab === key ? "page" : null }, label);

  return [
    el("a", { href: catHref(typeKey(a)), class: "adm-back" }, `← ${catLabel(typeKey(a))}`),
    head(`#${a.id} · ${a.activity_date || "ไม่ระบุวันที่"}${a.type ? " · " + a.type : ""}`, a.title || "(ไม่มีชื่อ)",
      [stat(imgs.length, "รูป")]),
    el("nav", { class: "adm-tabs", "aria-label": "ส่วนของกิจกรรม" },
      tabLink("photos", `รูป (${imgs.length})`), tabLink("info", "ข้อมูล")),
    el("div", { class: "adm-panel" }, tab === "info" ? infoPanel(a) : photosPanel(a, imgs)),
    tab === "info"
      ? el("div", { class: "adm-danger-zone" },
          el("p", {}, `ลบกิจกรรมนี้และรูปทั้งหมด ${imgs.length} รูป — ย้อนกลับไม่ได้`),
          el("button", { type: "button", class: "btn btn-outline adm-danger", onclick: () => deleteActivity(a) }, "ลบกิจกรรม"))
      : null,
  ];
}

function infoPanel(a) {
  const form = el("form", { class: "adm-form", onsubmit: (e) => { e.preventDefault(); saveActivity(a.id, form); } },
    ...activityFields(a),
    el("div", { class: "adm-actions" }, el("button", { type: "submit", class: "btn btn-red" }, "บันทึกข้อมูล")));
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
    el("strong", {}, "＋ ลากรูปมาวาง หรือคลิกเพื่อเลือก"),
    el("span", {}, `เลือกได้หลายรูป · ระบบย่อรูปให้อัตโนมัติ (ด้านยาวไม่เกิน ${MAX_SIDE}px)`),
    fileInput);

  // ปกที่ไม่ได้อยู่ในรายการรูป (เช่นตั้งเป็น URL ไว้เอง)
  const coverOutside = a.cover_path && !imgs.some((i) => i.images_path === a.cover_path)
    ? el("div", { class: "adm-cover-only" },
        el("img", { src: sbUrl(a.cover_path), alt: "", loading: "lazy" }),
        el("span", {}, `รูปปก: ${fileLabel(a.cover_path)} (ไม่ได้อยู่ในรายการรูปด้านล่าง)`))
    : null;

  const grid = el("ul", { class: "adm-photos" },
    imgs.map((img, idx) => {
      const isCover = img.images_path === a.cover_path;
      return el("li", { class: "adm-photo" + (isCover ? " is-cover" : "") },
        el("div", { class: "adm-photo-img" },
          el("img", { src: sbUrl(img.images_path), alt: fileLabel(img.images_path), title: fileLabel(img.images_path), loading: "lazy" }),
          el("span", { class: "adm-photo-no" }, String(idx + 1)),
          isCover ? el("span", { class: "adm-badge" }, "ปก") : null),
        el("div", { class: "adm-photo-btns" },
          el("button", { type: "button", title: "เลื่อนไปก่อน", "aria-label": "เลื่อนไปก่อน", disabled: idx === 0, onclick: () => moveImage(a.id, idx, -1) }, "←"),
          el("button", { type: "button", title: "เลื่อนไปหลัง", "aria-label": "เลื่อนไปหลัง", disabled: idx === imgs.length - 1, onclick: () => moveImage(a.id, idx, 1) }, "→"),
          el("button", { type: "button", disabled: isCover, onclick: () => setCover(a, img.images_path) }, isCover ? "เป็นปกอยู่" : "ตั้งเป็นปก"),
          el("button", { type: "button", class: "adm-danger", onclick: () => deleteImage(img) }, "ลบ")));
    }));

  return [
    coverOutside,
    drop,
    el("p", { class: "adm-hint" }, imgs.length
      ? "ลำดับรูป = ลำดับที่แสดงบนเว็บ · กรอบแดง = รูปปก"
      : "ยังไม่มีรูปในกิจกรรมนี้ — รูปแรกที่อัปโหลดจะถูกตั้งเป็นปกอัตโนมัติ"),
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
    sort_order: Number(v.sort_order) || 0,
  };
}

const createActivity = (form) => run("เพิ่มกิจกรรม", async () => {
  const [row] = await rest("activities", "", { method: "POST", body: formValues(form) });
  activities.push(row);
  go(`#/act/${row.id}`);   // ไปหน้ากิจกรรมใหม่ เพื่ออัปโหลดรูปต่อ
});

const saveActivity = (id, form) => run("บันทึกข้อมูล", async () => {
  const [row] = await restChange("activities", `id=eq.${id}`, { method: "PATCH", body: formValues(form) });
  Object.assign(activities.find((a) => a.id === id), row);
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
      render();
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
  return [head("เนื้อหาอื่น", "วิดีโอ"), el("div", { class: "adm-empty-box" },
    el("p", {}, missing
      ? "ยังไม่มีตาราง videos — รันไฟล์ supabase/videos.sql ใน Supabase → SQL Editor ก่อน แล้วกดลองใหม่"
      : `โหลดวิดีโอไม่สำเร็จ: ${videosError}`),
    el("button", { type: "button", class: "btn btn-red", onclick: reload }, "ลองใหม่"))];
}

function renderVideoList() {
  if (videosError) return renderVideosError();
  const top = head("เนื้อหาอื่น", "วิดีโอ", [stat(videos.length, "วิดีโอ")]);
  if (!videos.length) {
    return [top, el("div", { class: "adm-empty-box" },
      el("p", {}, "ยังไม่มีวิดีโอ — ส่วนวิดีโอบนเว็บจะถูกซ่อนไว้จนกว่าจะเพิ่ม"),
      el("a", { href: "#/video/new", class: "btn btn-red" }, "＋ เพิ่มวิดีโอ"))];
  }
  return [top,
    el("p", { class: "adm-hint" }, "ลำดับในหน้านี้ = ลำดับที่แสดงบนเว็บ"),
    el("ul", { class: "adm-videos" }, videos.map((v, idx) => {
      const plays = checkVideoUrl(v.url).plays;
      return el("li", { class: "adm-video" },
        el("a", { href: `#/video/${v.id}` },
          el("div", { class: "adm-act-thumb" },
            v.cover_path ? el("img", { src: sbUrl(v.cover_path), alt: "", loading: "lazy" }) : "ยังไม่มีรูปปก",
            el("span", { class: "adm-badge" + (plays ? " is-play" : "") }, plays ? "เล่นในเว็บ" : "เปิดเว็บต้นทาง")),
          el("div", { class: "adm-act-body" }, el("strong", {}, videoTitle(v)), el("span", {}, v.platform || "ไม่ระบุแพลตฟอร์ม"))),
        el("div", { class: "adm-photo-btns" },
          el("button", { type: "button", title: "เลื่อนไปก่อน", "aria-label": "เลื่อนไปก่อน", disabled: idx === 0, onclick: () => moveVideo(idx, -1) }, "←"),
          el("button", { type: "button", title: "เลื่อนไปหลัง", "aria-label": "เลื่อนไปหลัง", disabled: idx === videos.length - 1, onclick: () => moveVideo(idx, 1) }, "→"),
          el("button", { type: "button", onclick: () => go(`#/video/${v.id}`) }, "แก้ไข"),
          el("button", { type: "button", class: "adm-danger", onclick: () => deleteVideo(v) }, "ลบ")));
    }))];
}

function renderVideoPage(id) {
  if (videosError) return renderVideosError();
  const v = id === null ? {} : videos.find((x) => x.id === id);
  if (!v) {
    return [el("div", { class: "adm-empty-box" },
      el("p", {}, `ไม่พบวิดีโอ #${id} (อาจถูกลบไปแล้ว)`),
      el("a", { href: "#/videos", class: "btn btn-red" }, "กลับไปหน้าวิดีโอ"))];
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
    if (src) preview.src = src;
  };
  const coverInput = el("input", { type: "file", name: "cover", accept: "image/*",
    onchange: () => { if (removeCover && coverInput.files.length) removeCover.checked = false; refreshPreview(); } });
  const removeCover = v.cover_path
    ? el("input", { type: "checkbox", name: "remove_cover", onchange: () => { if (removeCover.checked) coverInput.value = ""; refreshPreview(); } })
    : null;

  const form = el("form", { class: "adm-form", onsubmit: (e) => { e.preventDefault(); saveVideo(isNew ? null : v, form); } },
    el("fieldset", {},
      el("legend", {}, "ลิงก์"),
      el("label", {}, "ลิงก์คลิป", el("input", { type: "url", name: "url", value: v.url || "", required: true,
        placeholder: "https://www.instagram.com/reel/...", oninput: (e) => showStatus(e.target.value) })),
      status,
      el("label", {}, "แพลตฟอร์ม",
        el("input", { name: "platform", value: v.platform || "", list: "platform-options" }),
        el("small", {}, "เว้นว่างได้ ระบบจะใส่ให้ตามลิงก์"))),
    el("fieldset", {},
      el("legend", {}, "ภาษาไทย"),
      el("label", {}, "ชื่อ", el("input", { name: "title_th", value: v.title_th || "", required: true })),
      el("label", {}, "คำอธิบาย", el("textarea", { name: "description_th", rows: 2 }, v.description_th || ""))),
    el("fieldset", {},
      el("legend", {}, "ภาษาอังกฤษ"),
      el("label", {}, "ชื่อ", el("input", { name: "title_en", value: v.title_en || "" }),
        el("small", {}, "เว้นว่างได้ เว็บจะใช้ภาษาไทยแทน")),
      el("label", {}, "คำอธิบาย", el("textarea", { name: "description_en", rows: 2 }, v.description_en || ""))),
    el("fieldset", {},
      el("legend", {}, "รูปปก"),
      el("div", { class: "adm-cover-edit" }, preview,
        el("div", {},
          el("label", {}, v.cover_path ? "เปลี่ยนรูปปก" : "เลือกรูปปก", coverInput,
            el("small", {}, `แนะนำแนวตั้ง 9:16 · ระบบย่อรูปให้อัตโนมัติ (ด้านยาวไม่เกิน ${MAX_SIDE}px)`)),
          removeCover ? el("label", { class: "adm-check" }, removeCover, "เอารูปปกออก") : null))),
    el("div", { class: "adm-actions" },
      el("button", { type: "submit", class: "btn btn-red" }, isNew ? "เพิ่มวิดีโอ" : "บันทึกวิดีโอ"),
      el("a", { href: "#/videos", class: "btn btn-outline" }, "ยกเลิก")));

  return [
    el("a", { href: "#/videos", class: "adm-back" }, "← วิดีโอ"),
    head(isNew ? "วิดีโอใหม่" : `วิดีโอ #${v.id}`, isNew ? "เพิ่มวิดีโอ" : videoTitle(v)),
    el("div", { class: "adm-panel" }, form),
    isNew ? null : el("div", { class: "adm-danger-zone" },
      el("p", {}, "ลบวิดีโอนี้ออกจากเว็บ (คลิปต้นฉบับใน IG / TikTok ไม่ถูกลบ)"),
      el("button", { type: "button", class: "btn btn-outline adm-danger", onclick: () => deleteVideo(v) }, "ลบวิดีโอ")),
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

function showLogin() {
  $("#dash-view").hidden = true;
  $("#login-view").hidden = false;
}

async function showDashboard() {
  $("#login-view").hidden = true;
  $("#dash-view").hidden = false;
  $("#adm-user").textContent = session.email;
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

$("#logout-btn").addEventListener("click", async () => {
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
window.addEventListener("hashchange", () => {
  if (!session) return;
  render();
  window.scrollTo(0, 0);
});

// เริ่มต้น: มี session เดิม → เข้า dashboard เลย
try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { session = null; }
session ? showDashboard() : showLogin();
