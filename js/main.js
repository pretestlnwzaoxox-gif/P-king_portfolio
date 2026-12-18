/* Renders the content from data.js into index.html and album.html
   ข้อความแปลภาษาผ่าน t() / tr() จาก i18n.js
   render...() วาดข้อความ (เรียกซ้ำได้ตอนเปลี่ยนภาษา)
   setup...()  ผูก event (เรียกครั้งเดียว) */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ลิงก์ภายนอกยอมรับเฉพาะ https: และ mailto: — กันลิงก์แบบ javascript: (XSS)
const safeUrl = (u) => (/^(https:\/\/|mailto:)/i.test(String(u || "").trim()) ? String(u).trim() : "");

/* รูปค่อยๆ ปรากฏเมื่อโหลดเสร็จ (ลดอาการกระตุก/ภาพโผล่ทีละครึ่ง)
   รูปที่อยู่ใน FADE_IMG จะซ่อนไว้จนโหลดเสร็จ แล้วใส่ class "is-loaded" → CSS เล่นแอนิเมชัน fade-in
   ใช้ event แบบ capture ที่ document จึงจับได้ทุกรูป รวมถึงรูปที่ main.js สร้างทีหลัง */
const FADE_IMG = ".photo-slide img, .masonry-item img, .video-cover img";
(() => {
  const mark = (img) => img.classList.add("is-loaded");
  const onDone = (e) => {
    if (e.target.tagName === "IMG" && e.target.matches(FADE_IMG)) mark(e.target);
  };
  document.addEventListener("load", onDone, true);
  document.addEventListener("error", onDone, true);   // โหลดไม่ได้ก็ต้องเลิกซ่อน
  // รูปที่อยู่ใน cache โหลดเสร็จก่อนผูก event → ตรวจตอนมีรูปใหม่ถูกเพิ่มเข้าหน้า
  const sweep = () => document.querySelectorAll(FADE_IMG).forEach((img) => img.complete && mark(img));
  new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
})();

// ช่องรูปที่ยังว่าง ("" หรือ []) จะไม่ถูกสร้างเป็น <img> — เว็บแสดงเฉพาะตัวอักษร
const hasImg = (src) => typeof src === "string" && src.trim() !== "";

// ใช้ชื่อหมวดภาษาอังกฤษเป็นตัวจัดกลุ่ม (ไม่เปลี่ยนตามภาษา)
const catKey = (a) => (a.category && a.category.en) || tr(a.category);

// วันที่จาก Supabase "2026-12-01" → "1 Dec 2026" / "1 ธ.ค. 2026" (ปี ค.ศ. ทั้งสองภาษา)
// ค่าอื่น เช่น "2024" แสดงตามเดิม
function fmtDate(v) {
  const s = tr(v);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const locale = LANG === "th" ? "th-TH-u-ca-gregory" : "en-GB";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

const ICONS = {
  Instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  TikTok: '<svg viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.6 5 5"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24"><path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/></svg>',
  Line: '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2.5 6.4 2.5 10.5c0 3.7 3.2 6.7 7.5 7.4l-.5 3.1 4-3c4.7-.5 8-3.7 8-7.5C21.5 6.4 17.5 3 12 3z"/><g stroke-width="1.3"><path d="M6.4 8.6v3.6h1.7"/><path d="M9.9 8.6v3.6"/><path d="M11.8 12.2V8.6l2.6 3.6V8.6"/><path d="M17.8 8.6h-1.9v3.6h1.9M15.9 10.4h1.7"/></g></svg>',
  YouTube: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
  Email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
};

function fillCommon() {
  document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = SITE.name));
  document.querySelectorAll("[data-site-role]").forEach((el) => (el.textContent = tr(SITE.role)));
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
}

/* =========================================================
   Home page
   ========================================================= */
let currentCat = "All";

