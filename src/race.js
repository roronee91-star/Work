// 🏁 킥보드 레이스: 회사 블록을 둘러싼 도로(동서남북 네 길) 한 바퀴 코스, 1바퀴(11-25 사용자 요청: 2바퀴는 너무 길다).
// 정문 옆 '🏁 레이스 출발대'에서 참가 → 15초 모집 → 출발선으로 이동 → 3·2·1 → 출발.
// 알림은 참가 · 나가기 · 결승 때만({t:'race'}). 달리는 위치는 평소 상태 메시지 그대로(+ 진행 거리 rp).
// 자기 킥보드가 없으면 레이스 동안 기본 킥보드를 빌려 줌. 레이스 중엔 둘레 도로의 자동차를 통제(world.js).
import * as THREE from 'three';
import { canvasTex } from './building.js';
import { buildSkyCourse, skyProject, skyAt, skyGround } from './skyrace.js';

export const RACE = { A: 60, R: 14, half: 7.2, laps: 1, lobby: 15, count: 3, limit: 240,
  // 11-26 사용자: '물 위에 떠 있어 애매, 물 건너가서 모이게 + 네모 칸에 들어가면 참가' → 정문 개울 건너 앞 광장(부지 밖)에 참가 칸
  plaza: { x0: -8, x1: 8, z1: 42 },              // 1층에서 걸어 나갈 수 있는 정문 앞 광장 (부지 남쪽 끝 ~ z 42)
  zone: { x0: -3, x1: 3, z0: 35, z1: 40 },       // 🏁 참가 칸: 들어가면 참가, 출발 전에 나가면 취소
  kiosk: { x: 0, z: 40.9 },                      // 안내판 (칸 뒤)
  skyZone: { x0: 3.9, x1: 7.6, z0: 35, z1: 40 } }; // ☁️ 하늘 코스 참가 칸 (12-10, 레이스 칸 오른쪽)
export const inRaceZone = (f, x, z) => f === 0 && x > RACE.zone.x0 && x < RACE.zone.x1 && z > RACE.zone.z0 && z < RACE.zone.z1;
export const inSkyZone = (f, x, z) => f === 0 && x > RACE.skyZone.x0 && x < RACE.skyZone.x1 && z > RACE.skyZone.z0 && z < RACE.skyZone.z1;
// ☁️ 하늘 코스는 처음 탈 때 한 번만 만듦 (평소엔 안 그려서 가벼움)
let SKYC = null, TRACK = null;
function sky() { if (!SKYC) { SKYC = buildSkyCourse(); SKYC.group.visible = false; TRACK?.add(SKYC.group); } return SKYC; }
const VMAX = 15, VBOOST = 30, ACC = 13, BOOST_T = 1.6, ITEM_T = 3, ITEM_BACK = 5; // 11-25 '너무 느리다' → 기본 15m/s, 부스터 발판은 2배(30m/s)
// 🎁 12-07 '아이템이 다 2배라 재미없다' → 상자마다 무작위 아이템 (거북이 같은 꽝은 없음 — 사용자). 뒤처질수록 로켓 · 번개가, 1등일수록 바나나가 잘 나옴
export const RACE_ITEMS = {
  mush: { icon: '🍄', name: '부스터 버섯', mult: 2, t: 3 },
  rocket: { icon: '🚀', name: '로켓', mult: 3, t: 4 },
  bolt: { icon: '⚡', name: '번개 대시', mult: 4, t: 1.1 },
  star: { icon: '⭐', name: '무적 별', mult: 1.7, t: 5, star: true },
  banana: { icon: '🍌', name: '바나나', banana: true },
};
const SLIP_T = 1.5; // 바나나 밟으면 미끄러지는 시간
const NANA = new THREE.Group(); // 바나나들 (createRaceTrack의 group에 붙음)
const nanaMesh = (() => {
  const g = new THREE.Group(), yel = new THREE.MeshStandardMaterial({ color: 0xffd93b, roughness: 0.5 }), br = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 10, 20, Math.PI * 0.85), yel); body.rotation.set(Math.PI / 2, 0, 0.3); g.add(body);
  for (const a of [0.3, 0.3 + Math.PI * 0.85]) { const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), br); tip.position.set(Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32); g.add(tip); }
  return g;
})();
const PAY = [50000, 30000, 10000], PAY_FINISH = 5000, PAY_PB = 10000, PAY_DAY = 100000;
const GY = -0.3; // 도로 높이 (world.js GROUND_Y)

// ---- 코스 가운데 선 (모서리가 둥근 네모, 0.5m 간격 점) ----
const LINE = (() => {
  const { A, R } = RACE, a = A - R, pts = [];
  const push = (x, z) => { const p = pts[pts.length - 1]; if (p && Math.hypot(x - p.x, z - p.z) < 1e-6) return; pts.push({ x, z }); };
  const straight = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5); for (let i = 0; i <= n; i++) push(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); };
  const arc = (cx, cz, a0, a1) => { const n = Math.ceil((Math.abs(a1 - a0) * R) / 0.5); for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; push(cx + Math.cos(t) * R, cz + Math.sin(t) * R); } };
  // 출발(0, +A) → 동쪽 → 북쪽(−z) → 서쪽 → 남쪽 → 출발 (위에서 보면 반시계)
  straight(0, A, a, A); arc(a, a, Math.PI / 2, 0);
  straight(A, a, A, -a); arc(a, -a, 0, -Math.PI / 2);
  straight(a, -A, -a, -A); arc(-a, -a, -Math.PI / 2, -Math.PI);
  straight(-A, -a, -A, a); arc(-a, a, Math.PI, Math.PI / 2);
  straight(-a, A, 0, A);
  pts.pop(); // 마지막 점 = 첫 점
  let s = 0;
  pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; });
  const L = s + Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z);
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; p.tx = (q.x - p.x) / d; p.tz = (q.z - p.z) / d; });
  return { pts, L };
})();
export const TRACK_LEN = LINE.L;
// 가장 가까운 가운데 선 점: s(코스 거리) · lat(옆으로 벗어난 거리, +는 진행 방향 오른쪽 = 안쪽)
function project(x, z, hint = -1) {
  const P = LINE.pts, n = P.length;
  let best = 1e9, bi = 0;
  const scan = (i0, i1) => { for (let k = i0; k <= i1; k++) { const i = ((k % n) + n) % n, p = P[i], d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < best) { best = d; bi = i; } } };
  if (hint >= 0) scan(hint - 60, hint + 60); else scan(0, n - 1);
  const p = P[bi], lat = (x - p.x) * p.tz - (z - p.z) * p.tx; // 오른쪽 법선 (tz, -tx)
  return { i: bi, s: p.s, lat, p };
}
const at = (s) => { const P = LINE.pts, n = P.length; s = ((s % LINE.L) + LINE.L) % LINE.L; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P[m].s <= s) lo = m; else hi = m - 1; } return P[lo]; };
const PADS = [140, 254, 368, 30].map((s) => at(s)); // ⚡ 부스터 발판 (곧은 길 가운데쯤)
// 🎁 아이템 상자: 곧은 길마다 한 줄에 3개 (먹으면 무작위 아이템, 5초 뒤 다시 생김 — 각자 화면 기준)
const ITEMS = [];
for (const s0 of [100, 214, 328, 432]) for (const lat of [-4.2, 0, 4.2]) { const p = at(s0); ITEMS.push({ x: p.x + p.tz * lat, z: p.z - p.tx * lat, back: 0 }); }

