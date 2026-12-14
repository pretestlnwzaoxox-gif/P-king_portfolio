/* =========================================================
   SITE CONTENT — edit everything here.

   รูปภาพ: ตอนนี้เว้นว่างไว้ทั้งหมด (เว็บแสดงเฉพาะตัวอักษร)
   เพิ่มรูปทีหลังได้โดยใส่ไฟล์ไว้ในโฟลเดอร์ /images แล้วใส่ path เช่น
     cover: "../images/albums/portraits/cover.jpg"
     photos: ["../images/albums/portraits/01.jpg", "../images/albums/portraits/02.jpg"]
   ช่องไหนใส่รูปแล้ว เว็บจะแสดงรูปให้อัตโนมัติ
   ========================================================= */

const SITE = {
  name: "P'King",
  role: "Photographer / Content Creator",
  tagline: "Capturing light, people and stories — one frame at a time.",
  intro:
    "I'm a photographer and content creator who loves turning real moments into images and short videos that people feel. I shoot portraits, events and lifestyle stories, and I make content that's bold, honest and full of energy.",

  // รูปตัวคุณ 3 รูปสำหรับหน้าปก เช่น
  // { src: "../images/hero/01.jpg", alt: "Portrait of me" },
  heroPhotos: [],

  profile: {
    photo: "",             // รูปโปรไฟล์ เช่น "../images/profile.jpg"
    background:
      "I started taking photos with my phone in high school and quickly fell in love with telling stories through images. Since then I've shot for campus events, local brands and friends' projects, while building my own audience on social media.",
    interests: ["Portrait photography", "Street & travel", "Short-form video", "Color grading", "Visual storytelling"],
    strengths: [
      "Directing people so they look natural on camera",
      "Fast turnaround from shoot to edit",
      "Strong eye for color, light and composition",
      "Planning content that fits each platform",
    ],
    experience: [
      "3+ years of photography for events and portraits",
      "Content creation for small businesses and personal brand",
      "Editing in Lightroom, Photoshop, Premiere Pro and CapCut",
    ],
  },

  // Oldest first (chronological order)
  education: [
    {
      level: "High School",
      institution: "Your High School Name",
      field: "Science – Mathematics Program",
      dates: "2017 – 2020",
    },
    {
      level: "Bachelor's Degree",
      institution: "Your University Name",
      field: "Communication Arts — Digital Media",
      dates: "2020 – 2024",
    },
  ],

  // Set any url to "" to hide that channel
  socials: [
    { name: "Instagram", handle: "@yourhandle", url: "https://instagram.com/yourhandle" },
    { name: "TikTok", handle: "@yourhandle", url: "https://tiktok.com/@yourhandle" },
    { name: "Facebook", handle: "Your Page", url: "https://facebook.com/yourpage" },
    { name: "YouTube", handle: "Your Channel", url: "https://youtube.com/@yourchannel" },
    { name: "Email", handle: "you@example.com", url: "mailto:you@example.com" },
  ],

  // Each album opens album.html?id=<id>
  albums: [
    {
      id: "portraits",
      title: "Portraits",
      category: "People",
      description: "Natural-light portraits of friends, creatives and clients.",
      cover: "",
      photos: [],
    },
    {
      id: "events",
      title: "Events",
      category: "Events",
      description: "Concerts, ceremonies and campus events.",
      cover: "",
      photos: [],
    },
    {
      id: "street",
      title: "Street & Travel",
      category: "Travel",
      description: "City corners, markets and trips.",
      cover: "",
      photos: [],
    },
    {
      id: "product",
      title: "Product & Brand",
      category: "Commercial",
      description: "Product shots and brand content for small businesses.",
      cover: "",
      photos: [],
    },
  ],

  // Clicking a video opens the original post in a new tab
  videos: [
    {
      title: "A day behind the camera",
      description: "Vlog of a full event shoot, start to finish.",
      platform: "TikTok",
      cover: "",
      url: "https://tiktok.com/@yourhandle",
    },
    {
      title: "3 portrait lighting tricks",
      description: "Quick tips using only window light.",
      platform: "Instagram",
      cover: "",
      url: "https://instagram.com/yourhandle",
    },
    {
      title: "Night street walk",
      description: "Cinematic street footage in the city.",
      platform: "TikTok",
      cover: "",
      url: "https://tiktok.com/@yourhandle",
    },
    {
      title: "Editing my photos",
      description: "My color grading workflow in Lightroom.",
      platform: "YouTube",
      cover: "",
      url: "https://youtube.com/@yourchannel",
    },
  ],

  // Newest first
  activities: [
    {
      title: "Official Photographer — University Graduation",
      role: "Lead photographer",
      date: "2024",
      image: "",
      description: "Covered the ceremony and portraits for 300+ graduates with a team of four.",
    },
    {
      title: "Music Festival Content Team",
      role: "Photo & short-form video",
      date: "2023",
      image: "",
      description: "Shot and edited same-day reels and photo recaps for the festival's social channels.",
    },
    {
      title: "Lightroom & Color Grading Workshop",
      role: "Participant",
      date: "2023",
      image: "",
      description: "Two-day training on professional editing workflows and color theory.",
    },
    {
      title: "Local Café Brand Campaign",
      role: "Photographer / Creator",
      date: "2022",
      image: "",
      description: "Created product photos and TikTok content for a new menu launch.",
    },
  ],
};
