/* =========================================================
   admin.js — หน้า admin: login แล้วเพิ่ม / ลบ / เรียงรูปของกิจกรรม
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

const objectPath = (name) =>
  `/storage/v1/object/${encodeURIComponent(SUPABASE_BUCKET)}/${name.split("/").map(encodeURIComponent).join("/")}`;

const uploadFile = (name, blob) =>
  api(objectPath(name), { method: "POST", body: blob, raw: true, headers: { "Content-Type": blob.type, "x-upsert": "false" } });

const deleteFile = (name) => api(objectPath(name), { method: "DELETE" });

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

async function loadAll() {
  [activities, images] = await Promise.all([
    rest("activities", "select=*&order=sort_order.asc,activity_date.desc"),
    rest("activities_images", "select=*&order=sort_order.asc,id.asc"),
  ]);
  render();
}

const imagesOf = (actId) => images.filter((i) => i.activities_id === actId);

// ไฟล์นี้ยังถูกใช้ที่อื่นไหม (ปกกิจกรรม หรือแถวรูปอื่น) → ถ้ายังใช้ จะไม่ลบไฟล์ใน storage
function fileStillUsed(path, { exceptImageId, exceptCoverOf } = {}) {
  return (
    activities.some((a) => a.cover_path === path && a.id !== exceptCoverOf) ||
    images.some((i) => i.images_path === path && i.id !== exceptImageId)
  );
}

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
  const list = $("#act-list");
  list.replaceChildren();
  if (!activities.length) {
    list.append(el("p", { class: "adm-empty" }, "ยังไม่มีกิจกรรม — เพิ่มจากฟอร์มด้านบน"));
    return;
  }
  activities.forEach((a) => list.append(renderActivity(a)));
}

function renderActivity(a) {
  const imgs = imagesOf(a.id);

  const form = el("form", { class: "adm-grid", onsubmit: (e) => { e.preventDefault(); saveActivity(a.id, form); } },
    el("label", {}, "ชื่อ ", el("input", { name: "title", value: a.title || "", required: true })),
    el("label", {}, "วันที่ ", el("input", { type: "date", name: "activity_date", value: a.activity_date || "" })),
    el("label", {}, "หมวด (type) ", el("input", { name: "type", value: a.type || "" })),
    el("label", {}, "ลำดับ (sort_order) ", el("input", { type: "number", name: "sort_order", value: a.sort_order ?? 0 })),
    el("label", { class: "adm-span" }, "คำอธิบาย ", el("textarea", { name: "description", rows: 2 }, a.description || "")),
    el("div", { class: "adm-actions adm-span" },
      el("button", { type: "submit", class: "btn btn-red" }, "บันทึกข้อมูล"),
      el("button", { type: "button", class: "btn btn-outline adm-danger", onclick: () => deleteActivity(a) }, "ลบกิจกรรม"))
  );

  const cover = a.cover_path
    ? el("figure", { class: "adm-cover" },
        el("img", { src: sbUrl(a.cover_path), alt: "", loading: "lazy" }),
        el("figcaption", {}, `ปก: ${a.cover_path}`))
    : el("p", { class: "adm-muted" }, "ยังไม่มีรูปปก — กด “ตั้งเป็นปก” ที่รูปด้านล่าง");

  const grid = el("ul", { class: "adm-photos" },
    imgs.map((img, idx) =>
      el("li", { class: "adm-photo" + (img.images_path === a.cover_path ? " is-cover" : "") },
        el("img", { src: sbUrl(img.images_path), alt: img.images_path, loading: "lazy" }),
        el("span", { class: "adm-photo-name" }, `${idx + 1}. ${img.images_path}`),
        el("div", { class: "adm-photo-btns" },
          el("button", { type: "button", title: "เลื่อนขึ้น", disabled: idx === 0, onclick: () => moveImage(a.id, idx, -1) }, "←"),
          el("button", { type: "button", title: "เลื่อนลง", disabled: idx === imgs.length - 1, onclick: () => moveImage(a.id, idx, 1) }, "→"),
          el("button", { type: "button", onclick: () => setCover(a, img.images_path) }, "ตั้งเป็นปก"),
          el("button", { type: "button", class: "adm-danger", onclick: () => deleteImage(img) }, "ลบ"))
      ))
  );

  const fileInput = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true,
    onchange: (e) => { uploadImages(a, [...e.target.files]); e.target.value = ""; } });

  const drop = el("div", { class: "adm-drop", tabindex: 0, role: "button",
      onclick: () => fileInput.click(),
      onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } },
      ondragover: (e) => { e.preventDefault(); drop.classList.add("is-over"); },
      ondragleave: () => drop.classList.remove("is-over"),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove("is-over"); uploadImages(a, [...e.dataTransfer.files]); } },
    "＋ ลากรูปมาวาง หรือคลิกเพื่อเลือก (เลือกได้หลายรูป ระบบย่อรูปให้อัตโนมัติ)", fileInput);

  return el("article", { class: "adm-card adm-act", "data-id": a.id },
    el("h2", {}, `#${a.id} ${a.title || "(ไม่มีชื่อ)"}`),
    form,
    cover,
    el("h3", {}, `รูปในกิจกรรม (${imgs.length})`),
    grid,
    drop
  );
}

/* ---------- Actions ---------- */
let busy = false;
async function run(label, fn) {
  if (busy) return toast("กำลังทำงานอยู่ รอสักครู่…");
  busy = true;
  document.body.classList.add("is-busy");
  toast(label + "…", true);
  try {
    await fn();
    toast(label + " เสร็จแล้ว ✓");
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
  form.reset();
  render();
});