// 🚧 장애물 (12-10, 사용자: '장애물도 좀 있어서 피해 다녀야지') — 모두 같은 자리(코스 거리 s · 옆 lat), 움직이는 문은 시계 기준이라 모두 같이 움직임
// 부딪히면 튕겨 나가며 느려짐 · ⤒ 점프로 넘을 수 있음(높이 h) · ⭐ 무적이면 그냥 통과 · 🛢 기름은 밟으면 미끄덩
const OB_KIND = {
  barrel: { icon: '🛢️', name: '드럼통', r: 0.45, h: 1.0 },
  tires: { icon: '🛞', name: '타이어 더미', r: 0.55, h: 0.7 },
  bale: { icon: '🌾', name: '건초 더미', r: 0.65, h: 0.9 },
  barrier: { icon: '🚧', name: '바리케이드', r: 0.45, h: 0.9, wide: 3 },
  gate: { icon: '🚧', name: '움직이는 바리케이드', r: 0.45, h: 0.9, wide: 3, move: 4.6 },
  oil: { icon: '🛢️', name: '기름 웅덩이', r: 1.3, oil: true },
};
const OBST = [
  [40, 'oil', 3], [420, 'barrier', -4], [422, 'tires', 3],
  [78, 'barrel', -3], [78, 'barrel', 3], [88, 'barrier', 0], [118, 'tires', -4.5], [118, 'bale', 1.5], [126, 'oil', -1.5], [151, 'gate', 0, 0],
  [192, 'barrel', -5], [192, 'barrel', -1.5], [193, 'barrel', 2], [202, 'oil', 4], [228, 'gate', 0, 2], [238, 'barrier', -3.5], [244, 'tires', 3.5], [264, 'bale', -2], [264, 'bale', 4.5],
  [306, 'barrier', 3.5], [306, 'barrel', -3], [316, 'oil', 0], [342, 'gate', 0, 4], [352, 'bale', -4.5], [352, 'tires', 0.5], [353, 'barrel', 5], [378, 'barrel', -2], [378, 'barrel', 2],
].map(([s, k, lat, ph = 0]) => { const p = at(s), K = OB_KIND[k]; return { ...K, k, lat, ph, p, x: p.x + p.tz * lat, z: p.z - p.tx * lat }; });
const obLat = (o, ts) => (o.move ? o.lat + Math.sin(ts * 1.1 + o.ph) * o.move : o.lat);
function obCircles(o, ts) { // 부딪힘 원들 (바리케이드는 길을 가로질러 원 3개)
  if (!o.wide) return [{ x: o.x, z: o.z, r: o.r }];
  const L = obLat(o, ts), out = [];
  for (const d of [-1, 0, 1]) { const l = L + d * (o.wide / 2 - o.r); out.push({ x: o.p.x + o.p.tz * l, z: o.p.z - o.p.tx * l, r: o.r }); }
  return out;
}
// 🛹 점프대 (12-10, 사용자: '막 위로 올라가서 점프하는') — 타고 올라가면 끝에서 붕 날아감(빠를수록 높이 · 멀리). 뒤에 장애물이 있어 넘어가기 좋게
const RAMPS = [[104, 0, 4.6], [184, -1.5, 4.2], [298, 3.5, 4.2], [411, -4, 4.2]].map(([s0, lat, w]) => { const p = at(s0); return { s0, lat, w, len: 5.5, H: 1.15, p }; });
const OBS = new THREE.Group(); OBS.visible = false; // 레이스 중에만 보임 (평소엔 자동차가 다니는 길)

