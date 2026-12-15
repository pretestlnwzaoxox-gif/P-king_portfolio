ภาพที่แนบมาคือ design reference ของเว็บ portfolio
ช่วยออกแบบเว็บของฉันใหม่ให้มีสไตล์เดียวกับภาพนี้ แต่ใช้ข้อมูลของฉันเอง
ห้ามใช้ชื่อหรือข้อความใดๆ จาก template (เช่น "Arden Vale")

## ขั้นตอนแรก (ก่อนแก้อะไร)
- อ่านไฟล์ในโปรเจกต์ทั้งหมดก่อน แล้วสรุปให้ฟังว่ามีไฟล์อะไร และแต่ละส่วนทำงานอย่างไร
- ห้ามทำโค้ดเชื่อมต่อ Supabase ที่มีอยู่พัง (เช่นการดึงข้อมูล activities และรูปจาก Storage)
- ใช้ HTML + CSS + JavaScript ธรรมดาเหมือนเดิม ไม่ต้องเพิ่ม framework

## Design System
สี (ทำเป็น CSS variables ใน :root)
- --red: #C1121F (สีหลัก ใช้กับหัวข้อ ตัวเขียน และไอคอน)
- --black: #111111
- --paper: #F6F5F2 (สีพื้นหลังหลัก ขาวอมครีม)
- --gray: #5A5A5A (เนื้อหารอง)
- --line: rgba(193,18,31,0.25) (เส้นคั่น)

ฟอนต์ (Google Fonts)
- หัวข้อ: "Anton" ตัวพิมพ์ใหญ่ทั้งหมด line-height 0.9
- ตัวเขียนลายมือ: "Mrs Saint Delafield" สีแดง ใช้เป็นคำประดับเล็กๆ ข้างหัวข้อ
- เนื้อหา: "Inter" ขนาด 15–16px line-height 1.6

องค์ประกอบที่ต้องใช้ซ้ำทั้งเว็บ
- พื้นหลังมี texture กระดาษหรือหนังสือพิมพ์จางๆ (opacity ประมาณ 0.05 ทำด้วย CSS หรือรูป noise)
- เครื่องหมาย "*" สีแดง (ทำเป็น SVG) วางมุมขวาบนของบาง section
- ทุกหัวข้อ section มีคำตัวเขียนเล็กๆ วางเยื้องอยู่ข้างหรือบนหัวข้อ
  เช่น "content creator", "work", "my story" โดยหมุน -6deg
- รูปบุคคลทั้งหมดเป็นขาวดำ (filter: grayscale(1)) ส่วนรูปผลงานให้คงสีจริงไว้
- ทำ component ที่ใช้ซ้ำได้: .section-title, .script-accent, .asterisk, .red-divider

## Navbar
- ซ้าย: "PATIPAN KAMKUEANG" ฟอนต์ Anton ปิดท้ายด้วยจุดสีแดง
- ขวา: ABOUT, EDUCATION, PHOTOS, VIDEOS, ACTIVITIES และปุ่ม CONTACT พื้นดำ
- เมนูที่ active มีขีดเส้นใต้สีแดง ทำเป็น sticky และพื้นหลังโปร่งเบลอเล็กน้อยตอนเลื่อนลง
- มือถือใช้ hamburger menu แบบเต็มจอ

## Section 1: Hero (ตามแผ่นแรกของภาพ)
- คำว่า "PORTFOLIO" ใหญ่ที่สุดในหน้า สีแดง Anton
  font-size: clamp(80px, 17vw, 280px) จัดกึ่งกลาง
- ตัวเขียน "content creator" วางใต้ขอบซ้ายของ PORTFOLIO
- รูปของฉัน (PNG ตัดพื้นหลัง ขาวดำ) วางกึ่งกลาง ทับครึ่งล่างของคำว่า PORTFOLIO
  ตัวอักษรอยู่ด้านหลังรูป (z-index)
- มุมล่างซ้าย: "PHOTOGRAPHER" / มุมล่างขวา: "PATIPAN KAMKUEANG" ฟอนต์ Anton สีแดง
- "*" สีแดงที่มุมขวาบน
- ความสูง hero อย่างน้อย 100vh

## Section 2: About (ตามแผ่น "ABOUT ME")
- 2 คอลัมน์: ซ้ายเป็นรูปขาวดำ ขวาเป็นข้อความ
- หัวข้อ "ABOUT ME" ใหญ่ ให้รูปทับบางส่วนของตัวอักษร
- ฝั่งขวา: ตัวเขียน "content creator" เล็กๆ ด้านบน
  ตามด้วยชื่อ "PATIPAN K." ตัวใหญ่ แล้วต่อด้วยย่อหน้าแนะนำตัว 2 ย่อหน้า
- ข้างรูปมี tagline ตัวเขียนเอียง เช่น "let's make your story felt — not just seen"
- ปุ่ม VIEW MY WORK (พื้นแดง) และ CONTACT ME (ขอบดำ)

## Section 3: Education (ใช้ layout แผ่น "EXPERIENCE")
- ซ้ายเป็นข้อความ ขวาเป็นรูปขาวดำชิดขอบ section
- หัวข้อ "EDUCATION" มีตัวเขียน "my journey" อยู่ด้านบนขวา
- รายการการศึกษาเป็น timeline: ปี (Anton สีแดง) ชื่อสถาบัน (ตัวหนา) และรายละเอียด (สีเทา)
  คั่นแต่ละรายการด้วยเส้นแดงบางๆ