function renderHome() {
  document.title = `${SITE.name} — ${tr(SITE.role)}`;
  $("#hero-tagline").textContent = tr(SITE.tagline);
  $("#hero-intro").textContent = tr(SITE.intro);
  $("#hero-collage").innerHTML = SITE.heroPhotos
    .filter((p) => hasImg(p.src))
    .map((p, i) => `<figure class="collage-item c${i + 1}"><img src="${esc(p.src)}" alt="${esc(tr(p.alt))}" loading="eager">${
      hasImg(p.cutout) ? `<img class="collage-cutout" src="${esc(p.cutout)}" alt="" aria-hidden="true" loading="eager">` : ""
    }</figure>`)
    .join("");

  // About: แถบรูปจางๆ เลื่อนจากขวาไปซ้ายด้านหลัง (ใส่รูปชุดเดียวกัน 2 รอบ ให้วนต่อกันไม่มีรอยต่อ)
  const bg = (SITE.aboutBgPhotos || []).filter(hasImg);
  const bgTrack = bg.map((src) => `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`).join("");
  $("#about-marquee").innerHTML = bg.length ? `<div class="about-marquee-track">${bgTrack}${bgTrack}</div>` : "";

  // โลโก้แอปใต้หน้าปก (ใส่ชุดเดียวกัน 2 รอบ ให้เลื่อนวนต่อกันไม่มีรอยต่อ)
  const tools = SITE.tools || [];
  const toolItem = (x, hidden) => `<li class="tool"${hidden ? ' aria-hidden="true"' : ""}>
      <span class="tool-icon">${
        hasImg(x.logo)
          ? `<img src="${esc(x.logo)}" alt="" loading="lazy" decoding="async">`
          : `<span class="tool-short">${esc(x.short || String(x.name || "").slice(0, 2))}</span>`
      }</span>
      <span class="tool-name">${esc(x.name)}</span>
    </li>`;
  // ครึ่งแรกต้องยาวกว่าจอกว้างๆ (อย่างน้อย ~16 ไอคอน) ไม่งั้นเลื่อนไปแล้วด้านขวาจะว่าง
  const reps = tools.length ? Math.ceil(16 / tools.length) : 0;
  const half = Array.from({ length: reps }, () => tools).flat();
  $("#tools-track").innerHTML =
    half.map((x, i) => toolItem(x, i >= tools.length)).join("") + half.map((x) => toolItem(x, true)).join("");
  $("#tools-strip").hidden = !tools.length;

  // Profile (รูปจัดการใน setupAboutPhoto)
  const pr = SITE.profile;
  $("#about-background").textContent = tr(pr.background);
  $("#about-interests").innerHTML = pr.interests.map((x) => `<li>${esc(tr(x))}</li>`).join("");
  $("#about-strengths").innerHTML = pr.strengths.map((x) => `<li>${esc(tr(x))}</li>`).join("");
  $("#about-experience").innerHTML = pr.experience.map((x) => `<li>${esc(tr(x))}</li>`).join("");

  // Education
  $("#education-list").innerHTML = SITE.education
    .map(
      (e) => `<li class="tl-item">
        <span class="tl-dates">${esc(tr(e.dates))}</span>
        <div class="tl-body">
          <h3>${esc(tr(e.level))}</h3>
          <p class="tl-inst">${esc(tr(e.institution))}</p>
          <p class="tl-field">${esc(tr(e.field))}</p>
        </div>
      </li>`
    )
    .join("");

  // Album filters (ปุ่ม) — data-cat เป็นภาษาอังกฤษเสมอ, ป้ายแสดงตามภาษา
  const cats = [];
  SITE.albums.forEach((a) => {
    if (!cats.some((c) => c.key === catKey(a))) cats.push({ key: catKey(a), label: tr(a.category) });
  });
  $("#album-filters").innerHTML = [{ key: "All", label: t("albums.all") }, ...cats]
    .map((c) => `<button class="filter${c.key === currentCat ? " active" : ""}" data-cat="${esc(c.key)}">${esc(c.label)}</button>`)
    .join("");
  drawAlbums();

  // Videos — ลิงก์คลิป IG / TikTok → กดแล้วเล่นในหน้าเว็บ (video modal)
  //          ลิงก์อื่น (เช่นหน้าโปรไฟล์, YouTube) → การ์ดลิงก์ออกไปเหมือนเดิม
  $("#video-grid").innerHTML = SITE.videos
    .map((v, i) => ({ ...v, i, url: safeUrl(v.url) }))
    .filter((v) => v.url)
    .map((v) => {
      const title = tr(v.title), desc = tr(v.description);
      const embed = videoEmbed(v.url);
      if (embed) {
        const platform = v.platform || embed.platform;
        return `<article class="video-card is-embed">
        <button type="button" class="video-cover video-start" data-v="${v.i}" aria-label="${esc(t("videos.play", { title }))}">
          ${hasImg(v.cover)
            ? `<img src="${esc(v.cover)}" alt="" loading="lazy">`
            : `<span class="video-cover-empty">${esc(platform)}</span>`}
          <span class="video-platform">${esc(platform)}</span>
          <span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        </button>
        <h3>${esc(title)}</h3>
        <p>${esc(desc)}</p>
        <a class="video-source" href="${esc(v.url)}" target="_blank" rel="noopener">${esc(t("videos.watch", { p: platform }))}</a>
      </article>`;
      }
      return hasImg(v.cover)
        ? `<a class="video-card" href="${esc(v.url)}" target="_blank" rel="noopener">
        <div class="video-cover">
          <img src="${esc(v.cover)}" alt="${esc(title)}" loading="lazy">
          <span class="video-platform">${esc(v.platform)}</span>
          <span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        </div>
        <h3>${esc(title)}</h3>
        <p>${esc(desc)}</p>
      </a>`
        : `<a class="video-card no-photo" href="${esc(v.url)}" target="_blank" rel="noopener">
        <span class="video-platform">${esc(v.platform)}</span>
        <h3>${esc(title)}</h3>
        <p>${esc(desc)}</p>
        <span class="card-link">${esc(t("videos.watch", { p: v.platform }))}</span>
      </a>`;
    })
    .join("");

  renderActivities();

  // Socials
  $("#social-grid").innerHTML = SITE.socials
    .map((s) => ({ ...s, url: safeUrl(s.url) }))
    .filter((s) => s.url)
    .map(
      (s) => `<a class="social-card" href="${esc(s.url)}" ${s.url.startsWith("mailto:") ? "" : 'target="_blank" rel="noopener"'}>
        <span class="social-icon">${ICONS[s.name] || ""}</span>
        <span class="social-text"><strong>${esc(s.name)}</strong><span>${esc(tr(s.handle))}</span></span>
        <span class="social-arrow">→</span>
      </a>`
    )
    .join("");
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

// กดการ์ดคลิป → เปิด modal แล้วฝังคลิป / ปิด modal → ลบ iframe (คลิปหยุดเล่นทันที)
function setupVideoModal() {
  const modal = $("#video-modal");
  const grid = $("#video-grid");
  if (!modal || !grid) return;
  const frame = $(".video-modal-frame", modal);
  let lastFocus = null;

  const close = () => {
    modal.hidden = true;
    frame.innerHTML = "";
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  };

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest(".video-start");
    if (!btn) return;
    const v = SITE.videos[+btn.dataset.v];
    const embed = v && videoEmbed(safeUrl(v.url));
    if (!embed) return;
    lastFocus = btn;
    frame.className = `video-modal-frame is-${embed.kind}`;
    frame.innerHTML = `<iframe src="${esc(embed.src)}" title="${esc(tr(v.title))}"
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    $(".video-modal-close", modal).focus();
  });

  $(".video-modal-close", modal).addEventListener("click", close);
  modal.addEventListener("click", (e) => e.target === modal && close());
  document.addEventListener("keydown", (e) => !modal.hidden && e.key === "Escape" && close());
}

/* =========================================================
   Activities — ข้อมูลจาก Supabase (supabase.js)
   actState: "loading" = แสดง skeleton ระหว่างรอ, "ready" = แสดงข้อมูลจริง
   ========================================================= */
let actState = "loading";

function renderActivities() {
  const list = $("#activity-list");
  list.setAttribute("aria-busy", actState === "loading");

  if (actState === "loading") {
    const skel = `<article class="activity is-skeleton" aria-hidden="true">
        <div class="activity-media"><span class="skel skel-media"></span></div>
        <div class="activity-body">
          <span class="skel skel-date"></span>
          <span class="skel skel-title"></span>
          <span class="skel skel-line"></span>
          <span class="skel skel-line short"></span>
        </div>
      </article>`;
    list.innerHTML = skel + skel;
    return;
  }

  if (!SITE.activities.length) {
    list.innerHTML = `<p class="activity-empty">${esc(t("activities.empty"))}</p>`;
    return;
  }

  // สไลด์รูปในแต่ละกิจกรรม (ยังไม่มีรูป → กรอบรูปตัวอย่าง 3 ช่อง)
  // มีรูป → คลิกการ์ดเพื่อเปิด gallery
  list.innerHTML = SITE.activities
    .map((a, idx) => {
      const title = tr(a.title);
      const photos = (a.photos || []).filter(hasImg);
      const slides = photos.length ? photos.map((src) => ({ src })) : [1, 2, 3].map((n) => ({ sample: n }));
      const role = tr(a.role);
      return `<article class="activity${photos.length ? " has-gallery" : ""}" data-a="${idx}">
        <div class="activity-media">${sliderHTML(slides, { alt: title })}<span class="act-curtain" aria-hidden="true"></span></div>
        <div class="activity-body">
          <span class="activity-date">${esc(fmtDate(a.date))}</span>
          <h3>${esc(title)}</h3>
          ${role ? `<p class="activity-role">${esc(role)}</p>` : ""}
          <p class="activity-desc">${esc(tr(a.description))}</p>
          ${photos.length ? `<button type="button" class="activity-open card-link">${esc(t("activities.viewAll", { n: photos.length }))}</button>` : ""}
        </div>
      </article>`;
    })
    .join("");
  setupSliders(list);
}

// คลิกการ์ดกิจกรรม → เปิด gallery ที่รูปซึ่งกำลังแสดงอยู่ (ปุ่ม "ดูรูปทั้งหมด" เริ่มรูปแรก)
function setupActivityGallery() {
  $("#activity-list").addEventListener("click", (e) => {
    if (e.target.closest(".slider-btn, .slider-dot")) return;
    const card = e.target.closest(".activity.has-gallery");
    if (!card) return;
    const a = SITE.activities[+card.dataset.a];
    const photos = (a.photos || []).filter(hasImg);
    const track = $(".photo-slides", card);
    const start = !e.target.closest(".activity-open") && track && track.clientWidth
      ? Math.round(track.scrollLeft / track.clientWidth)
      : 0;
    openLightbox(photos, start, (n) => t("album.photoAlt", { title: tr(a.title), n }));
  });
}

function drawAlbums() {
  const grid = $("#album-grid");
  grid.innerHTML = SITE.albums
    .filter((a) => currentCat === "All" || catKey(a) === currentCat)
    .map((a) => {
      const title = tr(a.title);
      const href = `album.html?id=${encodeURIComponent(a.id)}`;
      const count = a.photos.length ? ` · ${t("albums.count", { n: a.photos.length })}` : "";
      // รูปในสไลด์: ปก + รูปในอัลบั้ม (ไม่ซ้ำ, สูงสุด 6 รูป)
      const slides = [...new Set([a.cover, ...a.photos].filter(hasImg))].slice(0, 6);
      const slider = slides.length
        ? sliderHTML(slides.map((src) => ({ src })), { href, alt: title })
        : `<div class="photo-slider is-empty" aria-hidden="true">
            <div class="photo-slide-empty">
              <svg viewBox="0 0 24 24"><path d="M3.5 8.5h3.2l1.8-2.8h7l1.8 2.8h3.2v11h-17z"/><circle cx="12" cy="14" r="3.6"/></svg>
              <span>${esc(t("albums.soon"))}</span>
            </div>
          </div>`;
      return `<article class="album-card">
          ${slider}
          <a class="album-info" href="${href}">
            <span class="album-meta">${esc(tr(a.category))}${esc(count)}</span>
            <h3>${esc(title)}</h3>
            <p class="album-desc-short">${esc(tr(a.description))}</p>
            <span class="card-link">${esc(t("albums.view"))}</span>
          </a>
        </article>`;
    })
    .join("");
  setupSliders(grid);
}

/* =========================================================
   สไลด์รูปในการ์ดอัลบั้ม
   - ปัด/เลื่อนด้วยนิ้วหรือ trackpad ได้ (CSS scroll-snap)
   - ปุ่ม ‹ › และจุดด้านล่าง
   - เลื่อนเองทุก 3.5 วินาที; หยุดเมื่อเอาเมาส์ชี้ / กำลังปัด /
     การ์ดไม่อยู่บนจอ / ผู้ใช้ตั้งค่าลดการเคลื่อนไหว
   ========================================================= */
const SLIDE_INTERVAL = 3500;
const sliderCleanups = new Map();   // แยกตามกล่อง (อัลบั้ม / กิจกรรม)

// สร้าง HTML ของสไลด์
// slides: [{ src }] รูปจริง หรือ [{ sample: n }] กรอบรูปตัวอย่าง
// opts.href: ถ้ามี คลิกรูปแล้วไปหน้านั้น
function sliderHTML(slides, { href = "", alt = "" } = {}) {
  const total = slides.length;
  const label = (i) => esc(t("albums.slide", { n: i + 1, total }));
  const inner = (s, i) =>
    s.src
      ? `<img src="${esc(s.src)}" alt="${esc(alt)}" loading="lazy" draggable="false">`
      : `<span class="photo-sample">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8.5h3.2l1.8-2.8h7l1.8 2.8h3.2v11h-17z"/><circle cx="12" cy="14" r="3.6"/></svg>
          <span>${esc(t("activities.sample", { n: i + 1 }))}</span>
        </span>`;
  const items = slides
    .map((s, i) =>
      href
        ? `<a class="photo-slide" href="${href}" tabindex="-1" aria-label="${label(i)}">${inner(s, i)}</a>`
        : `<div class="photo-slide${s.src ? "" : " is-sample"}" role="group" aria-label="${label(i)}">${inner(s, i)}</div>`
    )
    .join("");
  const controls =
    total > 1
      ? `<button type="button" class="slider-btn slider-prev" aria-label="${esc(t("albums.prevPhoto"))}">‹</button>
        <button type="button" class="slider-btn slider-next" aria-label="${esc(t("albums.nextPhoto"))}">›</button>
        <div class="slider-dots">${slides
          .map((_, i) => `<button type="button" class="slider-dot${i ? "" : " active"}" aria-label="${label(i)}"></button>`)
          .join("")}</div>`
      : "";
  return `<div class="photo-slider"><div class="photo-slides">${items}</div>${controls}</div>`;
}

function setupSliders(root) {
  // ล้างตัวจับเวลาเก่าของกล่องนี้ (ตอนกรอง/เปลี่ยนภาษา แล้ววาดใหม่)
  (sliderCleanups.get(root) || []).forEach((fn) => fn());
  const cleanups = [];
  sliderCleanups.set(root, cleanups);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  root.querySelectorAll(".photo-slider:not(.is-empty)").forEach((slider, cardIndex) => {
    const track = $(".photo-slides", slider);
    const total = track.children.length;
    if (total < 2) return;
    const dots = [...slider.querySelectorAll(".slider-dot")];
    let index = 0, hover = false, touching = false, visible = true;

    const setActive = (n) => {
      index = n;
      dots.forEach((d, k) => d.classList.toggle("active", k === n));
    };
    const go = (n) => {
      setActive((n + total) % total);
      track.scrollTo({ left: index * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
      // แฟลชตอนเปลี่ยนรูป (CSS ใส่เอฟเฟกต์ให้เฉพาะการ์ดกิจกรรม อัลบั้มไม่เปลี่ยน)
      slider.classList.remove("is-flash");
      void slider.offsetWidth;   // รีเซ็ต animation ให้เล่นซ้ำได้ทุกครั้ง
      slider.classList.add("is-flash");
    };

    // ปัดเองด้วยนิ้ว/trackpad → อัปเดตจุดเมื่อหยุดที่รูปใหม่
    let settle = null;
    track.addEventListener("scroll", () => {
      clearTimeout(settle);
      settle = setTimeout(() => setActive(Math.round(track.scrollLeft / track.clientWidth)), 120);
    }, { passive: true });
    $(".slider-prev", slider).addEventListener("click", () => { go(index - 1); restart(); });
    $(".slider-next", slider).addEventListener("click", () => { go(index + 1); restart(); });
    dots.forEach((d, k) => d.addEventListener("click", () => { go(k); restart(); }));

    slider.addEventListener("mouseenter", () => (hover = true));
    slider.addEventListener("mouseleave", () => (hover = false));
    track.addEventListener("touchstart", () => (touching = true), { passive: true });
    track.addEventListener("touchend", () => { touching = false; restart(); }, { passive: true });

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 });
    io.observe(slider);

    let timer = null, delay = null;
    const tick = () => { if (!hover && !touching && visible && !document.hidden) go(index + 1); };
    function restart() {
      if (reduceMotion) return;
      clearInterval(timer);
      timer = setInterval(tick, SLIDE_INTERVAL);
    }
    // การ์ดแต่ละใบเริ่มไม่พร้อมกัน จะได้ไม่เลื่อนพร้อมกันทั้งแถว
    if (!reduceMotion) delay = setTimeout(restart, cardIndex * 700);

    cleanups.push(() => {
      clearTimeout(delay);
      clearTimeout(settle);
      clearInterval(timer);
      io.disconnect();
    });
  });
}

function setupFilters() {
  const filters = $("#album-filters");
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter");
    if (!btn) return;
    currentCat = btn.dataset.cat;
    filters.querySelectorAll(".filter").forEach((b) => b.classList.toggle("active", b === btn));
    drawAlbums();
  });
}

function initHome() {
  renderHome();
  setupFilters();
  setupNav();
  setupHeroScroll();
  setupAboutPhoto();
  setupAboutHover();
  setupActivityGallery();
  setupVideoModal();
  setupLangSwitch(() => {
    fillCommon();
    renderHome();
  });
}

/* About: รูปโปรไฟล์เป็นไฟล์ static ใน index.html
   ถ้าโหลดไฟล์ไม่ได้ (ยังไม่ได้ใส่รูป) ให้แสดงกรอบ "Photo coming soon" */
function setupAboutPhoto() {
  const frame = $("#about-photo-frame");
  const img = $("#about-photo");
  if (!frame || !img) return;
  // ใส่ profile.photo ใน data.js (path ใน Supabase) เพื่อใช้แทนไฟล์ static
  if (SITE.profile.photo) img.src = SITE.profile.photo;
  const markEmpty = () => frame.classList.add("is-empty");
  img.addEventListener("error", markEmpty);
  img.addEventListener("load", () => frame.classList.remove("is-empty"));
  if (img.complete && img.naturalWidth === 0) markEmpty();
}

/* About: รูปเอียง 3D ตามเมาส์ (ส่ง --mx/--my = -1 → 1 ให้ CSS)
   ทำงานเฉพาะอุปกรณ์ที่มีเมาส์ และผู้ใช้ไม่ได้ปิดแอนิเมชัน */
function setupAboutHover() {
  const frame = $("#about-photo-frame");
  if (!frame) return;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let raf = 0;
  frame.addEventListener("pointermove", (e) => {
    const r = frame.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const my = ((e.clientY - r.top) / r.height) * 2 - 1;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      frame.classList.add("is-tracking");
      frame.style.setProperty("--mx", mx.toFixed(3));
      frame.style.setProperty("--my", my.toFixed(3));
    });
  });
  frame.addEventListener("pointerleave", () => {
    cancelAnimationFrame(raf);
    frame.classList.remove("is-tracking");   // กลับตำแหน่งเดิมแบบนุ่มๆ
    frame.style.setProperty("--mx", 0);
    frame.style.setProperty("--my", 0);
  });
}

/* PORTFOLIO + "content creator" แยกออกจากกันตอนเลื่อนลง
   ส่งค่า --p (0 → 1) ให้ CSS ตามระยะที่เลื่อนผ่าน hero */
function setupHeroScroll() {
  const wrap = $(".hero-title-wrap");
  const hero = $(".hero");
  if (!wrap || !hero) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let ticking = false;
  const update = () => {
    const p = Math.min(Math.max(window.scrollY / (hero.offsetHeight * 0.8), 0), 1);
    wrap.style.setProperty("--p", p.toFixed(3));
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

function setupNav() {
  const toggle = $(".nav-toggle");
  const links = $(".nav-links");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  links.addEventListener("click", (e) => {
    if (e.target.tagName === "A") {
      links.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  // Highlight the current section in the menu
  const map = new Map([...links.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
  const obs = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (en.isIntersecting && map.has(en.target.id)) {
          map.forEach((a) => a.classList.remove("current"));
          map.get(en.target.id).classList.add("current");
        }
      }),
    { rootMargin: "-45% 0px -50% 0px" }
  );
  document.querySelectorAll("main section[id]").forEach((s) => obs.observe(s));
}

/* =========================================================
   Album page
   ========================================================= */
function initAlbum() {
  const id = new URLSearchParams(location.search).get("id");
  const idx = SITE.albums.findIndex((a) => a.id === id);
  const album = SITE.albums[idx];
  const photos = album ? album.photos.filter(hasImg) : [];

  const render = () => {
    if (!album) {
      document.title = `${t("album.notFound")} — ${SITE.name}`;
      $("#album-title").textContent = t("album.notFound");
      $("#album-desc").innerHTML = t("album.goBack");   // ข้อความคงที่จาก i18n.js (มีลิงก์)
      return;
    }
    const title = tr(album.title);
    document.title = `${title} — ${SITE.name}`;
    $("#album-cat").textContent = tr(album.category);
    $("#album-title").textContent = title;
    $("#album-desc").textContent = tr(album.description);
    $("#album-count").textContent = album.photos.length ? t("albums.count", { n: album.photos.length }) : "";

    $("#album-photos").innerHTML = photos
      .map(
        (src, i) => `<button class="masonry-item" data-i="${i}" aria-label="${esc(t("album.openPhoto", { n: i + 1 }))}">
        <img src="${esc(src)}" alt="${esc(t("album.photoAlt", { title, n: i + 1 }))}" loading="lazy">
      </button>`
      )
      .join("");

    if (SITE.albums.length > 1) {
      const prev = SITE.albums[(idx - 1 + SITE.albums.length) % SITE.albums.length];
      const next = SITE.albums[(idx + 1) % SITE.albums.length];
      $("#album-nav").innerHTML = `
      <a href="album.html?id=${encodeURIComponent(prev.id)}"><span>${esc(t("album.prev"))}</span><strong>${esc(tr(prev.title))}</strong></a>
      <a href="album.html?id=${encodeURIComponent(next.id)}" class="right"><span>${esc(t("album.next"))}</span><strong>${esc(tr(next.title))}</strong></a>`;
    }
  };

  render();
  setupLangSwitch(() => {
    fillCommon();
    render();
  });

  if (!album) return;

  // ยังไม่มีรูปในอัลบั้มนี้: แสดงข้อความแทน และไม่ต้องเปิด lightbox
  if (!photos.length) {
    $("#album-photos").insertAdjacentHTML("beforebegin", '<p class="album-empty" data-i18n="album.empty"></p>');
    applyStaticI18n();
    return;
  }

  $("#album-photos").addEventListener("click", (e) => {
    const item = e.target.closest(".masonry-item");
    if (item) openLightbox(photos, +item.dataset.i, (n) => t("album.photoAlt", { title: tr(album.title), n }));
  });
}

/* =========================================================
   Lightbox — ดูรูปเต็มจอ (ใช้ทั้งหน้าอัลบั้มและกิจกรรม)
   openLightbox(รายการรูป, เริ่มที่รูป, ฟังก์ชันสร้าง alt จากเลขรูป)
   ========================================================= */
let lightbox = null;

function openLightbox(photos, start = 0, altFn = () => "") {
  if (!lightbox) lightbox = setupLightbox();
  if (lightbox && photos.length) lightbox.open(photos, start, altFn);
}

function setupLightbox() {
  const lb = $("#lightbox");
  if (!lb) return null;
  const img = $(".lb-img", lb);
  const counter = $(".lb-counter", lb);
  let photos = [], altFn = () => "", cur = 0, lastFocus = null;

  const show = (i) => {
    cur = (i + photos.length) % photos.length;
    img.src = photos[cur];
    img.alt = altFn(cur + 1);
    counter.textContent = `${cur + 1} / ${photos.length}`;
  };
  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  };

  $(".lb-close", lb).addEventListener("click", close);
  $(".lb-prev", lb).addEventListener("click", () => show(cur - 1));
  $(".lb-next", lb).addEventListener("click", () => show(cur + 1));
  lb.addEventListener("click", (e) => e.target === lb && close());
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(cur - 1);
    if (e.key === "ArrowRight") show(cur + 1);
  });

  // Swipe on touch screens
  let startX = null;
  lb.addEventListener("touchstart", (e) => (startX = e.touches[0].clientX), { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
    startX = null;
  });

  return {
    open(list, start, alt) {
      photos = list;
      altFn = alt;
      lastFocus = document.activeElement;
      // รูปเดียวไม่ต้องมีปุ่มก่อนหน้า/ถัดไป
      $(".lb-prev", lb).hidden = $(".lb-next", lb).hidden = photos.length < 2;
      show(start);
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      $(".lb-close", lb).focus();
    },
  };
}

/* เส้นแดงลากตามเมาส์ (cursor trail) — เฉพาะในแถบโลโก้แอป (.hero-intro-bar)
   วาดบน <canvas> ที่อยู่ในแถบนั้น อยู่หลังไอคอน และคลิกทะลุได้
   ทำงานเฉพาะอุปกรณ์ที่มีเมาส์ และผู้ใช้ไม่ได้ปิดแอนิเมชัน
   ปรับได้: LIFE = เส้นอยู่นานกี่ ms, WIDTH = ความหนาสูงสุด, COLOR = สี (R,G,B) */
function setupCursorTrail(area = $(".hero-intro-bar")) {
  if (!area) return;   // หน้าที่ไม่มีแถบโลโก้ (เช่น album.html) ไม่ต้องทำ
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const LIFE = 450;
  const WIDTH = 4;
  const COLOR = "196, 0, 0";

  const canvas = document.createElement("canvas");
  canvas.className = "cursor-trail";
  canvas.setAttribute("aria-hidden", "true");
  area.prepend(canvas);
  const ctx = canvas.getContext("2d");

  let dpr = 1, w = 0, h = 0;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = area.clientWidth;
    h = area.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  };
  resize();
  new ResizeObserver(resize).observe(area);

  const points = [];   // { x, y, t } พิกัดเทียบกับมุมซ้ายบนของแถบ
  let running = false;

  const draw = () => {
    const now = performance.now();
    while (points.length && now - points[0].t > LIFE) points.shift();   // ทิ้งจุดที่หมดอายุ
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // วาดทีละช่วง: ปลายหางบางและจาง → หัวหนาและเข้ม
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const life = 1 - (now - b.t) / LIFE;            // 1 = ใหม่, 0 = กำลังหาย
      ctx.strokeStyle = `rgba(${COLOR}, ${(life * 0.85).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.5, WIDTH * life);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    if (points.length) requestAnimationFrame(draw);
    else running = false;   // ไม่มีเส้นแล้ว หยุดวาด (ไม่กินเครื่อง)
  };

  area.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = area.getBoundingClientRect();
    points.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() });
    if (!running) {
      running = true;
      requestAnimationFrame(draw);
    }
  }, { passive: true });
  // เมาส์ออกนอกแถบ: ตัดเส้น ไม่ให้ลากต่อจากจุดเดิมตอนกลับเข้ามา (เส้นที่เหลือจะจางหายเอง)
  area.addEventListener("pointerleave", () => {
    const t = performance.now() - LIFE;   // ให้ทุกจุดหมดอายุภายใน ~0.12 วินาที
    points.forEach((p) => (p.t = Math.min(p.t, t + 120)));
  });
}

applyStaticI18n();
fillCommon();
setupCursorTrail();
// แปลง path รูปเป็น URL ก่อนวาดหน้า แล้วค่อยโหลดกิจกรรมจาก Supabase (ระหว่างรอแสดง skeleton)
if (typeof resolveImagePaths === "function") resolveImagePaths();
if ($("#album-photos")) {
  // หน้าอัลบั้ม: รอโหลดรูปจาก Supabase (อัลบั้มที่มี type) ก่อนค่อยวาดหน้า
  if (typeof loadSupabaseActivities === "function") loadSupabaseActivities().finally(initAlbum);
  else initAlbum();
} else {
  initHome();
  const done = () => {
    actState = "ready";
    renderActivities();
    drawAlbums();   // อัลบั้มได้รูปจาก Supabase แล้ว → วาดการ์ดอัลบั้มใหม่
  };
  if (typeof loadSupabaseActivities === "function") loadSupabaseActivities().finally(done);
  else done();
}