// ---- 코스 꾸미기: 출발 아치 · 체크무늬 선 · 부스터 발판 · 모서리 고깔 · 정문 옆 출발대 ----
export function createRaceTrack(colliders) {
  const group = new THREE.Group(), { A, R } = RACE, y = GY + 0.02; TRACK = group;
  const checker = (w, h, n) => canvasTex(w, h, (ctx) => { const c = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < Math.ceil(h / c); j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; ctx.fillRect(i * c, j * c, c, c); } });
  // 출발/결승선
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 18), new THREE.MeshBasicMaterial({ map: checker(64, 720, 2) }));
  line.rotation.x = -Math.PI / 2; line.position.set(0, y, A); group.add(line);
  // 아치
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.4, metalness: 0.6 });
  for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.2, 0.5), steel); p.position.set(0, GY + 2.6, A + e * 9.8); group.add(p); }
  const bannerTex = canvasTex(1024, 160, (ctx, w, h) => {
    const c = 20; for (let i = 0; i < w / c; i++) for (let j = 0; j < h / c; j++) { ctx.fillStyle = (i + j) % 2 ? '#15161a' : '#f4f4f4'; ctx.fillRect(i * c, j * c, c, c); }
    ctx.fillStyle = '#e8352f'; ctx.fillRect(160, 22, w - 320, h - 44);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 76px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    ctx.fillText('🏁 WORK KICK RACE', w / 2, h / 2 + 4);
  });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.3, 20), [steel, steel, steel, steel, new THREE.MeshBasicMaterial({ map: bannerTex }), new THREE.MeshBasicMaterial({ map: bannerTex })]);
  banner.position.set(0, GY + 5.0, A); banner.rotation.y = Math.PI / 2; banner.scale.set(1, 1, 1); group.add(banner);
  // 바퀴 수 · 방향 안내 (출발 직후 길 위 화살표)
  const arrowTex = canvasTex(256, 256, (ctx, w, h) => { ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#5ff2ff'; for (let k = 0; k < 3; k++) { const yy = 40 + k * 70; ctx.beginPath(); ctx.moveTo(40, yy + 50); ctx.lineTo(128, yy); ctx.lineTo(216, yy + 50); ctx.lineTo(216, yy + 80); ctx.lineTo(128, yy + 30); ctx.lineTo(40, yy + 80); ctx.closePath(); ctx.fill(); } });
  const padMat = new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false });
  const padBase = new THREE.MeshBasicMaterial({ color: 0x0b3a4a, transparent: true, opacity: 0.75, depthWrite: false });
  const pads = PADS.map((p) => {
    const g = new THREE.Group(); g.position.set(p.x, y + 0.01, p.z); g.rotation.y = Math.atan2(p.tx, p.tz);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6), padBase); b.rotation.x = -Math.PI / 2; g.add(b);
    const a = new THREE.Mesh(new THREE.PlaneGeometry(4, 5.6), padMat); a.rotation.x = -Math.PI / 2; a.rotation.z = Math.PI; a.position.y = 0.01; g.add(a);
    group.add(g); return g;
  });
  // 🎁 아이템 상자 (빙글빙글 도는 무지개 상자 + ⚡)
  const boxTex = canvasTex(128, 128, (ctx, w, h) => { const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff5fa2'); g.addColorStop(0.5, '#ffd84a'); g.addColorStop(1, '#5fd2ff'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w - 10, h - 10); ctx.font = '900 78px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⚡', w / 2, h / 2 + 4); });
  const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, emissive: 0xffffff, emissiveMap: boxTex, emissiveIntensity: 0.55, roughness: 0.3, transparent: true, opacity: 0.95 });
  const boxes = ITEMS.map((it) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), boxMat); b.position.set(it.x, GY + 0.9, it.z); group.add(b); it.mesh = b; return b; });
  // 모서리 고깔 (바깥 줄 + 안쪽 꼭짓점)
  const cones = [];
  for (const [cx, cz, a0] of [[A - R, A - R, 0], [A - R, -(A - R), -Math.PI / 2], [-(A - R), -(A - R), -Math.PI], [-(A - R), A - R, Math.PI / 2]]) {
    for (let t = 0; t <= 1.001; t += 1 / 11) { const ang = a0 + t * Math.PI / 2; cones.push([cx + Math.cos(ang) * (R + 8.4), cz + Math.sin(ang) * (R + 8.4)]); }
    for (let t = 0.15; t <= 0.86; t += 0.35) { const ang = a0 + t * Math.PI / 2; cones.push([cx + Math.cos(ang) * (R - 8.2), cz + Math.sin(ang) * (R - 8.2)]); }
  }
  const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.75, 12), new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6 }), cones.length);
  const band = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.2, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), cones.length);
  const m = new THREE.Matrix4();
  cones.forEach(([x, z], i) => { cone.setMatrixAt(i, m.makeTranslation(x, GY + 0.375, z)); band.setMatrixAt(i, m.makeTranslation(x, GY + 0.42, z)); });
  group.add(cone, band);
  // 🏁 참가 칸 (정문 앞 광장 바닥, 체크무늬 테두리 + 글씨)
  {
    const Z = RACE.zone, w = Z.x1 - Z.x0, d = Z.z1 - Z.z0;
    const floorTex = canvasTex(600, 500, (ctx, W, H) => {
      ctx.fillStyle = 'rgba(232,53,47,0.22)'; ctx.fillRect(0, 0, W, H);
      const c = 25; for (let i = 0; i < W / c; i++) for (const yy of [0, H - c]) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(i * c, yy, c, c); }
      for (let j = 1; j < H / c - 1; j++) for (const xx of [0, W - c]) { ctx.fillStyle = j % 2 ? '#111' : '#fff'; ctx.fillRect(xx, j * c, c, c); }
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 64px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('🏁 RACE', W / 2, H / 2 - 40);
      ctx.font = '800 40px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('이 칸에 들어오면 참가!', W / 2, H / 2 + 40);
    });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI; pad.position.set((Z.x0 + Z.x1) / 2, GY + 0.015, (Z.z0 + Z.z1) / 2); group.add(pad);
    for (const [x, z] of [[Z.x0, Z.z0], [Z.x1, Z.z0], [Z.x0, Z.z1], [Z.x1, Z.z1]]) { // 모서리 고깔
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.6 })); c.position.set(x, GY + 0.3, z); group.add(c);
    }
  }
  // ☁️ 하늘 코스 참가 칸 + 안내판
  {
    const Z = RACE.skyZone, w = Z.x1 - Z.x0, d = Z.z1 - Z.z0;
    const t = canvasTex(400, 540, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(80,140,255,0.5)'); g.addColorStop(1, 'rgba(255,170,220,0.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 16; ctx.setLineDash([30, 18]); ctx.strokeRect(8, 8, W - 16, H - 16);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 56px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('☁️ 하늘', W / 2, H / 2 - 70); ctx.fillText('코스', W / 2, H / 2);
      ctx.font = '800 32px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('들어오면 참가!', W / 2, H / 2 + 80);
    });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = Math.PI; pad.position.set((Z.x0 + Z.x1) / 2, GY + 0.015, (Z.z0 + Z.z1) / 2); group.add(pad);
    const wood = new THREE.MeshStandardMaterial({ color: 0xf4f1ff, roughness: 0.4, metalness: 0.3 }), kx = (Z.x0 + Z.x1) / 2, kz = RACE.kiosk.z;
    for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), wood); p.position.set(kx + e * 0.7, GY + 1.0, kz); group.add(p); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: canvasTex(512, 288, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3f7bff'); g.addColorStop(1, '#ff8fc8'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 54px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('☁️ 하늘 코스', w / 2, 80);
      ctx.font = '700 28px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('나선 탑 · 하늘 다리 · 큰 점프', w / 2, 150);
      ctx.fillText('떨어지면 체크포인트에서 다시!', w / 2, 200); ctx.fillText('앞의 칸에 들어오면 참가', w / 2, 250);
    }) }));
    board.position.set(kx, GY + 1.75, kz); board.rotation.y = Math.PI; group.add(board);
    const back = board.clone(); back.rotation.y = 0; back.position.z += 0.01; group.add(back);
    colliders.push({ x1: kx - 0.8, z1: kz - 0.1, x2: kx + 0.8, z2: kz + 0.1, tall: true });
  }
  // 안내판 (참가 칸 뒤, 부지 쪽을 봄)
  const K = RACE.kiosk, wood = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.5, metalness: 0.5 });
  for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), wood); p.position.set(K.x + e * 0.7, GY + 1.0, K.z); group.add(p); }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: canvasTex(512, 288, (ctx, w, h) => {
    const c = 16; for (let i = 0; i < w / c; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(i * c, 0, c, c); ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(i * c, c, c, c); }
    ctx.fillStyle = '#e8352f'; ctx.fillRect(0, 32, w, h - 32);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 58px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('🏁 킥보드 레이스', w / 2, 110);
    ctx.font = '700 30px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif'; ctx.fillText('회사 밖 도로 1바퀴 · 1등 5만 원', w / 2, 180);
    ctx.fillText('앞의 네모 칸에 들어오면 참가!', w / 2, 232);
  }) }));
  board.position.set(K.x, GY + 1.75, K.z); board.rotation.y = Math.PI; group.add(board);
  const back = board.clone(); back.rotation.y = 0; back.position.z += 0.01; group.add(back);
  colliders.push({ x1: K.x - 0.8, z1: K.z - 0.1, x2: K.x + 0.8, z2: K.z + 0.1, tall: true });
  // 🚧 장애물 모양
  {
    const red = new THREE.MeshStandardMaterial({ color: 0xd8342c, roughness: 0.45, metalness: 0.3 }), wht = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 });
    const rub = new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.85 }), hay = new THREE.MeshStandardMaterial({ color: 0xe2b84a, roughness: 0.95 });
    const stripe = canvasTex(256, 64, (ctx, w, h) => { for (let i = -2; i < 12; i++) { ctx.fillStyle = i % 2 ? '#f4f4f4' : '#e23a2e'; ctx.beginPath(); ctx.moveTo(i * 28, h); ctx.lineTo(i * 28 + 28, h); ctx.lineTo(i * 28 + 60, 0); ctx.lineTo(i * 28 + 32, 0); ctx.fill(); } });
    const barMat = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.5, emissive: 0x220000 });
    const oilMat = new THREE.MeshStandardMaterial({ color: 0x0c0a12, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.88, depthWrite: false });
    for (const o of OBST) {
      const g = new THREE.Group(); g.position.set(o.x, GY, o.z); g.rotation.y = Math.atan2(o.p.tx, o.p.tz); o.mesh = g; OBS.add(g);
      const m = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); g.add(k); return k; };
      if (o.k === 'barrel') { m(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 18), red, 0, 0.5, 0); for (const y of [0.3, 0.7]) m(new THREE.CylinderGeometry(0.435, 0.435, 0.08, 18), wht, 0, y, 0); }
      else if (o.k === 'tires') for (let i = 0; i < 3; i++) m(new THREE.TorusGeometry(0.4, 0.15, 10, 20), rub, 0, 0.12 + i * 0.22, 0, Math.PI / 2, 0, 0);
      else if (o.k === 'bale') m(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 18), hay, 0, 0.55, 0, 0, 0, Math.PI / 2);
      else if (o.k === 'oil') { const d = m(new THREE.CircleGeometry(1.3, 24), oilMat, 0, 0.03, 0, -Math.PI / 2); d.scale.set(1, 0.75, 1); }
      else { m(new THREE.BoxGeometry(o.wide, 0.45, 0.22), barMat, 0, 0.62, 0); for (const e of [-1, 1]) { m(new THREE.BoxGeometry(0.1, 0.62, 0.1), wht, e * (o.wide / 2 - 0.25), 0.31, 0); m(new THREE.BoxGeometry(0.12, 0.06, 0.7), wht, e * (o.wide / 2 - 0.25), 0.03, 0); }
        if (o.move) for (const e of [-1, 1]) { const lamp = m(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.2) }), e * (o.wide / 2 - 0.25), 0.95, 0); lamp.userData.blink = e; } }
    }
  }
  { // 🛹 점프대 모양: 노란 쐐기 + 검정 줄무늬 비탈 + 화살표
    const side = new THREE.MeshStandardMaterial({ color: 0xe0a81c, roughness: 0.55 });
    const slopeTex = canvasTex(256, 512, (ctx, w, h) => { ctx.fillStyle = '#ffcf2e'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#16161a'; for (let y = -w; y < h + w; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w / 2, y - 60); ctx.lineTo(w, y); ctx.lineTo(w, y + 34); ctx.lineTo(w / 2, y - 26); ctx.lineTo(0, y + 34); ctx.fill(); } });
    const slopeMat = new THREE.MeshStandardMaterial({ map: slopeTex, roughness: 0.5, emissive: 0x332200 });
    for (const r of RAMPS) {
      const g = new THREE.Group(), q = r.p; g.position.set(q.x + q.tz * r.lat, GY, q.z - q.tx * r.lat); g.rotation.y = Math.atan2(q.tx, q.tz);
      const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(r.len, r.H), new THREE.Vector2(r.len, 0)]);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: r.w, bevelEnabled: false }); geo.translate(0, 0, -r.w / 2); geo.rotateY(-Math.PI / 2);
      g.add(new THREE.Mesh(geo, side));
      const sl = Math.hypot(r.len, r.H), pl = new THREE.Mesh(new THREE.PlaneGeometry(r.w, sl), slopeMat);
      pl.rotation.x = -Math.PI / 2 + Math.atan2(r.H, r.len); pl.position.set(0, r.H / 2 + 0.01, r.len / 2); g.add(pl);
      OBS.add(g);
    }
  }
  group.add(OBS);
  group.add(NANA);
  return { group, update(t) { if (OBS.visible) { const ts = Date.now() / 1000; for (const o of OBST) if (o.move) { const l = obLat(o, ts); o.mesh.position.set(o.p.x + o.p.tz * l, GY, o.p.z - o.p.tx * l); o.mesh.children.forEach((c) => { if (c.userData.blink) c.visible = Math.sin(t * 8) * c.userData.blink > 0; }); } } for (const n of NANA.children) n.rotation.y = t * 1.5; if (SKYC?.group.visible) { const tn = Date.now(); SKYC.boxes.forEach((b, i) => { b.mesh.visible = tn >= b.back; b.mesh.rotation.set(0.5, t * 2 + i, 0.3); b.mesh.position.y = b.by + Math.sin(t * 3 + i) * 0.12; }); } for (const p of pads) p.children[1].material.color.setScalar(1.3 + Math.sin(t * 6) * 0.4); boxes.forEach((b, i) => { const it = ITEMS[i]; b.visible = Date.now() >= it.back; b.rotation.set(0.5, t * 2 + i, 0.3); b.position.y = GY + 0.9 + Math.sin(t * 3 + i) * 0.12; }); } };
}

