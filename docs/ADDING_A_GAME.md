# วิธีเพิ่มตลับเกมใหม่ลงใน KADE (Adding a New Game Cartridge)

KADE ถูกออกแบบให้เป็น **Modular Web Game Portal** ที่รองรับเกมทุกเทคโนโลยีบนเว็บ ทั้ง **2D (HTML5 Canvas, Phaser, PixiJS)**, **3D (Three.js, WebGL, Babylon.js)**, **Game Engine Exports (Godot HTML5, Unity WebGL)** รวมถึงเกม **เล่นคนเดียวและเกมออนไลน์ (WebSocket / WebRTC / Seed Challenge)** โดยไม่ต้องแก้โค้ดฝั่ง Portal Shell

---

## ขั้นตอนการเพิ่มเกมใหม่ (3 ขั้นตอน)

### 1. สร้างโฟลเดอร์เกมใต้ `public/games/<slug>/`
ตัวอย่างเช่น `public/games/cyber-drift/`:
```text
public/games/cyber-drift/
├── index.html       # ไฟล์เริ่มต้นของเกม (โหลด ../../sdk/kade-sdk.js)
├── manifest.json    # ข้อมูลเวอร์ชันและความสามารถของตลับเกม
├── cover.jpg        # ภาพปกเกมสัดส่วน 16:9 (แนะนำ 1280×720)
└── ...              # ไฟล์ JS, CSS, WASM, 3D Models, Audio ของเกมนั้นๆ
```

### 2. เชื่อมต่อ `KadeSDK v1.0` ในเกมของคุณ
ใส่สคริปต์ `<script src="../../sdk/kade-sdk.js"></script>` ใน `index.html` แล้วเรียกใช้:

```js
// 1. รับค่าเริ่มต้นจากพอร์ทัล (เสียง, เซฟเก่า, คะแนนสูงสุด, โค้ดห้อง ?room=)
KadeSDK.onInit((init) => {
  setMuted(init.muted);
  if (init.roomCode) {
    joinOnlineRoom(init.roomCode); // รองรับลิงก์ชวนเพื่อนอัตโนมัติ
  }
  if (init.savedState) {
    restoreSave(init.savedState);
  }
});

// 2. เชื่อมปุ่มควบคุมจากแถบด้านบนของพอร์ทัล
KadeSDK.onPause(() => pauseGameLoop());
KadeSDK.onResume(() => resumeGameLoop());
KadeSDK.onMuteChange((muted) => setMuted(muted));
KadeSDK.onRestart(() => resetRun());

// 3. ส่งคะแนน / เซฟเกม / เหรียญรางวัล / โค้ดห้องกลับพอร์ทัล
KadeSDK.submitScore({ score: 4200, stage: 3, isFinal: true });
KadeSDK.saveState({ level: 3, inventory: ['laser'] });
KadeSDK.unlockAchievement('first_win');
KadeSDK.announceRoomCode('ROOM-9421');

// 4. แจ้งพอร์ทัลเมื่อเกมโหลดเสร็จเพื่อปิดหน้า Bootloader
KadeSDK.ready({ capabilities: ['score', 'save-state', 'online-multiplayer'] });
```

### 3. ลงทะเบียนใน `public/games/catalog.json` และตรวจสอบ
เพิ่มอ็อบเจกต์เกมใหม่ในอาเรย์ `games` ของ `public/games/catalog.json` จากนั้นรันคำสั่งตรวจสอบ:

```bash
npm run validate:games
```

หากขึ้น `✅ Validated ... game cartridge(s) successfully.` แสดงว่าเกมพร้อมปรากฏในคลังและโหลดแบบ Lazy Load ทันที!