## Section 4: What I Do (ใช้ layout แผ่น "SERVICES")
- หัวข้อ "WHAT I DO" พร้อมตัวเขียน "services"
- แต่ละแถวมี 3 ส่วน: ชื่อบริการ (Anton สีแดง ชิดซ้าย), "*" อยู่ตรงกลาง, คำอธิบายสั้น (ชิดขวา)
  คั่นแต่ละแถวด้วยเส้นแดงบาง
- รายการ: PORTRAIT PHOTOGRAPHY, EVENT COVERAGE, SHORT-FORM VIDEO, LIFESTYLE CONTENT
- hover ที่แถวแล้วพื้นหลังเป็นแดงจางๆ และ "*" หมุน

## Section 5: Photos (ใช้ layout แผ่น "CONTENT I'VE CREATED")
- ซ้าย (ประมาณ 35%): หัวข้อ "PHOTOS" และ bullet list ประเภทงานที่ถ่าย
- ขวา (ประมาณ 65%): grid รูปแบบ masonry 3 คอลัมน์ ช่องว่างระหว่างรูป 8px รูปขนาดคละกัน
- คลิกรูปแล้วเปิด lightbox แบบเต็มจอ มีปุ่มก่อนหน้า/ถัดไป และกด ESC เพื่อปิด
- รูปทั้งหมดใช้ loading="lazy"

## Section 6: Videos (ตามแผ่น "VIDEOGRAPHY")
- หัวข้อ "VIDEOS" พร้อมตัวเขียน "content creator" และ "*" มุมขวา
- การ์ดวิดีโอแนวตั้งสัดส่วน 9:16 เรียงแถวละ 4 การ์ด มุมโค้ง 12px
  มีไอคอน play สีขาวตรงกลาง
- คลิกแล้วเปิด modal เล่นวิดีโอ (รองรับทั้งไฟล์ mp4 และลิงก์ YouTube/TikTok)
- มือถือให้เลื่อนการ์ดแนวนอนได้ (scroll-snap)

## Section 7: Activities (ดึงข้อมูลจาก Supabase เหมือนเดิม)
- หัวข้อ "ACTIVITIES" พร้อมตัวเขียน "moments"
- การ์ดแต่ละกิจกรรม: รูปปก, วันที่ (สีแดง ตัวเล็ก ตัวพิมพ์ใหญ่), ชื่อ (Anton), คำอธิบายสั้น
- คลิกการ์ดแล้วเปิด gallery รูปทั้งหมดของกิจกรรมนั้น (จากตาราง activity_images)
- มี skeleton loading ระหว่างรอข้อมูล และข้อความ "ยังไม่มีกิจกรรม" ถ้าไม่มีข้อมูล

## Section 8: Stats (ตามแผ่น "SOCIAL MEDIA STATS")
- แถบพื้นสีแดงเต็มความกว้าง ตัวอักษรสีขาว
- ตัวเลขใหญ่ (Anton) 3–4 ตัว เช่น Followers, Views, Projects, Clients
- ตัวเลขนับขึ้นตอนเลื่อนมาเห็น (ใช้ IntersectionObserver)
- ตัวเลขทั้งหมดเก็บไว้ใน object เดียวที่ต้นไฟล์ JS เพื่อให้ฉันแก้เองได้ง่าย

## Section 9: Contact
- หัวข้อใหญ่ "LET'S WORK TOGETHER" พร้อมตัวเขียน "say hello"
- ซ้าย: อีเมล, เบอร์โทร, ลิงก์ Instagram / TikTok / YouTube
- ขวา: ฟอร์ม (ชื่อ, อีเมล, ข้อความ) ช่องกรอกเป็นเส้นใต้สีดำ ปุ่มส่งพื้นแดง
- footer เล็กๆ: © 2026 Patipan Kamkueang

## Animation
- เลื่อนถึง section แล้วค่อยๆ fade และเลื่อนขึ้น (IntersectionObserver ไม่ใช้ library)
- PORTFOLIO ใน hero ค่อยๆ ขยายจาก scale 0.95 เป็น 1 ตอนโหลดหน้า
- เคารพ prefers-reduced-motion (ถ้าผู้ใช้ตั้งลด animation ให้ปิด)

## Responsive
- Breakpoints: 1024px และ 768px
- มือถือ: layout 2 คอลัมน์ทุกอันเปลี่ยนเป็นคอลัมน์เดียว รูปอยู่บน ข้อความอยู่ล่าง
- หัวข้อใหญ่ต้องไม่ล้นจอ ใช้ clamp() ทุกที่
- grid รูปเหลือ 2 คอลัมน์

## ข้อกำหนดอื่น
- รูปไหนที่ฉันยังไม่มี ให้ใช้ placeholder สีเทา พร้อมใส่ comment TODO ระบุว่าต้องใช้รูปแบบไหน
- ใช้ semantic HTML (header, nav, section, footer), รูปทุกรูปมี alt, ปุ่มกดด้วยคีย์บอร์ดได้
- แยกไฟล์ CSS เป็นส่วนๆ และใส่ comment หัวแต่ละ section

## ลำดับการทำงาน
ทำทีละ section แล้วหยุดให้ฉันดูก่อนจะทำ section ถัดไป
เริ่มจาก Design System + Navbar + Hero ก่อน