// ---- 레이스 진행 ----
export function createRace(api) {
  const { $, me, peers } = api;
  const st = { lobby: new Map(), startAt: 0, racers: [], fin: [], running: false, mine: false, phase: 'idle', prog: 0, hint: -1, lastS: 0, v: 0, boost: 0, mult: 2, star: 0, slip: 0, item: null, kick: null, endAt: 0, resultShown: false, gave: false, kx: 0, kz: 0, spin: 0, hits: 0, got: 0, cool: new Map(), course: 'road', falls: 0, cp: 0 };
  const nanas = new Map(); // id → { x, z, mesh }
  function addNana(id, x, z, y = GY) { if (nanas.has(id)) return; const m = nanaMesh.clone(); m.position.set(x, y + 0.16, z); NANA.add(m); nanas.set(id, { x, z, y, mesh: m }); }
  function dropNana(id) { const n = nanas.get(id); if (!n) return; NANA.remove(n.mesh); nanas.delete(id); }
  function clearNanas() { for (const id of [...nanas.keys()]) dropNana(id); }
  const now = () => Date.now();
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmt = (ms) => `${Math.floor(ms / 60000)}:${pad2(Math.floor((ms % 60000) / 1000))}.${Math.floor((ms % 1000) / 100)}`;
  const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toLocaleDateString('ko-KR');
  let pay = { day: '', won: 0 };
  try { pay = { ...pay, ...JSON.parse(localStorage.getItem('work-race') || '{}') }; } catch {}
  function reward(n) {
    if (pay.day !== today()) pay = { day: today(), won: 0 };
    const g = Math.max(0, Math.min(n, PAY_DAY - pay.won));
    if (g) { pay.won += g; api.earn(g); try { localStorage.setItem('work-race', JSON.stringify(pay)); } catch {} }
    return g;
  }
  const inLobby = () => st.lobby.has(me.id);
  // 11-26 '상대가 안 움직여서 같이 하는 것 같지 않다': 나중에 사이트를 연 사람은 먼저 참가한 사람의 '참가' 신호를 못 받아
  // 각자 따로 15초를 세고 혼자 달렸음 → 누가 참가하면, 이미 칸에 있던 사람이 자기 참가를 한 번 더 알려서 출발 시각을 맞춤
  const answered = new Set();
  function announce() { const m = st.lobby.get(me.id); if (m) api.send({ t: 'race', k: 'join', id: me.id, name: me.name, ts: m.ts, at: st.startAt, c: st.course }); }
  const CNAME = (c) => (c === 'sky' ? '☁️ 하늘 코스' : '🏁 도로 코스');

  function join(course = 'road') {
    if (st.running) { if (now() > (st.busyToast || 0)) { st.busyToast = now() + 5000; api.toast('🏁 지금 레이스가 진행 중이에요. 끝나면 참가할 수 있어요!'); } return; }
    if (inLobby()) { leave(); return; }
    if (st.lobby.size && st.course !== course) { if (now() > (st.busyToast || 0)) { st.busyToast = now() + 5000; api.toast(`🏁 지금은 ${CNAME(st.course)} 참가자를 모으는 중이에요. 그 칸으로 와서 같이 달려요!`); } return; }
    const ts = now(), SLOT = RACE.lobby * 1000, at = st.startAt || Math.ceil((ts + 6000) / SLOT) * SLOT; // 시계 기준 15초 칸(최소 6초 대기): 모두 같은 시각에 출발
    const e = { t: 'race', k: 'join', id: me.id, name: me.name, ts, at, c: course };
    api.send(e); onEvent(e);
  }
  function leave() {
    const e = { t: 'race', k: 'leave', id: me.id, name: me.name };
    api.send(e); onEvent(e);
  }
  function onEvent(e) {
    if (!e || e.t !== 'race') return;
    if (e.k === 'join' && !st.running) {
      const c = e.c === 'sky' ? 'sky' : 'road';
      if (!st.lobby.size) st.course = c; else if (c !== st.course) return; /* 다른 코스 모집 중이면 무시 */
      if (e.id !== me.id && inLobby() && !answered.has(e.id)) { answered.add(e.id); announce(); } // 먼저 와 있던 나도 알려 줌
      if (st.lobby.has(e.id)) st.startAt = Math.min(st.startAt || e.at, e.at); // 출발 시각은 더 이른 쪽으로 맞춤
      if (!st.lobby.has(e.id)) {
        st.lobby.set(e.id, { name: e.name, ts: e.ts });
        st.startAt = st.startAt ? Math.min(st.startAt, e.at) : e.at;
        if (e.id === me.id) api.sys(`${CNAME(st.course)} 레이스에 참가했어요! ${Math.ceil((st.startAt - now()) / 1000)}초 뒤 출발선으로 이동해요. (칸 밖으로 나가면 취소)`);
        else api.sys(`🏁 ${e.name}님이 ${CNAME(st.course)} 킥보드 레이스에 참가했어요! 정문 앞 광장의 ${st.course === 'sky' ? '☁️ 하늘 코스' : '🏁'} 칸에 들어오면 같이 달려요 (${st.lobby.size}명)`);
      }
    } else if (e.k === 'leave') {
      if (st.lobby.delete(e.id) && !st.lobby.size) st.startAt = 0;
      const r = st.racers.find((x) => x.id === e.id); if (r) r.left = true;
      if (e.id === me.id && st.mine) quit(true);
    } else if (e.k === 'nana' && typeof e.id === 'string' && isFinite(e.x) && isFinite(e.z)) { addNana(e.id, +e.x, +e.z, isFinite(e.y) ? +e.y : GY);
    } else if (e.k === 'nanaHit' && typeof e.id === 'string') { dropNana(e.id); if (e.who && e.who !== me.name) api.sys(`🍌 ${String(e.who).slice(0, 16)}님이 바나나를 밟았어요!`);
    } else if (e.k === 'bump' && typeof e.to === 'string') { // 💥 박치기: 구경하는 사람도 불꽃이 보임
      if (isFinite(e.x) && isFinite(e.z) && api.player().floor === 0 && !(st.mine && e.from === me.id)) api.spark?.(+e.x, (isFinite(e.y) ? +e.y : GY) + 0.8, +e.z, 3);
      if (e.to === me.id && st.mine && st.phase === 'run') gotHit(e);
    } else if (e.k === 'fin' && st.running) {
      if (!st.fin.find((f) => f.id === e.id)) {
        st.fin.push({ id: e.id, name: e.name, ms: e.ms });
        const place = st.fin.length;
        api.sys(`🏁 ${e.name}님 ${place}등 골인! ${fmt(e.ms)}`);
      }
    }
  }

  function begin() {
    const Zn = st.course === 'sky' ? RACE.skyZone : RACE.zone;
    for (const [id, q] of peers) if (!st.lobby.has(id) && q.floor === 0 && q.x > Zn.x0 && q.x < Zn.x1 && q.z > Zn.z0 && q.z < Zn.z1) st.lobby.set(id, { name: q.name, ts: st.startAt }); // 신호를 놓쳐도 칸 안에 서 있던 사람은 같이
    st.racers = [...st.lobby.entries()].sort((a, b) => a[1].ts - b[1].ts || (a[0] < b[0] ? -1 : 1)).map(([id, v]) => ({ id, name: v.name }));
    st.lobby.clear(); answered.clear(); clearNanas(); st.running = true; st.fin = []; st.endAt = st.startAt + (RACE.count + RACE.limit) * 1000; st.resultShown = false;
    const idx = st.racers.findIndex((r) => r.id === me.id);
    api.sys(`${CNAME(st.course)} 킥보드 레이스 출발! ${st.racers.map((r) => r.name).join(' · ')}`);
    if (idx < 0) return;
    st.go = st.startAt + RACE.count * 1000;
    st.mine = true; st.phase = 'count'; st.prog = 0; st.v = 0; st.boost = 0; st.mult = 2; st.star = 0; st.slip = 0; st.item = null; st.gave = false; clearNanas();
    st.kx = st.kz = st.spin = 0; st.hits = st.got = 0; st.cool.clear(); st.crash = 0; st.ramp = null; st.groundH = GY; st.flights = 0; st.falls = 0; st.launched = false; st.lastKind = '';
    if (st.course === 'sky') { skyBegin(idx); return; }
    api.sys('🚧 길 곳곳에 드럼통 · 바리케이드 · 기름 웅덩이가 있어요! 피하거나 점프로 넘어가요. 🛹 노란 점프대를 타면 하늘로 붕~ 💥 달리다 부딪히면 박치기! 더 빠른 쪽이 상대를 날려 버려요. ⤒ 점프(컴퓨터는 스페이스)로 피하거나, 위에서 밟으면 상대가 납작해져요.');
    st.kick = api.ownKick() || 'kickblack';
    const p = api.player();
    p.floor !== 0 && api.toFloor0();
    p.x = -2.5 - Math.floor(idx / 3) * 2.8; p.z = RACE.A + ((idx % 3) - 1) * 3.2; p.ry = Math.PI / 2;
    const pr = project(p.x, p.z); st.hint = pr.i; st.lastS = pr.s; st.prog = pr.s - LINE.L; // 출발선 뒤에서 시작
    api.cam.yaw = p.ry + Math.PI; api.cam.pitch = 0.2; api.cam.dist = 4.6;
    api.changed();
  }
  // ☁️ 하늘 코스 출발: 출발섬 START 문 뒤에 3줄로
  function skyBegin(idx) {
    const S = sky(), P = S.P;
    api.sys('☁️ 하늘 코스! 🛹 노란 점프대는 빠르게 타야 건너편까지 날아가요 · 🌀 나선 탑 · 🌉 난간 없는 하늘 다리 · ⤴ 커브 안쪽 노란 발판은 점프로 건너는 지름길! 떨어지면 마지막 체크포인트에서 다시 시작해요.');
    st.kick = api.ownKick() || 'kickblack';
    const p = api.player(); p.floor !== 0 && api.toFloor0();
    const c = skyAt(P, Math.max(1.5, 9 - Math.floor(idx / 3) * 2.6)), lat = ((idx % 3) - 1) * 2.8;
    p.x = c.x + c.tz * lat; p.z = c.z - c.tx * lat; p.ry = Math.atan2(c.tx, c.tz);
    st.hint = Math.round(c.s / 0.5); st.cp = Math.round(12 / 0.5); st.prog = c.s; st.groundH = c.y;
    const av = api.avatar?.(); if (av) { av.jy = c.y; av.vy = 0; av.ground = c.y; }
    api.cam.yaw = p.ry + Math.PI; api.cam.pitch = 0.22; api.cam.dist = 4.8;
    api.changed();
  }
  function skyRespawn(p, av) {
    const P = sky().P, c = P[Math.min(st.cp, P.length - 1)];
    p.x = c.x; p.z = c.z; p.ry = Math.atan2(c.tx, c.tz); st.hint = st.cp; st.groundH = c.y; st.v = 0; st.kx = st.kz = 0; st.spin = 0; st.boost = 0; st.item = null; st.launched = false; st.lastKind = c.kind;
    if (av) { av.jy = c.y; av.vy = 0; av.ground = c.y; }
    api.cam.yaw = p.ry + Math.PI; st.falls++;
    api.beep(220, 0.35); pop('☁️', '앗, 떨어졌어요! 체크포인트에서 다시 출발');
    api.changed();
  }
  function finish() {
    const ms = now() - st.go;
    const e = { t: 'race', k: 'fin', id: me.id, name: me.name, ms };
    api.send(e); onEvent(e);
    st.phase = 'done';
    const place = st.fin.findIndex((f) => f.id === me.id) + 1, many = st.racers.length > 1;
    let best = 0; try { best = +localStorage.getItem('work-race-best') || 0; } catch {}
    const pb = !best || ms < best; if (pb) try { localStorage.setItem('work-race-best', String(ms)); } catch {}
    const prize = (many ? PAY[place - 1] || PAY_FINISH : PAY_FINISH) + (pb ? PAY_PB : 0);
    const g = reward(prize);
    api.ding();
    st.myResult = { place, ms, pb, g, many };
    showResult();
  }
  function quit(silent = false) {
    if (!st.mine) return;
    st.mine = false; st.phase = 'idle';
    { const av = api.avatar?.(); if (av) { av.jy = 0; av.vy = 0; av.ground = 0; } } /* ☁️ 하늘에서 돌아올 때 떨어지지 않게 */
    const p = api.player(); p.x = 0; p.z = 33; p.ry = 0; api.cam.yaw = Math.PI; api.cam.dist = 3.4; api.cam.pitch = 0.28; // 참가 칸 앞(광장)으로
    $('raceHud').hidden = true; $('raceCount').hidden = true; $('raceQuit').hidden = true; $('raceSpeed').hidden = true; if ($('raceItem')) $('raceItem').hidden = true;
    if (!silent) { const e = { t: 'race', k: 'leave', id: me.id, name: me.name }; api.send(e); }
    api.changed();
  }
  function showResult() {
    const r = st.myResult; if (!r) return;
    const rows = st.racers.map((x) => ({ ...x, f: st.fin.find((f) => f.id === x.id) })).sort((a, b) => (a.f ? a.f.ms : 1e12) - (b.f ? b.f.ms : 1e12));
    $('raceResult').innerHTML = `<b>${r.many ? `${r.place}등!` : '완주!'} ${fmt(r.ms)}</b>${r.pb ? '<span>🎉 내 최고 기록!</span>' : ''}<span>💥 박치기 ${st.hits}번 · 맞음 ${st.got}번 · 🚧 장애물 쾅 ${st.crash || 0}번 · 🛹 점프대 ${st.flights || 0}번${st.course === 'sky' ? ` · ☁️ 떨어짐 ${st.falls || 0}번` : ''}</span><em>${r.g ? `+${won(r.g)}` : '오늘 상금 한도에 닿았어요'}</em>`
      + `<ol>${rows.map((x) => `<li class="${x.id === me.id ? 'me' : ''}">${esc(x.name)}<small>${x.f ? fmt(x.f.ms) : x.left ? '나감' : '달리는 중…'}</small></li>`).join('')}</ol><button type="button" id="raceBack">회사로 돌아가기</button>`;
    $('raceResult').hidden = false;
    $('raceBack').onclick = () => { $('raceResult').hidden = true; quit(true); };
  }

  // 매 프레임 (모든 화면): 모집 → 출발 · 끝 판단
  function tick() {
    const t = now();
    OBS.visible = (st.running || st.mine) && st.course !== 'sky';
    if (SKYC) SKYC.group.visible = st.mine && st.course === 'sky';
    if (!st.running && st.startAt && t >= st.startAt) { if (st.lobby.size) begin(); else st.startAt = 0; }
    if (st.running) {
      const active = st.racers.filter((r) => !r.left && !st.fin.find((f) => f.id === r.id));
      if (!active.length || t > st.endAt) {
        st.running = false; st.startAt = 0;
        if (st.fin.length) api.sys(`🏁 레이스 끝! ${st.fin.map((f, i) => `${i + 1}등 ${f.name} ${fmt(f.ms)}`).join(' · ')}`);
        if (st.mine && st.phase !== 'done') { api.toast('🏁 시간이 다 됐어요. 다음에 다시 도전해요!'); quit(true); }
        if (st.mine && st.phase === 'done') setTimeout(() => { if (st.mine && st.phase === 'done') quit(true); $('raceResult').hidden = true; }, 6000);
      }
      if (st.mine && st.phase === 'done' && !$('raceResult').hidden) showResult();
    }
    // 모집 중 안내
    if (inLobby() && !st.running) { $('raceHud').hidden = false; $('raceHud').textContent = `🏁 출발선 이동까지 ${Math.max(0, Math.ceil((st.startAt - t) / 1000))}초 · ${st.lobby.size}명 참가`; }
    else if (!st.mine) $('raceHud').hidden = true;
  }

  // 내 킥보드 몰기 (레이스 중일 때 main의 updatePlayer 대신)
  function drive(dt, f, s) {
    const p = api.player(), t = now(), go = st.go;
    $('raceQuit').hidden = st.phase === 'done';
    if (st.phase === 'count') {
      const left = Math.ceil((go - t) / 1000);
      $('raceCount').hidden = false; $('raceCount').textContent = left > 0 ? String(left) : 'GO!';
      if (left !== st.lastBeep) { st.lastBeep = left; left > 0 ? api.beep(660, 0.12) : api.beep(1320, 0.25); }
      if (t >= go) { st.phase = 'run'; setTimeout(() => ($('raceCount').hidden = true), 700); }
      hud(t); return 0;
    }
    if (st.phase !== 'run') { hud(t); return 0; }
    if (st.course === 'sky') return skyDrive(dt, f, s, p, t);
    const mag = Math.min(1, Math.hypot(f, s));
    const cam = api.cam;
    if (mag > 0.05) {
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
      const mx = fx * f + rx * s, mz = fz * f + rz * s;
      const target = Math.atan2(mx, mz);
      let d = target - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
      p.ry += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * 4.5);
    }
    st.boost = Math.max(0, st.boost - dt); st.star = Math.max(0, st.star - dt); st.slip = Math.max(0, st.slip - dt);
    if (st.boost <= 0) st.item = null;
    const mult = st.slip > 0 ? 0.35 : st.boost > 0 ? st.mult : 1;
    if (st.slip > 0) p.ry += dt * 9; // 🍌 빙글빙글
    if (st.spin > 0) { st.spin -= dt; p.ry += dt * 14; } // 💥 박치기 맞고 빙글
    const av = api.avatar?.(), air = !!av && av.jy - av.ground > 0.25; // ⤒ 점프 중
    const vmax = VMAX * mult * (mag > 0.05 ? Math.max(0.35, mag) : 0);
    st.v += Math.max(-ACC * (st.slip > 0 ? 3 : 1.4) * dt, Math.min(ACC * dt * (st.boost > 0 ? st.mult : 1), vmax - st.v));
    const ox = p.x, oz = p.z;
    p.x += Math.sin(p.ry) * st.v * dt; p.z += Math.cos(p.ry) * st.v * dt;
    if (st.kx || st.kz) { p.x += st.kx * dt; p.z += st.kz * dt; const kd = Math.pow(0.03, dt); st.kx *= kd; st.kz *= kd; if (Math.hypot(st.kx, st.kz) < 0.05) st.kx = st.kz = 0; } // 💥 튕겨 나감
    // 도로 밖으로 못 나가게 (벽에 닿으면 속도가 줄어듦)
    let pr = project(p.x, p.z, st.hint);
    if (Math.abs(pr.lat) > RACE.half) {
      const over = pr.lat - Math.sign(pr.lat) * RACE.half; // 벽 밖으로 나간 만큼만 옆으로 되돌림 (앞뒤로는 그대로 미끄러짐)
      p.x -= pr.p.tz * over; p.z += pr.p.tx * over;
      if (st.star <= 0) st.v *= Math.pow(0.15, dt); pr = project(p.x, p.z, pr.i); /* ⭐ 무적이면 벽에 닿아도 안 느려짐 */
    }
    st.hint = pr.i;
    { // 🛹 점프대: 올라타면 바닥이 높아지고, 끝에서 붕
      let g = GY, on = null;
      for (const r of RAMPS) { const u = (pr.s - r.s0) / r.len; if (u >= 0 && u <= 1 && Math.abs(pr.lat - r.lat) < r.w / 2) { on = r; g = GY + u * r.H; } }
      if (!on && st.ramp && av && st.v > 3) { // 끝을 넘어감 → 날아오름
        av.jy = Math.max(av.jy, GY + st.ramp.H); av.vy = Math.min(9, 2.5 + st.v * 0.33);
        p.jc = (p.jc || 0) + 1; st.flights = (st.flights || 0) + 1;
        api.beep(1250, 0.2); pop('🛹', st.v > 20 ? '슈우웅~ 하늘을 날아요!' : '점프대! 붕~');
      }
      st.ramp = on; st.groundH = g;
    }
    let ds = pr.s - st.lastS; if (ds > LINE.L / 2) ds -= LINE.L; if (ds < -LINE.L / 2) ds += LINE.L;
    st.prog += ds; st.lastS = pr.s;
    // 🚧 장애물 (점프로 넘기 · ⭐ 무적이면 통과)
    { const ts = t / 1000, jh = av ? av.jy - av.ground : 0;
      for (const o of OBST) {
        if (o.oil) {
          if (!air && st.star <= 0 && t > (st.oilAt || 0) && Math.hypot(p.x - o.x, p.z - o.z) < o.r) { st.oilAt = t + 1800; st.slip = 1.1; st.v *= 0.6; st.boost = 0; st.item = null; api.beep(260, 0.25); pop('🛢️', '기름 웅덩이! 미끄덩~'); }
          continue;
        }
        if (jh > o.h * 0.6) continue; // 넘어감
        for (const c of obCircles(o, ts)) {
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = c.r + 0.35;
          if (d >= R) continue;
          const nx = d > 1e-3 ? dx / d : -Math.sin(p.ry), nz = d > 1e-3 ? dz / d : -Math.cos(p.ry);
          if (st.star > 0) { if (t > (st.obAt || 0)) { st.obAt = t + 600; api.spark?.(c.x, GY + 0.7, c.z, 3); pop('⭐', `무적! ${o.name}을(를) 뚫고 지나가요`); } break; }
          p.x = c.x + nx * R; p.z = c.z + nz * R; // 밖으로 밀어 냄
          if (t > (st.obAt || 0)) {
            st.obAt = t + 500; const sp = st.v;
            st.v *= 0.3; st.kx += nx * (3 + sp * 0.35); st.kz += nz * (3 + sp * 0.35); st.spin = Math.min(0.6, sp / 30); if (sp > 8) { st.boost = 0; st.item = null; }
            api.shake?.(0.08 + sp / 120); api.beep(120, 0.2); if (sp > 5) api.spark?.(c.x, GY + 0.7, c.z, 3);
            pop(o.icon, `쾅! ${o.name}에 부딪혔어요`); st.crash = (st.crash || 0) + 1;
          }
          break;
        }
      }
    }
    bumps(p, av, air, t);
    // 🎁 아이템 상자 먹기 → 3초 동안 2배
    for (const it of ITEMS) if (t >= it.back && Math.hypot(p.x - it.x, p.z - it.z) < 1.3) { it.back = t + ITEM_BACK * 1000; useItem(pickItem(), p); st.flash = t; break; }
    nanaStep(p, air, t);
    // 부스터 발판
    if (st.boost <= 0 && st.slip <= 0) for (const q of PADS) if (Math.hypot(p.x - q.x, p.z - q.z) < 2.6) { st.boost = BOOST_T; st.mult = 2; st.item = { icon: '⚡', name: '부스터 발판', mult: 2 }; api.beep(1500, 0.15); break; }
    // 카메라는 뒤에서 따라옴
    let dy = p.ry + Math.PI - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw += dy * Math.min(1, dt * 3);
    if (st.prog >= RACE.laps * LINE.L) finish();
    hud(t);
    return Math.hypot(p.x - ox, p.z - oz);
  }
  // ☁️ 하늘 코스 몰기: 길 위 높이 · 난간(벽) · 허공(떨어짐) · 점프대 → 날기 · 체크포인트
  function skyDrive(dt, f, s, p, t) {
    const S = sky(), P = S.P, cam = api.cam, av = api.avatar?.();
    const mag = Math.min(1, Math.hypot(f, s));
    if (mag > 0.05) {
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
      const mx = fx * f + rx * s, mz = fz * f + rz * s;
      let d = Math.atan2(mx, mz) - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d));
      p.ry += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * 4.5);
    }
    st.boost = Math.max(0, st.boost - dt); st.star = Math.max(0, st.star - dt); st.slip = Math.max(0, st.slip - dt);
    if (st.boost <= 0) st.item = null;
    const mult = st.slip > 0 ? 0.35 : st.boost > 0 ? st.mult : 1;
    if (st.slip > 0) p.ry += dt * 9;
    if (st.spin > 0) { st.spin -= dt; p.ry += dt * 14; }
    const air = !!av && av.jy - av.ground > 0.25;
    const vmax = VMAX * mult * (mag > 0.05 ? Math.max(0.35, mag) : 0);
    if (!st.launched) st.v += Math.max(-ACC * (st.slip > 0 ? 3 : 1.4) * dt, Math.min(ACC * dt * (st.boost > 0 ? st.mult : 1), vmax - st.v)); /* 날아가는 동안은 속도 그대로 */
    const ox = p.x, oz = p.z;
    p.x += Math.sin(p.ry) * st.v * dt; p.z += Math.cos(p.ry) * st.v * dt;
    if (st.kx || st.kz) { p.x += st.kx * dt; p.z += st.kz * dt; const kd = Math.pow(0.03, dt); st.kx *= kd; st.kz *= kd; if (Math.hypot(st.kx, st.kz) < 0.05) st.kx = st.kz = 0; }
    const feet = av ? av.jy : st.groundH;
    let pr = skyProject(P, p.x, feet, p.z, st.hint);
    { // 난간(보이지 않는 벽 포함): 점프대 · 날아가는 구간은 양쪽, 커브 안쪽(rail 'out')과 하늘 다리는 벽 없음
      const q = pr.p, hw = q.w / 2 - 0.35, walled = q.rail === true || q.kind === 'ramp' || q.kind === 'gap';
      const wr = walled || q.rail === 'out' ? hw : Infinity, wl = walled ? hw : Infinity;
      const over = pr.lat > wr ? pr.lat - wr : pr.lat < -wl ? pr.lat + wl : 0;
      if (over) {
        p.x -= q.tz * over; p.z += q.tx * over; if (st.star <= 0) st.v *= Math.pow(0.55, dt);
        /* 벽을 긁으면 길 방향으로 살짝 돌려 미끄러지게 (덜컹덜컹 부딪히지 않게) */
        const th = Math.atan2(q.tx, q.tz); let d = th - p.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.4) p.ry += d * Math.min(1, dt * 6);
        pr = skyProject(P, p.x, feet, p.z, pr.i);
      }
    }
    st.hint = pr.i;
    let g = skyGround(pr, p.x, p.z, S.marks.steps);
    if (g !== null && av && av.jy < g - 0.7) g = null; /* 길보다 아래로 떨어졌으면 길 위로 올려 주지 않음 */
    // 🛹 점프대 끝 → 날아오름 (빠를수록 멀리)
    if (st.lastKind === 'ramp' && pr.p.kind === 'gap' && !st.launched && av) {
      st.launched = true;
      if (st.v > 3) { av.jy = Math.max(av.jy, st.groundH); av.vy = Math.min(9.5, 2.5 + st.v * 0.33); p.jc = (p.jc || 0) + 1; st.flights++; api.beep(1250, 0.2); pop('🛹', st.v > 20 ? '슈우웅~ 구름 위를 날아요!' : st.v > 12 ? '점프! 붕~' : '앗, 너무 느려요…!'); }
    }
    if (g !== null && pr.p.kind !== 'gap') st.launched = false;
    st.lastKind = pr.p.kind;
    // 내리막에서 붕 뜨지 않게 길에 붙임 (날아가는 중 · 내가 점프한 중엔 그대로)
    if (g !== null && av && !st.launched && av.vy <= 0 && av.jy > g && av.jy - g < 0.9) { av.jy = g; av.vy = 0; } /* 바로 전까지 길 위였으면 계속 붙어 감 */
    st.groundH = g !== null ? g : pr.p.y - 80;
    // 체크포인트: 안전한 길 위를 지나면 기억 (점프대 · 하늘 다리 · 지름길 발판은 제외)
    if (g !== null && !air && Math.abs(pr.lat) < pr.p.w / 2 && !['ramp', 'bridge', 'gap'].includes(pr.p.kind) && pr.i > st.cp) st.cp = pr.i;
    // 떨어짐 → 체크포인트로
    if (av && g === null && av.jy < pr.p.y - 7) { skyRespawn(p, av); hud(t); return 0; }
    st.prog = Math.max(st.prog, pr.s);
    bumps(p, av, air, t);
    // 🎁 아이템 상자
    for (const b of S.boxes) if (t >= b.back && Math.abs(st.groundH - b.y) < 2.5 && Math.hypot(p.x - b.x, p.z - b.z) < 1.3) { b.back = t + ITEM_BACK * 1000; useItem(pickItem(), p); break; }
    nanaStep(p, air, t);
    // ⚡ 부스터 발판
    if (st.boost <= 0 && st.slip <= 0) for (const q of S.marks.pads) if (Math.abs(st.groundH - q.y) < 2 && Math.hypot(p.x - q.x, p.z - q.z) < 2.4) { st.boost = BOOST_T; st.mult = 2; st.item = { icon: '⚡', name: '부스터 발판', mult: 2 }; api.beep(1500, 0.15); break; }
    let dy = p.ry + Math.PI - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw += dy * Math.min(1, dt * 3);
    if (st.prog >= S.L - 7 && g !== null) finish();
    hud(t);
    return Math.hypot(p.x - ox, p.z - oz);
  }
  function bumps(p, av, air, t) {
      // 💥 박치기 (12-10, 사용자: '그냥 부딪히면 · 최대한 박 터지게'): 보이는 자리 기준, 더 빠른 쪽이 박는 사람
      for (const r of st.racers) {
        if (r.id === me.id || r.left || st.fin.find((f) => f.id === r.id)) continue;
        const q = peers.get(r.id); if (!q || q.rp === undefined || (q.floor || 0) !== 0 || !isFinite(q.x)) continue;
        const qa = q.av, qAir = !!qa && qa.jy - qa.ground > 0.25;
        if (st.course === 'sky' && Math.abs((qa?.jy || 0) - (av?.jy || 0)) > 2.2) continue; /* ☁️ 나선 탑 위아래 층은 안 부딪힘 */
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d > 1.25 || d < 1e-3) continue;
        const nx = dx / d, nz = dz / d, cd = st.cool.get(r.id) || 0;
        if (air && !qAir) { if (av.vy < 1 && t > cd) { st.cool.set(r.id, t + 900); hit(r, q, p, nx, nz, 'stomp'); av.vy = 6.5; } continue; } // 🦶 위에서 밟기 → 나는 다시 튀어 오름
        if (air || qAir) continue; // 점프로 피함
        const push = (1.25 - d) * 0.6; p.x -= nx * push; p.z -= nz * push; // 겹치지 않게 내 쪽을 밀어 냄
        if (t > cd && st.v + 0.8 >= (q.sp || 0)) { st.cool.set(r.id, t + 700); hit(r, q, p, nx, nz, 'bump'); }
      }
  }
  function nanaStep(p, air, t) {
      // 🍌 바나나 밟기 (내가 떨군 건 2초 동안은 안 밟힘 · 무적 별이면 튕겨 냄)
      for (const [id, n] of nanas) if (!air && Math.abs((n.y ?? GY) - st.groundH) < 2 && Math.hypot(p.x - n.x, p.z - n.z) < 1.1 && !(id.startsWith(me.id + ':') && t - +id.split(':')[1] < 2000)) {
        const e = { t: 'race', k: 'nanaHit', id, who: me.name }; api.send(e); dropNana(id);
        if (st.star > 0) { pop('⭐', '무적! 바나나를 튕겨 냈어요'); break; }
        st.slip = SLIP_T; st.boost = 0; st.item = null; st.v *= 0.4; api.beep(300, 0.3); pop('🍌', '미끄덩~!'); break;
      }
  }
  function hit(r, q, p, nx, nz, kind) {
    const pow = kind === 'stomp' ? 2 : Math.max(0.7, Math.min(2.6, st.v / 11)) * (st.star > 0 ? 1.8 : 1);
    const x = +((p.x + q.x) / 2).toFixed(1), z = +((p.z + q.z) / 2).toFixed(1), y = +st.groundH.toFixed(1);
    api.send({ t: 'race', k: 'bump', to: r.id, from: me.id, who: me.name, nx: +nx.toFixed(2), nz: +nz.toFixed(2), pow: +pow.toFixed(2), kind, x, z, y });
    st.hits++;
    if (kind === 'bump' && st.star <= 0) { st.v *= 0.82; st.kx -= nx * 2; st.kz -= nz * 2; } // 박은 쪽도 살짝 덜컹
    api.spark?.(x, y + 0.8, z, kind === 'stomp' ? 6 : 4); api.shake?.(0.12 * pow); api.beep(kind === 'stomp' ? 200 : 150, 0.2);
    pop(kind === 'stomp' ? '🦶' : '💥', kind === 'stomp' ? `${r.name}님을 밟았어요!` : `쾅! ${r.name}님한테 박치기!`);
  }
  function gotHit(e) {
    const pow = Math.max(0.5, Math.min(4.7, +e.pow || 1)), nx = +e.nx || 0, nz = +e.nz || 0, who = String(e.who || '').slice(0, 16);
    if (st.star > 0) { // ⭐ 무적이면 되받아침
      pop('⭐', `무적! ${who}님을 튕겨 냈어요`);
      if (e.kind !== 'bounce') api.send({ t: 'race', k: 'bump', to: e.from, from: me.id, who: me.name, nx: -nx, nz: -nz, pow: Math.min(3, pow * 1.3), kind: 'bounce', x: e.x, z: e.z });
      return;
    }
    if (now() < (st.guard || 0)) return; // 맞은 뒤 0.6초는 또 안 맞음 (연달아 날아가지 않게)
    st.guard = now() + 600;
    st.got++; st.boost = 0; st.item = null;
    if (e.kind === 'stomp') { st.v *= 0.15; st.spin = 1.3; pop('🫓', `${who}님한테 밟혔어요! 납작~`); }
    else { st.kx += nx * 7 * pow; st.kz += nz * 7 * pow; { const k = Math.hypot(st.kx, st.kz); if (k > 16) { st.kx *= 16 / k; st.kz *= 16 / k; } } st.v *= Math.max(0.25, 0.7 - 0.15 * pow); st.spin = 0.35 * pow; pop('💥', e.kind === 'bounce' ? `${who}님의 무적 별에 튕겼어요!` : `${who}님한테 박치기 당했어요!`); }
    api.shake?.(0.2 * pow); api.beep(110, 0.3);
  }
  // 🎁 무작위 아이템: 순위에 따라 확률이 달라짐 (pos 0 = 1등 · 1 = 꼴찌)
  function pickItem() {
    const n = st.racers.length, pos = n > 1 ? (rank() - 1) / (n - 1) : 0.5;
    const w = { mush: 3, rocket: 1 + 3 * pos, bolt: 1 + 2 * pos, star: 1 + pos, banana: n > 1 ? 1 + 3 * (1 - pos) : 0.6 };
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [k, v] of Object.entries(w)) if ((r -= v) <= 0) return k;
    return 'mush';
  }
  function useItem(k, p) {
    const it = RACE_ITEMS[k];
    if (it.banana) { /* 내 뒤 3m에 바나나 */
      const id = `${me.id}:${now()}`, x = +(p.x - Math.sin(p.ry) * 3).toFixed(2), z = +(p.z - Math.cos(p.ry) * 3).toFixed(2);
      const y = st.course === 'sky' ? +st.groundH.toFixed(2) : GY;
      const e = { t: 'race', k: 'nana', id, x, z, y }; api.send(e); addNana(id, x, z, y);
      api.beep(880, 0.15); pop(it.icon, `${it.name}! 뒤에 떨어뜨렸어요`); return;
    }
    st.boost = it.t; st.mult = it.mult; st.item = it; if (it.star) st.star = it.t; st.slip = 0;
    api.beep(k === 'bolt' ? 2200 : k === 'rocket' ? 1900 : 1760, 0.2);
    pop(it.icon, `${it.name} · ${it.mult}배 속도!`);
  }
  function pop(icon, text) { const el = $('raceItem'); if (!el) return; el.innerHTML = `<i>${icon}</i><b>${text}</b>`; el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(pop.t); pop.t = setTimeout(() => (el.hidden = true), 1600); }
  function rank() {
    const fin = st.fin.findIndex((f) => f.id === me.id);
    if (fin >= 0) return fin + 1;
    let r = st.fin.length + 1;
    for (const x of st.racers) { if (x.id === me.id || x.left || st.fin.find((f) => f.id === x.id)) continue; const q = peers.get(x.id); if (q && (q.rp ?? -1e9) > st.prog) r++; }
    return r;
  }
  function hud(t) {
    const el = $('raceHud'); el.hidden = false;
    $('raceSpeed').hidden = !(st.boost > 0 && st.phase === 'run'); // ⚡ 빠를 때 화면 가장자리 속도선
    $('raceSpeed').classList.toggle('star', st.star > 0); $('raceSpeed').classList.toggle('fast', st.boost > 0 && st.mult >= 3);
    const lap = Math.min(RACE.laps, Math.max(1, Math.floor(st.prog / LINE.L) + 1)), skyc = st.course === 'sky' && SKYC;
    const ms = st.phase === 'done' && st.myResult ? st.myResult.ms : Math.max(0, t - st.go);
    el.innerHTML = `${skyc ? `☁️ <b>${Math.min(100, Math.round((st.prog / SKYC.L) * 100))}%</b>` : `🏁 <b>${lap}/${RACE.laps}</b>바퀴`} · <b>${rank()}</b>/${st.racers.length}위 · ${fmt(ms)}${st.hits ? ` · 💥${st.hits}` : ''}${st.spin > 0 ? ' · <b class="boost">💫 빙글!</b>' : ''}${st.slip > 0 ? ' · <b class="boost">🍌 미끄덩!</b>' : st.boost > 0 && st.item ? ` · <b class="boost">${st.item.icon} ${st.item.mult}배 속도!</b>` : ''}`;
  }
  $('raceQuit').onclick = () => { if (confirm('레이스를 그만두고 회사로 돌아갈까요?')) quit(); };
  return {
    join, leave, onEvent, tick, drive, quit, announce,
    get driving() { return st.mine; },
    get groundH() { return st.mine && st.groundH != null ? st.groundH : GY; },
    get canJump() { return st.mine && st.phase === 'run'; },
    get kick() { return st.mine ? st.kick : null; },
    get progress() { return st.mine ? +st.prog.toFixed(1) : undefined; },
    get running() { return st.running; },
    get lobbyText() { return st.running ? `${CNAME(st.course)} 레이스 진행 중 · 끝나면 칸에 다시 들어와요` : !st.lobby.size ? '칸에 들어오면 참가해요' : `${CNAME(st.course)} ${Math.max(0, Math.ceil((st.startAt - now()) / 1000))}초 뒤 출발 · ${st.lobby.size}명 참가 · 칸 밖으로 나가면 취소`; },
    get sky() { return st.mine && st.course === 'sky'; },
    get joined() { return inLobby(); },
    get state() { return st; },
    useItem: (k) => useItem(k, api.player()),
  };
}
