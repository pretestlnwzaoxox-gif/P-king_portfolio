/* =========================================================
   SITE CONTENT — edit everything here.

   ภาษา: ข้อความที่แปลได้เขียนเป็น { en: "English", th: "ภาษาไทย" }
   ถ้าใส่เป็นข้อความเดียว (ไม่มี en/th) จะแสดงเหมือนกันทั้งสองภาษา

   รูปภาพ: ตอนนี้เว้นว่างไว้ทั้งหมด (เว็บแสดงเฉพาะตัวอักษร)
   เพิ่มรูปทีหลังได้โดยใส่ไฟล์ไว้ในโฟลเดอร์ /images แล้วใส่ path เช่น
     cover: "../images/albums/portraits/cover.jpg"
     photos: ["../images/albums/portraits/01.jpg", "../images/albums/portraits/02.jpg"]
   ช่องไหนใส่รูปแล้ว เว็บจะแสดงรูปให้อัตโนมัติ

   รูปจาก Supabase Storage (ตั้งค่า bucket ใน js/supabase.js):
     cover: "albums/portraits/cover.jpg"     ← path ใน bucket ไม่ต้องมี ../
     photos: ["albums/portraits/01.jpg"]
     (activities ดึงจากตารางใน Supabase อัตโนมัติ — ข้อมูลด้านล่างใช้เมื่อโหลดไม่ได้)
     profile.photo: "about/profile.jpg"      ← รูปโปรไฟล์ About Me
   ========================================================= */

