# KADE — Retro Modern Arcade Web Game Portal

พอร์ทัลรวมเกมบนเว็บสไตล์ **Retro Modern Arcade** ออกแบบให้เล่นลื่นไหลทั้งบน **iPad (ทัชสกรีน)** และ **Desktop** โดยโหลดไฟล์เกมแต่ละเกมแบบ **Lazy Cartridge** แยกอิสระผ่าน Sandboxed Runtime และสื่อสารกับเว็บหลักด้วย **KadeSDK v1.0**

## คุณสมบัติหลัก
- **Lazy-Loaded Cartridge Runtime:** หน้าคลังเกมโหลดเฉพาะ `catalog.json` และภาพปก เกมแต่ละเกมจะถูกโหลดเมื่อกดเข้าเล่นและคืนหน่วยความจำทันทีเมื่อออก
- **รองรับเกมทุกระดับ (2D / 3D / Solo / Online):** พร้อมสิทธิ์ `fullscreen`, `gamepad`, `pointer-lock`, `autoplay`, `clipboard-write` และระบบส่งต่อ `?room=CODE` เข้าเกมผ่าน `KadeSDK`
- **KadeSDK v1.0 Bridge:** เชื่อมคะแนนสูงสุด, เซฟเกม, เหรียญรางวัล, พัก/เล่นต่ออัตโนมัติเมื่อสลับแท็บ, และปุ่มปิดเสียงรวม
- **LocalStorage + Backup Export/Import:** เก็บข้อมูลในเครื่องพร้อมส่งออก/นำเข้าไฟล์ `.json` ข้ามอุปกรณ์ได้ (และออกแบบ `PortalStorageAdapter` ไว้พร้อมต่อ Cloud/Leaderboard ในอนาคต)
- **เกมเรือธง `Volt Breaker DX`:** เกม Action-Roguelite ทำลายบล็อกและบอสคอร์ 60fps พร้อมแถบทัชสกรีนด้านล่างไม่บังจอ, ระบบ Snap-Parry Overdrive, การ์ดอัปเกรดระหว่างด่าน, เสียงสังเคราะห์ Web Audio และ Seed Challenge

## คำสั่งใช้งาน
```bash
npm install
npm run dev            # รันเซิร์ฟเวอร์พัฒนา
npm run validate:games # ตรวจความสมบูรณ์ของ catalog และไฟล์เกมทั้งหมด
npm test               # รัน Unit Tests (Storage, Catalog, SDK Bridge)
npm run build          # คอมไพล์ TypeScript และสร้าง Production Bundle
```

ดูวิธีเพิ่มเกมใหม่ได้ที่ [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md)
