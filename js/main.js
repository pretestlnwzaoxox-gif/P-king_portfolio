/* Renders the content from data.js into index.html and album.html */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ช่องรูปที่ยังว่าง ("" หรือ []) จะไม่ถูกสร้างเป็น <img> — เว็บแสดงเฉพาะตัวอักษร
const hasImg = (src) => typeof src === "string" && src.trim() !== "";

const ICONS = {
  Instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  TikTok: '<svg viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.6 5 5"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24"><path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z"/></svg>',
  YouTube: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor"/></svg>',
  Email: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
};

function fillCommon() {
  document.querySelectorAll("[data-site-name]").forEach((el) => (el.textContent = SITE.name));
  document.querySelectorAll("[data-site-role]").forEach((el) => (el.textContent = SITE.role));
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ---------- Home page ---------- */
function renderHome() {
  document.title = `${SITE.name} — ${SITE.role}`;
  $("#hero-tagline").textContent = SITE.tagline;
  $("#hero-intro").textContent = SITE.intro;
  $("#hero-collage").innerHTML = SITE.heroPhotos
    .filter((p) => hasImg(p.src))
    .map((p, i) => `<figure class="collage-item c${i + 1}"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="eager"></figure>`)
    .join("");

  // Profile
  const pr = SITE.profile;
  if (hasImg(pr.photo)) {
    $("#about-photo").src = pr.photo;
  } else {
    $(".about-photo").remove();
    $(".about-grid").classList.add("no-photo");
  }
  $("#about-background").textContent = pr.background;
  $("#about-interests").innerHTML = pr.interests.map((t) => `<li>${esc(t)}</li>`).join("");
  $("#about-strengths").innerHTML = pr.strengths.map((t) => `<li>${esc(t)}</li>`).join("");
  $("#about-experience").innerHTML = pr.experience.map((t) => `<li>${esc(t)}</li>`).join("");

  // Education
  $("#education-list").innerHTML = SITE.education
    .map(
      (e) => `<li class="tl-item">
        <span class="tl-dates">${esc(e.dates)}</span>
        <div class="tl-body">
          <h3>${esc(e.level)}</h3>
          <p class="tl-inst">${esc(e.institution)}</p>
          <p class="tl-field">${esc(e.field)}</p>
        </div>
      </li>`
    )
    .join("");

  // Albums + filters
  const cats = ["All", ...new Set(SITE.albums.map((a) => a.category))];
  const filters = $("#album-filters");
  filters.innerHTML = cats
    .map((c, i) => `<button class="filter${i === 0 ? " active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
    .join("");
  const drawAlbums = (cat) => {
    $("#album-grid").innerHTML = SITE.albums
      .filter((a) => cat === "All" || a.category === cat)
      .map(
        (a) => `<a class="album-card${hasImg(a.cover) ? "" : " no-photo"}" href="album.html?id=${encodeURIComponent(a.id)}">
          ${hasImg(a.cover) ? `<div class="album-cover"><img src="${esc(a.cover)}" alt="${esc(a.title)}" loading="lazy"></div>` : ""}
          <div class="album-info">
            <span class="album-meta">${esc(a.category)}${a.photos.length ? ` · ${a.photos.length} photos` : ""}</span>
            <h3>${esc(a.title)}</h3>
            ${hasImg(a.cover) ? "" : `<p class="album-desc-short">${esc(a.description)}</p><span class="card-link">View album →</span>`}
          </div>
        </a>`
      )
      .join("");
  };
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter");
    if (!btn) return;
    filters.querySelectorAll(".filter").forEach((b) => b.classList.toggle("active", b === btn));
    drawAlbums(btn.dataset.cat);
  });
  drawAlbums("All");

  // Videos
  $("#video-grid").innerHTML = SITE.videos
    .map(
      (v) => hasImg(v.cover)
        ? `<a class="video-card" href="${esc(v.url)}" target="_blank" rel="noopener">
        <div class="video-cover">
          <img src="${esc(v.cover)}" alt="${esc(v.title)}" loading="lazy">
          <span class="video-platform">${esc(v.platform)}</span>
          <span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        </div>
        <h3>${esc(v.title)}</h3>
        <p>${esc(v.description)}</p>
      </a>`
        : `<a class="video-card no-photo" href="${esc(v.url)}" target="_blank" rel="noopener">
        <span class="video-platform">${esc(v.platform)}</span>
        <h3>${esc(v.title)}</h3>
        <p>${esc(v.description)}</p>
        <span class="card-link">Watch on ${esc(v.platform)} →</span>
      </a>`
    )
    .join("");

  // Activities
  $("#activity-list").innerHTML = SITE.activities
    .map(
      (a) => `<article class="activity${hasImg(a.image) ? "" : " no-photo"}">
        ${hasImg(a.image) ? `<div class="activity-img"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy"></div>` : ""}
        <div class="activity-body">
          <span class="activity-date">${esc(a.date)}</span>
          <h3>${esc(a.title)}</h3>
          <p class="activity-role">${esc(a.role)}</p>
          <p>${esc(a.description)}</p>
        </div>
      </article>`
    )
    .join("");

  // Socials
  $("#social-grid").innerHTML = SITE.socials
    .filter((s) => s.url)
    .map(
      (s) => `<a class="social-card" href="${esc(s.url)}" ${s.url.startsWith("mailto:") ? "" : 'target="_blank" rel="noopener"'}>
        <span class="social-icon">${ICONS[s.name] || ""}</span>
        <span class="social-text"><strong>${esc(s.name)}</strong><span>${esc(s.handle)}</span></span>
        <span class="social-arrow">→</span>
      </a>`
    )
    .join("");

  setupNav();
  setupHeroScroll();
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

/* ---------- Album page ---------- */
function renderAlbum() {
  const id = new URLSearchParams(location.search).get("id");
  const idx = SITE.albums.findIndex((a) => a.id === id);
  const album = SITE.albums[idx];

  if (!album) {
    $("#album-title").textContent = "Album not found";
    $("#album-desc").innerHTML = 'Go back to <a href="index.html#albums">all albums</a>.';
    return;
  }

  document.title = `${album.title} — ${SITE.name}`;
  $("#album-cat").textContent = album.category;
  $("#album-title").textContent = album.title;
  $("#album-desc").textContent = album.description;
  $("#album-count").textContent = album.photos.length ? `${album.photos.length} photos` : "";

  const photos = album.photos.filter(hasImg);
  $("#album-photos").innerHTML = photos
    .map(
      (src, i) => `<button class="masonry-item" data-i="${i}" aria-label="Open photo ${i + 1}">
        <img src="${esc(src)}" alt="${esc(album.title)} photo ${i + 1}" loading="lazy">
      </button>`
    )
    .join("");

  const prev = SITE.albums[(idx - 1 + SITE.albums.length) % SITE.albums.length];
  const next = SITE.albums[(idx + 1) % SITE.albums.length];
  if (SITE.albums.length > 1) {
    $("#album-nav").innerHTML = `
      <a href="album.html?id=${encodeURIComponent(prev.id)}"><span>← Previous album</span><strong>${esc(prev.title)}</strong></a>
      <a href="album.html?id=${encodeURIComponent(next.id)}" class="right"><span>Next album →</span><strong>${esc(next.title)}</strong></a>`;
  }

  // ยังไม่มีรูปในอัลบั้มนี้: แสดงข้อความแทน และไม่ต้องเปิด lightbox
  if (!photos.length) {
    $("#album-photos").insertAdjacentHTML("beforebegin", '<p class="album-empty">Photos coming soon.</p>');
    return;
  }

  // Lightbox
  const lb = $("#lightbox");
  const img = $(".lb-img", lb);
  const counter = $(".lb-counter", lb);
  let cur = 0;
  const show = (i) => {
    cur = (i + photos.length) % photos.length;
    img.src = photos[cur];
    img.alt = `${album.title} photo ${cur + 1}`;
    counter.textContent = `${cur + 1} / ${photos.length}`;
  };
  const open = (i) => {
    show(i);
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  };
  const close = () => {
    lb.hidden = true;
    document.body.style.overflow = "";
  };

  $("#album-photos").addEventListener("click", (e) => {
    const item = e.target.closest(".masonry-item");
    if (item) open(+item.dataset.i);
  });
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
}

fillCommon();
if ($("#album-photos")) renderAlbum();
else renderHome();