const SITE = {
  name: "Patipan kamkueang",
  role: { en: "Photographer / Content Creator", th: "ช่างภาพ / คอนเทนต์ครีเอเตอร์" },
  tagline: {
    en: "Capturing light, people and stories — one frame at a time.",
    th: "เก็บแสง ผู้คน และเรื่องราว ทีละเฟรม",
  },
  intro: {
    en: "Patipan Khamkhrueang (Sotus), 23, is an executive with a clear vision for social media content and its strategic direction.This website showcases the team’s body of work—ranging from portraits for college students to narrative-driven content produced under the Tier banner.It reflects a collaborative culture where everyone contributes, while also serving as a platform for me to express my own identity.",
    th: "ช่างภาพและคอนเทนต์ครีเอเตอร์ที่หลงใหลการเปลี่ยนช่วงเวลาจริงให้เป็นภาพและวิดีโอสั้นที่คนดูแล้วรู้สึกได้ ถ่ายพอร์ตเทรต งานอีเวนต์ และไลฟ์สไตล์ พร้อมทำคอนเทนต์ที่กล้า จริงใจ และเต็มไปด้วยพลัง",
  },

  // รูปตัวคุณ 3 รูปสำหรับหน้าปก เช่น
  // { src: "../images/hero/01.jpg", alt: "Portrait of me" },
  heroPhotos: [
    // cutout = PNG ลบพื้นหลัง ขนาดเท่ารูป src เป๊ะ → วางทับให้คนอยู่หน้าคำว่า PORTFOLIO
    {src: "../images/drive-download-20261217T061543Z-1-001/IMG_2850.JPG", cutout: "../images/IMG_2850.png", alt: "GOJO SATORU"},
    {src: "../images/drive-download-20261217T061543Z-1-001/IMG_2861.JPG", alt: "GOJO SATORU"},
    {src: "../images/drive-download-20261217T061543Z-1-001/IMG_3127.JPG", alt: "GOJO SATORU"},
  ],

  // รูปที่เลื่อนจางๆ จากขวาไปซ้ายอยู่ข้างหลังส่วน About Me (ใส่กี่รูปก็ได้ แนะนำ 6–10 รูป)
  aboutBgPhotos: [
    "../images/drive-download-20261217T061543Z-1-001/IMG_2868.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_2888.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_2898.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_2904.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_2969.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_3031.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_3082.JPG",
    "../images/drive-download-20261217T061543Z-1-001/IMG_3142.JPG",
  ],

  // โลโก้แอป/เครื่องมือ ใต้หน้าปก (เลื่อนวนจากขวาไปซ้าย)
  //   name  = ชื่อที่แสดงใต้ไอคอน
  //   logo  = ไฟล์โลโก้ เช่น "../images/logos/lightroom.png" (แนะนำ PNG/SVG พื้นใส สี่เหลี่ยมจัตุรัส)
  //           เว้น "" ไว้ได้ → แสดงตัวย่อ (short) ในกรอบไอคอนแทน
  //   short = ตัวย่อ 1–2 ตัวอักษร ใช้เมื่อยังไม่มีรูปโลโก้
  tools: [
    { name: "Lightroom",    short: "Lr", logo: "" },
    { name: "Photoshop",    short: "Ps", logo: "" },
    { name: "Premiere Pro", short: "Pr", logo: "" },
    { name: "CapCut",       short: "Cc", logo: "" },
    { name: "TikTok",       short: "Tk", logo: "" },
    { name: "Instagram",    short: "Ig", logo: "" },
  ],

  profile: {
    // รูปโปรไฟล์อยู่ใน html/index.html (ไฟชล์ images/about/profile.jpg)
    background: {
      en: "Patipan Khamkhrueang (Sotus), 23, is an executive with a clear vision for social media content and its strategic direction.This website showcases the team’s body of work—ranging from portraits for college students to narrative-driven content produced under the Tier banner.It reflects a collaborative culture where everyone contributes, while also serving as a platform for me to express my own identity.",
      th: "สวัสดีครับ ผมชื่อ ปฏิภาณ คำเครื่อง (โซตัส) อายุ 23 ปี มีความสนใจด้านการถ่ายภาพและการสร้างสรรค์คอนเทนต์บนโซเชียลมีเดียเว็บไซต์นี้รวบรวมผลงานของผม ทั้งการถ่ายภาพพอร์ตเทรต รับปริญญา แฟชั่น รวมถึงคอนเทนต์ด้านการเล่าเรื่อง การจัดเทียร์ลิสต์ การประชาสัมพันธ์ข่าวสารในมหาวิทยาลัย การโปรโมตอีเวนต์ และเบื้องหลังการถ่ายภาพขอบคุณทุกท่านที่เข้ามาเยี่ยมชมผลงานและทำความรู้จักตัวตนของผมผ่านเว็บไซต์แห่งนี้ครับ",
    },
    interests: [
      { en: "Portrait photography", th: "ถ่ายภาพบุคคล" },
      { en: "Street & travel", th: "สตรีทและท่องเที่ยว" },
      { en: "Short-form video", th: "วิดีโอสั้น" },
      { en: "Color grading", th: "การเกรดสี" },
      { en: "Visual storytelling", th: "เล่าเรื่องด้วยภาพ" },
    ],
    strengths: [
      { en: "Directing people so they look natural on camera", th: "กำกับให้แบบดูเป็นธรรมชาติหน้ากล้อง" },
      { en: "Fast turnaround from shoot to edit", th: "ถ่ายและตัดต่อเสร็จไว" },
      { en: "Strong eye for color, light and composition", th: "มีสายตาเรื่องสี แสง และองค์ประกอบภาพ" },
      { en: "Planning content that fits each platform", th: "วางแผนคอนเทนต์ให้เหมาะกับแต่ละแพลตฟอร์ม" },
    ],
    experience: [
      { en: "3+ years of photography for events and portraits", th: "ถ่ายภาพงานอีเวนต์และพอร์ตเทรตมากกว่า 3 ปี" },
      { en: "Content creation for small businesses and personal brand", th: "ทำคอนเทนต์ให้ธุรกิจขนาดเล็กและแบรนด์ส่วนตัว" },
      { en: "Editing in Lightroom, Photoshop, Premiere Pro and CapCut", th: "ตัดต่อและแต่งภาพด้วย Lightroom, Photoshop, Premiere Pro และ CapCut" },
    ],
  },

  // Oldest first (chronological order)
  education: [
    {
      level: { en: "Bachelor's Degree", th: "ปริญญาตรี" },
      institution: { en: "MAHASARAKHAM University", th: "มหาวิทยาลัยมหาสารคาม " },
      field: { en: "Creative Media ", th: "สื่อนฤมิต" },
      dates: "2023 – 2026",
    },
    {
      level: { en: "High School", th: "มัธยมศึกษาตอนปลาย" },
      institution: { en: "klonghadpitayakom School ", th: "โรงเรียนคลองหาดพิทยาคม" },
      field: { en: "Science – Mathematics Program", th: "แผนการเรียนวิทย์ – คณิต" },
      dates: "2019 – 2022",
    },
    
  ],

  // Set any url to "" to hide that channel
  socials: [
    { name: "Instagram", handle: "@sotustoryz", url: "https://www.instagram.com/sotustoryz?lqvp=MTdqemZtNjlzeGh0YQ==" },
    { name: "TikTok", handle: "@sotustoryz", url: "https://www.tiktok.com/@sotustoryz?_r=1&_t=ZS-9CF9OiU0GSi" },
    { name: "Facebook", handle: "ปฏิภาณ คำเครื่อง", url: "https://www.facebook.com/share/1J4RDHPuyH/" },
    { name: "YouTube", handle: "Your Channel", url: "https://youtube.com/@yourchannel" },
  ],

  // Each album opens album.html?id=<id>
  // category ใช้ en เป็นตัวจัดกลุ่มปุ่มกรอง — อัลบั้มหมวดเดียวกันต้องใช้ en ตรงกัน
  albums: [
    {
      id: "portraits",
      type: "portrait",   // ดึงรูปจากกิจกรรมใน Supabase ที่ type = "portrait"
      title: { en: "Portraits", th: "พอร์ตเทรต" },
      category: { en: "People", th: "บุคคล" },
      description: {
        en: "Natural-light portraits of friends, creatives and clients.",
        th: "ภาพพอร์ตเทรตแสงธรรมชาติของเพื่อน ครีเอทีฟ และลูกค้า",
      },
      cover: "",
      photos: [],
    },
    {
      id: "events",
      type: "event",      // ดึงรูปจากกิจกรรมใน Supabase ที่ type = "event"
      title: { en: "Events", th: "อีเวนต์" },
      category: { en: "Events", th: "อีเวนต์" },
      description: {
        en: "Concerts, ceremonies and campus events.",
        th: "คอนเสิร์ต พิธีการ และกิจกรรมในมหาวิทยาลัย",
      },
      cover: "",
      photos: [],
    },
    
  ],

  videos: [
    {
      title: { en: "A day behind the camera", th: "หนึ่งวันหลังกล้อง" },
      description: { en: "Vlog of a full event shoot, start to finish.", th: "วล็อกถ่ายงานอีเวนต์ตั้งแต่ต้นจนจบ" },
      platform: "TikTok",
      cover: "../images/1.png",
      url: "https://www.tiktok.com/@sotustoryz/video/7687520046117031188?_r=1&refer=player_v1&referer_video_id=7687520046117031188&referrer_url=https%3A%2F%2Fwww.tiktok.com%2Fplayer%2Fv1%2F7687520046117031188%3Fautoplay%3D1%26music_info%3D0%26rel%3D0&utm_campaign=&utm_source=unknown",
    },
    {
      title: { en: "3 portrait lighting tricks", th: "3 เทคนิคจัดแสงถ่ายพอร์ตเทรต" },
      description: { en: "Quick tips using only window light.", th: "ทริคสั้นๆ ใช้แค่แสงจากหน้าต่าง" },
      platform: "TIKTOK",
      cover: "../images/1(1).png",
      url: "https://www.tiktok.com/@sotustoryz/video/7719457374636936469?_r=1&_t=ZS-9CIj8LI0k5d",
    },
    {
      title: { en: "Night street walk", th: "เดินถ่ายสตรีทยามค่ำ" },
      description: { en: "Cinematic street footage in the city.", th: "ฟุตเทจสตรีทในเมืองสไตล์ซีเนมาติก" },
      platform: "TikTok",
      cover: "../images/2(1).png",
      url: "https://www.tiktok.com/@sotustoryz/video/7633076648157433108?_r=1&_t=ZS-9CIjF45NQA8",
    },
    {
      title:{en: "Quick color grading tips", th: "ทริคเกรดสีสั้นๆ"},
      description:{en: "How to make your photos pop with color.", th: "ทำให้ภาพของคุณโดดเด่นด้วยสี"},
      platform:"Instagram",
      cover:"../images/2.png",
      url:"https://www.instagram.com/reel/DdgFDPqxwI5/?gwpx=NXVjYTN5eGMwNDZv",
    }
    
  ],

  // Newest first
  activities: [
    {
      title: { en: "Official Photographer — University Graduation", th: "ช่างภาพทางการ — งานรับปริญญา" },
      role: { en: "Lead photographer", th: "หัวหน้าช่างภาพ" },
      date: "2024",
      photos: [],   // รูปกิจกรรม เช่น ["../images/activities/grad-01.jpg", "../images/activities/grad-02.jpg"]
      description: {
        en: "Covered the ceremony and portraits for 300+ graduates with a team of four.",
        th: "ถ่ายพิธีและภาพบัณฑิตกว่า 300 คน ร่วมกับทีมงาน 4 คน",
      },
    },
    {
      title: { en: "Music Festival Content Team", th: "ทีมคอนเทนต์เทศกาลดนตรี" },
      role: { en: "Photo & short-form video", th: "ภาพนิ่งและวิดีโอสั้น" },
      date: "2023",
      photos: [],   // รูปกิจกรรม เช่น ["../images/activities/grad-01.jpg", "../images/activities/grad-02.jpg"]
      description: {
        en: "Shot and edited same-day reels and photo recaps for the festival's social channels.",
        th: "ถ่ายและตัดต่อรีลส์กับภาพสรุปงานแบบวันต่อวัน ให้ช่องทางโซเชียลของเทศกาล",
      },
    },
    {
      title: { en: "Lightroom & Color Grading Workshop", th: "เวิร์กช็อป Lightroom และการเกรดสี" },
      role: { en: "Participant", th: "ผู้เข้าร่วม" },
      date: "2023",
      photos: [],   // รูปกิจกรรม เช่น ["../images/activities/grad-01.jpg", "../images/activities/grad-02.jpg"]
      description: {
        en: "Two-day training on professional editing workflows and color theory.",
        th: "อบรม 2 วัน เรื่องขั้นตอนการแต่งภาพระดับมืออาชีพและทฤษฎีสี",
      },
    },
    {
      title: { en: "Local Café Brand Campaign", th: "แคมเปญแบรนด์คาเฟ่ท้องถิ่น" },
      role: { en: "Photographer / Creator", th: "ช่างภาพ / ครีเอเตอร์" },
      date: "2022",
      photos: [],   // รูปกิจกรรม เช่น ["../images/activities/grad-01.jpg", "../images/activities/grad-02.jpg"]
      description: {
        en: "Created product photos and TikTok content for a new menu launch.",
        th: "ถ่ายภาพสินค้าและทำคอนเทนต์ TikTok สำหรับเปิดตัวเมนูใหม่",
      },
    },
  ],
};
