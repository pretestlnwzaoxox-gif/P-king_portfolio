/* =========================================================
   i18n.js — สลับภาษา ไทย / อังกฤษ

   - ข้อความคงที่ในหน้า HTML (เมนู หัวข้อ ปุ่ม) อยู่ใน I18N ด้านล่าง
     แล้วผูกกับ HTML ด้วย data-i18n="key"
   - ข้อความเนื้อหา (ประวัติ อัลบั้ม วิดีโอ ฯลฯ) อยู่ใน data.js
     เขียนเป็น { en: "...", th: "..." }
   - ภาษาที่เลือกจะถูกจำไว้ (localStorage) ครั้งแรกจะดูจากภาษาของเบราว์เซอร์
   ========================================================= */

const I18N = {
  en: {
    "nav.about": "About",
    "nav.education": "Education",
    "nav.photos": "Photos",
    "nav.videos": "Videos",
    "nav.activities": "Activities",
    "nav.contact": "Contact",
    "nav.menu": "Open menu",
    "lang.label": "Language",

    "hero.hello": "Hello, I'm",
    "hero.viewWork": "View my work",
    "hero.contact": "Contact me",

    "about.title": "About Me",
    "about.interests": "Interests",
    "about.strengths": "Strengths",
    "about.experience": "Experience",
    "about.photoAlt": "Profile photo",
    "about.kicker": "Who I am",
    "about.photoSoon": "Photo coming soon",
    "tools.title": "Tools & Platforms",

    "education.title": "Education",

    "albums.title": "Photo Albums",
    "albums.all": "All",
    "albums.view": "View album →",
    "albums.count": "{n} photos",
    "albums.soon": "Photos coming soon",
    "activities.sample": "Sample photo {n}",
    "albums.prevPhoto": "Previous photo",
    "albums.nextPhoto": "Next photo",
    "albums.slide": "Photo {n} of {total}",

    "videos.title": "Video Content",
    "videos.watch": "Watch on {p} →",
    "videos.play": "Play video: {title}",

    "activities.title": "Activities & Experience",
    "activities.empty": "No activities yet.",
    "activities.viewAll": "View all {n} photos →",

    "contact.title": "Let's Work Together",
    "contact.lead": "Want a shoot, a collab, or content for your brand? Follow my work or send me a message.",

    "footer.rights": "All rights reserved.",
    "footer.top": "Back to top ↑",
    "footer.contact": "Contact me →",

    "album.back": "← All albums",
    "album.empty": "Photos coming soon.",
    "album.notFound": "Album not found",
    "album.goBack": "Go back to <a href=\"index.html#albums\">all albums</a>.",
    "album.prev": "← Previous album",
    "album.next": "Next album →",
    "album.photoAlt": "{title} photo {n}",
    "album.openPhoto": "Open photo {n}",

    "lb.close": "Close",
    "lb.prev": "Previous photo",
    "lb.next": "Next photo",
  },

  th: {
    "nav.about": "เกี่ยวกับ",
    "nav.education": "การศึกษา",
    "nav.photos": "ภาพถ่าย",
    "nav.videos": "วิดีโอ",
    "nav.activities": "กิจกรรม",
    "nav.contact": "ติดต่อ",
    "nav.menu": "เปิดเมนู",
    "lang.label": "ภาษา",

    "hero.hello": "สวัสดี, นี่คือ",
    "hero.viewWork": "ดูผลงาน",
    "hero.contact": "ติดต่องาน",

    "about.title": "เกี่ยวกับฉัน",
    "about.interests": "ความสนใจ",
    "about.strengths": "จุดแข็ง",
    "about.experience": "ประสบการณ์",
    "about.photoAlt": "รูปโปรไฟล์",
    "about.kicker": "ตัวตนของฉัน",
    "about.photoSoon": "รูปภาพเร็วๆ นี้",
    "tools.title": "เครื่องมือและแพลตฟอร์มที่ใช้",

    "education.title": "การศึกษา",

    "albums.title": "อัลบั้มภาพ",
    "albums.all": "ทั้งหมด",
    "albums.view": "ดูอัลบั้ม →",
    "albums.count": "{n} ภาพ",
    "albums.soon": "รูปภาพเร็วๆ นี้",
    "activities.sample": "รูปตัวอย่าง {n}",
    "albums.prevPhoto": "ภาพก่อนหน้า",
    "albums.nextPhoto": "ภาพถัดไป",
    "albums.slide": "ภาพที่ {n} จาก {total}",

    "videos.title": "วิดีโอคอนเทนต์",
    "videos.watch": "ดูบน {p} →",
    "videos.play": "เล่นคลิป: {title}",

    "activities.title": "กิจกรรมและประสบการณ์",
    "activities.empty": "ยังไม่มีกิจกรรม",
    "activities.viewAll": "ดูรูปทั้งหมด {n} ภาพ →",

    "contact.title": "มาร่วมงานกัน",
    "contact.lead": "อยากได้ช่างภาพ ชวนทำคอลแลบ หรือต้องการคอนเทนต์ให้แบรนด์? ติดตามผลงานหรือส่งข้อความมาได้เลย",

    "footer.rights": "สงวนลิขสิทธิ์",
    "footer.top": "กลับขึ้นด้านบน ↑",
    "footer.contact": "ติดต่อ →",

    "album.back": "← อัลบั้มทั้งหมด",
    "album.empty": "กำลังเพิ่มรูปภาพ เร็วๆ นี้",
    "album.notFound": "ไม่พบอัลบั้มนี้",
    "album.goBack": "กลับไปที่ <a href=\"index.html#albums\">อัลบั้มทั้งหมด</a>",
    "album.prev": "← อัลบั้มก่อนหน้า",
    "album.next": "อัลบั้มถัดไป →",
    "album.photoAlt": "{title} ภาพที่ {n}",
    "album.openPhoto": "เปิดภาพที่ {n}",

    "lb.close": "ปิด",
    "lb.prev": "ภาพก่อนหน้า",
    "lb.next": "ภาพถัดไป",
  },
};