const saveActivity = (id, form) => run("บันทึกข้อมูล", async () => {
  const [row] = await rest("activities", `id=eq.${id}`, { method: "PATCH", body: formValues(form) });
  Object.assign(activities.find((a) => a.id === id), row);
  render();
});

const deleteActivity = (a) => {
  const imgs = imagesOf(a.id);
  if (!confirm(`ลบกิจกรรม “${a.title}” และรูปทั้งหมด ${imgs.length} รูป?\nย้อนกลับไม่ได้`)) return;
  return run("ลบกิจกรรม", async () => {
    // ลบแถวรูปก่อน (foreign key) แล้วค่อยลบกิจกรรม
    if (imgs.length) await rest("activities_images", `activities_id=eq.${a.id}`, { method: "DELETE" });
    await rest("activities", `id=eq.${a.id}`, { method: "DELETE" });
    const files = new Set([a.cover_path, ...imgs.map((i) => i.images_path)].filter(Boolean));
    activities = activities.filter((x) => x.id !== a.id);
    images = images.filter((i) => i.activities_id !== a.id);
    for (const f of files) if (!fileStillUsed(f)) await deleteFile(f).catch((e) => console.warn(e));
    render();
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
        const [act] = await rest("activities", `id=eq.${a.id}`, { method: "PATCH", body: { cover_path: name } });
        Object.assign(a, act);
      }
      render();
    }
  });
};

const deleteImage = (img) => {
  if (!confirm(`ลบรูป ${img.images_path}?`)) return;
  return run("ลบรูป", async () => {
    await rest("activities_images", `id=eq.${img.id}`, { method: "DELETE" });
    images = images.filter((i) => i.id !== img.id);
    if (!fileStillUsed(img.images_path)) await deleteFile(img.images_path);
    render();
  });
};

const moveImage = (actId, idx, dir) => run("เรียงรูป", async () => {
  const imgs = imagesOf(actId);
  [imgs[idx], imgs[idx + dir]] = [imgs[idx + dir], imgs[idx]];
  // ให้เลขลำดับเป็น 1..n ใหม่ แล้วบันทึกเฉพาะแถวที่เปลี่ยน
  const changed = imgs.map((img, i) => ({ img, order: i + 1 })).filter(({ img, order }) => img.sort_order !== order);
  await Promise.all(changed.map(({ img, order }) =>
    rest("activities_images", `id=eq.${img.id}`, { method: "PATCH", body: { sort_order: order } })
      .then(() => (img.sort_order = order))
  ));
  images.sort((x, y) => (x.sort_order - y.sort_order) || (x.id - y.id));
  render();
});

const setCover = (a, path) => run("ตั้งรูปปก", async () => {
  const [row] = await rest("activities", `id=eq.${a.id}`, { method: "PATCH", body: { cover_path: path } });
  Object.assign(a, row);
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
  await run("โหลดข้อมูล", loadAll);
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

$("#new-act-form").addEventListener("submit", (e) => {
  e.preventDefault();
  createActivity(e.target);
});

// เริ่มต้น: มี session เดิม → เข้า dashboard เลย
try { session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { session = null; }
session ? showDashboard() : showLogin();