const LANGS = ["th", "en"];
const LANG_KEY = "lang";

function detectLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch (e) {}
  const prefs = navigator.languages || [navigator.language || "en"];
  return prefs.some((l) => String(l).toLowerCase().startsWith("th")) ? "th" : "en";
}

let LANG = detectLang();

/* ข้อความคงที่: t("nav.about") หรือ t("albums.count", { n: 5 }) */
function t(key, vars = {}) {
  const s = (I18N[LANG] && I18N[LANG][key]) ?? I18N.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
}

/* ข้อความเนื้อหาจาก data.js: tr({ en: "...", th: "..." }) หรือ tr("ข้อความเดียว") */
function tr(v) {
  if (v && typeof v === "object" && !Array.isArray(v)) return v[LANG] ?? v.en ?? "";
  return v ?? "";
}

/* ใส่คำแปลให้ทุก element ที่มี data-i18n / data-i18n-aria / data-i18n-alt */
function applyStaticI18n(root = document) {
  document.documentElement.lang = LANG;
  root.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  root.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  root.querySelectorAll("[data-i18n-alt]").forEach((el) => el.setAttribute("alt", t(el.dataset.i18nAlt)));
  root.querySelectorAll(".lang-switch button[data-lang]").forEach((b) => {
    const on = b.dataset.lang === LANG;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on);
  });
}

/* ปุ่ม TH | EN — เรียก onChange() เพื่อวาดเนื้อหาใหม่หลังเปลี่ยนภาษา */
function setupLangSwitch(onChange) {
  document.querySelectorAll(".lang-switch").forEach((sw) =>
    sw.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lang]");
      if (!btn || btn.dataset.lang === LANG) return;
      LANG = btn.dataset.lang;
      try {
        localStorage.setItem(LANG_KEY, LANG);
      } catch (err) {}
      applyStaticI18n();
      onChange();
    })
  );
}
