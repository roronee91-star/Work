// 강가의 5층 유리 사옥: 1F 로비·카페 / 2F 업무 공간 / 3F 회의실 / 4F 라운지 / 옥상 테라스
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import { drawPunchBoard } from './punchboard.js';

export const FLOORS = [
  { label: '1F', name: '로비·카페', y: 0 },
  { label: '2F', name: '업무 공간', y: 4 },
  { label: '3F', name: '회의실', y: 8 },
  { label: '4F', name: '라운지·오락존', y: 12 },
  { label: 'RF', name: '옥상 테라스', y: 16 },
];
export const HX = 10, HZ = 6.5;         // 바깥 유리벽 위치 (한 층 20m × 13m)
export const LOT = 31;                  // 1층에서 걸어 나갈 수 있는 정원 범위
export const CEIL = 3.65;               // 바닥에서 천장까지
export const ROOF = 4;                  // 옥상 층 번호
export const ELEV = { x: -8.75, z: -0.9 }; // 엘리베이터 앞
export const NOTICE = { floor: 2, x: -5.85, z: -0.8 };
// 3층 💹 투자 상담실: 상담원(NPC)이 서는 자리 (손님은 동쪽에서 말 걺)
export const INVEST = { floor: 2, x: 8.1, z: 2.0, s: -1 }; // 3층 투자 상담 (11-25 사용자 요청: 엘리베이터 앞 서쪽 → 동쪽 창가). s = 손님 쪽 방향(-1: 서쪽)
// 4층 결투장 (칼싸움) 가운데
export const ARENA = { floor: 3, x: 5.3, z: -4.3 };
// 4층 오락존: 동쪽 창가 투명 부스 5칸, 칸마다 샌드백
export const BOOTHS = Array.from({ length: 5 }, (_, i) => {
  const z1 = -6.4 + i * 1.7, z2 = z1 + 1.7, zc = (z1 + z2) / 2;
  return { i, z1, z2, zc, bagX: 9.35, spot: { x: 8.72, z: zc } };
});
// 1층 동쪽 옆문 (정원 동쪽 WORK BOUTIQUE로 바로 나감): z 범위
export const EAST_DOOR = [-2.9, -1.3];
export const NORTH_DOOR = [-1.15, 1.15]; // 1층 로비 뒷문 → ⛄ 눈싸움장
export const SNOW = { x0: -9.5, x1: 9.5, z0: -21.5, z1: -9.5 }; // ⛄ 눈싸움장 (사옥 뒤쪽 정원, snow.js)
export const SPAWN = { floor: 0, x: 0, z: 9.4, yaw: 0 }; // 회사 정문 바로 앞(바깥)에서 문을 바라봄

export const ZONES = {
  garden: '1F 정원', f1: '1F 로비·카페', f2: '2F 업무 공간', f3: '3F 회의실 홀', meetA: '3F 회의실 A', meetB: '3F 회의실 B', f4: '4F 라운지', arcade: '4F 오락존', roof: '옥상 테라스', snow: '⛄ 눈싸움장', shop: '👜 WORK 부티크', invest: '3F 💹 투자 상담실', village: '🏘 WORK 빌리지', home: '🏠 우리 집', furn: '🛋 WORK HOME 가구점', yard: '⛄ 눈사람 마당', race: '🏁 킥보드 레이스', party: '🪩 옥상 파티 무대',
};
export function zoneAt(f, x, z) {
  if (f >= 5) return 'home'; // 🏠 집 안 (estate.js HOME_BASE부터)
  if (ESTATE && f === 0 && ((x > 72 && x < 168 && z > -48 && z < 48) || (x > 30 && x < 72.5 && z > 15.4 && z < 18.6))) return 'village'; // 🏘 마을 · 건널목 (estate.js VILLAGE · WALK)
  if (f === 4 && x > 6.45 && x < 9.8 && z > 0.65 && z < 5.25) return 'party'; // 🪩 옥상 파티 무대 (party.js PARTY)
  if (f === 0 && (Math.abs(x) > LOT + 1 || Math.abs(z) > LOT + 1)) return 'race'; // 회사 밖 도로 (레이스 중)
  if (CONFIG.snowfight !== false && f === 0 && x > SNOW.x0 && x < SNOW.x1 && z > SNOW.z0 && z < SNOW.z1) return 'snow';
  if (SNOWMAN && f === 0 && Math.hypot(x, z - 17) < 5.9) return 'yard'; /* ⛄ 눈사람 마당 = 광장 가운데 (snowman.js YARD, 11-29 옮김) */
  if (f === 0 && x > 17.5 && x < 25.5 && z > -8 && z < 0) return 'shop'; /* 👜 부티크 안 (shop.js SHOP) */
  if (ESTATE && f === 0 && x > 17.5 && x < 25.5 && z > -21 && z < -12) return 'furn'; /* 🛋 가구점 안 (furniture.js FURN_SHOP) */
  if (f === 0 && (Math.abs(x) > HX || Math.abs(z) > HZ)) return 'garden';
  if (f === 2 && z < -2) return x < 1.5 ? 'meetA' : 'meetB';
  if (f === 2 && x > 4.6 && z > 0.2 && z < 3.8) return 'invest'; /* 💹 투자 상담실 (INVEST 둘레 카펫) */
  if (f === 3 && x > 7.6 && z < 2.6) return 'arcade';
  return ['f1', 'f2', 'f3', 'f4', 'roof'][f];
}

// ---------- 재질 ----------
const C = (r, g, b) => new THREE.Color(r, g, b);
const M = {
  mcGold: new THREE.MeshStandardMaterial({ color: 0xc9b08a, roughness: 0.2, metalness: 0.6 }),  // 💆 안마의자 샴페인 골드 몸체
  mcPad: new THREE.MeshStandardMaterial({ color: 0xe8dac4, roughness: 0.62 }),                     // 베이지 가죽
  mcPadDark: new THREE.MeshStandardMaterial({ color: 0xc9b393, roughness: 0.6 }),                  // 누빔 줄 · 발 넣는 곳
  mcBronze: new THREE.MeshStandardMaterial({ color: 0xc08a55, roughness: 0.3, metalness: 0.6 }),   // 옆 띠
  stone: new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.5 }),       // 아이보리 바닥
  stoneLight: new THREE.MeshStandardMaterial({ color: 0xbdb7ad, roughness: 0.35 }),
  carpet: new THREE.MeshStandardMaterial({ color: 0xa4a25c, roughness: 0.95 }),     // 올리브 카펫
  carpetWarm: new THREE.MeshStandardMaterial({ color: 0xb3ae6a, roughness: 0.95 }),
  oak: new THREE.MeshStandardMaterial({ color: 0xdcc4a2, roughness: 0.55 }),        // 밝은 원목
  deck: new THREE.MeshStandardMaterial({ color: 0x6b4c34, roughness: 0.8 }),
  walnut: new THREE.MeshStandardMaterial({ color: 0xd0b08a, roughness: 0.5 }),      // 조금 진한 원목
  white: new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.45 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.9, emissive: 0x7a756c }), // 아래를 보는 면이라 스스로 조금 밝게
  chairGray: new THREE.MeshStandardMaterial({ color: 0xf1ece3, roughness: 0.5 }),   // 하얀 셸 의자
  lime: new THREE.MeshStandardMaterial({ color: 0xd3df8f, roughness: 0.95 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.95 }),
  pastelYellow: new THREE.MeshStandardMaterial({ color: 0xf2e28c, roughness: 0.95 }),
  pastelBlue: new THREE.MeshStandardMaterial({ color: 0xcbd8e4, roughness: 0.95 }),
  pebble: new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.8, emissive: 0x5a564e }),
  rim: new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.3, metalness: 0.5 }),
  leafLight: new THREE.MeshStandardMaterial({ color: 0x86ad55, roughness: 0.8, flatShading: true }),
  orb: new THREE.MeshBasicMaterial({ color: C(1.25, 1.18, 1.02) }),
  chairFrame: new THREE.MeshStandardMaterial({ color: 0x6e7177, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide }),  // 그레이 프레임   // 아이보리 프레임
  chairMesh: new THREE.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.9, side: THREE.DoubleSide }),   // 그레이 메시                    // 하얀 메시
  caster: new THREE.MeshStandardMaterial({ color: 0x4a4c51, roughness: 0.5 }),
  slat: new THREE.MeshStandardMaterial({ color: 0xd2a874, roughness: 0.6 }),
  black: new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.5 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x9da2aa, roughness: 0.35, metalness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xb8975a, roughness: 0.3, metalness: 0.75 }),
  fabricBlue: new THREE.MeshStandardMaterial({ color: 0xcbd8e4, roughness: 0.9 }),
  fabricWarm: new THREE.MeshStandardMaterial({ color: 0xeee7da, roughness: 0.9 }),
  fabricGray: new THREE.MeshStandardMaterial({ color: 0xe7e1d5, roughness: 0.9 }),
  fabricGreen: new THREE.MeshStandardMaterial({ color: 0xd3df8f, roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.8, flatShading: true }),
  pot: new THREE.MeshStandardMaterial({ color: 0xd6d0c4, roughness: 0.6 }),
  core: new THREE.MeshStandardMaterial({ color: 0xf0eadf, roughness: 0.75 }),
  slab: new THREE.MeshStandardMaterial({ color: 0x1c1e23, roughness: 0.7 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.4, metalness: 0.5 }),
  books: new THREE.MeshStandardMaterial({ vertexColors: false, color: 0x8a4a3a, roughness: 0.8 }),
  books2: new THREE.MeshStandardMaterial({ color: 0x3a5a7a, roughness: 0.8 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9ec3e6, roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false }),
  glassRoom: new THREE.MeshStandardMaterial({ color: 0xc8dcf0, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false }),
  light: new THREE.MeshBasicMaterial({ color: C(0.98, 0.95, 0.88) }),
  lightWarm: new THREE.MeshBasicMaterial({ color: C(1.35, 0.92, 0.5) }),
  led: new THREE.MeshBasicMaterial({ color: C(1.5, 1.7, 2.2) }),
  bulb: new THREE.MeshBasicMaterial({ color: C(1.25, 0.85, 0.42) }),
  screen: new THREE.MeshBasicMaterial({ color: C(0.95, 0.95, 0.95) }),
  lamp: new THREE.MeshBasicMaterial({ color: C(1.6, 1.2, 0.7) }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.9 }),
  mugRed: new THREE.MeshStandardMaterial({ color: 0xc8483c, roughness: 0.5 }),
  mugYellow: new THREE.MeshStandardMaterial({ color: 0xe0b04a, roughness: 0.5 }),
  coffee: new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.6 }),
  pastry: new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.7 }),
  pastryPink: new THREE.MeshStandardMaterial({ color: 0xf2a7b8, roughness: 0.7 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.25, metalness: 0.6 }),
  green: new THREE.MeshStandardMaterial({ color: 0x1f5a3a, roughness: 0.7 }),
};

// ---------- 조각 모아 그리기 (재질별로 합쳐 그리기 횟수 줄임) ----------
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const BALL = new THREE.IcosahedronGeometry(1, 1);
const ICO = new THREE.IcosahedronGeometry(1, 0); // 아주 작은 구슬 (전구 · 장식)

// ---------- 🎄 크리스마스 장식 (config.js의 xmas: false 로 끌 수 있음) ----------
export const XMAS = CONFIG.xmas !== false;
export const ESTATE = CONFIG.estate === true, SNOWMAN = CONFIG.snowman === true; // 기능 스위치 (config.js)
export const XM = {
  pine: new THREE.MeshStandardMaterial({ color: 0x1f5c34, roughness: 0.85, flatShading: true }),
  pineLight: new THREE.MeshStandardMaterial({ color: 0x2d7a42, roughness: 0.85, flatShading: true }),
  snow: new THREE.MeshStandardMaterial({ color: 0xf3f6fb, roughness: 0.9 }),
  ornRed: new THREE.MeshStandardMaterial({ color: 0xd11f2d, roughness: 0.3, metalness: 0.3 }),
  ornGold: new THREE.MeshStandardMaterial({ color: 0xe2b23f, roughness: 0.3, metalness: 0.6 }),
  ornSilver: new THREE.MeshStandardMaterial({ color: 0xdde3ec, roughness: 0.25, metalness: 0.7 }),
  giftRed: new THREE.MeshStandardMaterial({ color: 0xc8202c, roughness: 0.55 }),
  giftGreen: new THREE.MeshStandardMaterial({ color: 0x268a4e, roughness: 0.55 }),
  giftBlue: new THREE.MeshStandardMaterial({ color: 0x3769d6, roughness: 0.55 }),
  giftWhite: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.55 }),
  coal: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.8 }),
  carrot: new THREE.MeshStandardMaterial({ color: 0xf07a1a, roughness: 0.6 }),
  // 반짝이는 전구 (밤에 은은하게 번짐) — 색마다 하나씩, update에서 번갈아 깜빡임
  bulbR: new THREE.MeshBasicMaterial({ color: C(1.9, 0.25, 0.25) }),
  bulbG: new THREE.MeshBasicMaterial({ color: C(1.7, 1.3, 0.35) }),
  bulbB: new THREE.MeshBasicMaterial({ color: C(0.45, 0.85, 2.0) }),
  bulbW: new THREE.MeshBasicMaterial({ color: C(1.7, 1.6, 1.35) }),
  star: new THREE.MeshBasicMaterial({ color: C(2.4, 1.9, 0.6) }),
};
const XM_BULBS = ['bulbR', 'bulbG', 'bulbB', 'bulbW'];
const XM_BASE = Object.fromEntries([...XM_BULBS, 'star'].map((k) => [k, XM[k].color.clone()]));
export const xmasBulb = (i) => XM[XM_BULBS[i % 4]];
let xDay = 1;
export function xmasTwinkle(t, day = xDay) {
  xDay = day;
  XM_BULBS.forEach((k, i) => { const w = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + i * 1.6)); XM[k].color.copy(XM_BASE[k]).multiplyScalar((1 - 0.45 * day) * w); });
  XM.star.color.copy(XM_BASE.star).multiplyScalar((1 - 0.3 * day) * (0.85 + 0.15 * Math.sin(t * 3)));
}
function xrng(seed) { let v = seed >>> 0; return () => ((v = (v * 1664525 + 1013904223) >>> 0) / 4294967296); }
// 트리 (참고 사진처럼 촘촘하게): 가지 끝이 들쭉날쭉한 원뿔 여러 단 + 빼곡한 따뜻한 전구 + 빨강·금 구슬 + 큰 눈꽃 장식
// + 꼭대기 금빛 별 + 밑동 초록 화환 (y = 바닥, h = 키, rr = 밑동 반지름 비율)
const STAR_GEO = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 });
  g.translate(0, 0, -0.11); return g;
})();
const FLAKE_GEO = (() => { // 큰 눈꽃 (평평한 6갈래)
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, arm = new THREE.BoxGeometry(0.09, 1, 0.04).translate(0, 0.5, 0);
    const pieces = [arm];
    for (const [y, l] of [[0.45, 0.34], [0.72, 0.22]]) for (const e of [-1, 1]) pieces.push(new THREE.BoxGeometry(0.07, l, 0.04).translate(0, l / 2, 0).rotateZ(e * 0.8).translate(0, y, 0));
    for (const pc of pieces) parts.push(pc.toNonIndexed().rotateZ(a));
  }
  parts.push(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 6).rotateX(Math.PI / 2).toNonIndexed());
  return mergeGeometries(parts);
})();
export function xmasTree(k, x, y, z, h, rr = 0.34, seed = 1) {
  const rnd = xrng(seed * 977 + 13), R = h * rr, base = y + h * 0.08, top = y + h * 0.93;
  const big = h > 3;
  k.cyl(h * 0.04, h * 0.1, x, y, z, M.walnut, 8);
  // 가지: 아래가 넓고 위로 갈수록 좁은 원뿔 7단 (단마다 조금씩 돌려서 들쭉날쭉)
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, rad = R * (1 - f * 0.86), hh = h * 0.24, by = base + f * (top - base - h * 0.12);
    k.add(new THREE.ConeGeometry(rad, hh, 14), i % 2 ? XM.pineLight : XM.pine, x, by + hh / 2, z, i * 0.37);
  }
  const env = (yy) => R * Math.max(0.04, 1 - (yy - base) / (top - base) * 0.95) * 0.9; // 겉면 반지름
  const onSurf = (yy, a, k2 = 1) => [x + Math.cos(a) * env(yy) * k2, z + Math.sin(a) * env(yy) * k2];
  // 가지 끝 덩어리 (윤곽을 풍성하게)
  const nTuft = big ? Math.round(h * 26) : 24;
  for (let i = 0; i < nTuft; i++) {
    const yy = base + rnd() * (top - base) * 0.92, a = rnd() * Math.PI * 2, [px, pz] = onSurf(yy, a, 0.98);
    k.add(ICO, rnd() < 0.5 ? XM.pine : XM.pineLight, px, yy, pz, a, h * 0.035, h * 0.022, h * 0.035);
  }
  // 따뜻한 전구 (빼곡하게) — 대부분 따뜻한 흰빛, 가끔 금빛
  const nB = big ? Math.round(h * 34) : Math.round(28 + h * 14);
  for (let i = 0; i < nB; i++) {
    const yy = base + Math.pow(rnd(), 0.85) * (top - base) * 0.97, a = rnd() * Math.PI * 2, [px, pz] = onSurf(yy, a, 1.03);
    k.add(ICO, i % 5 === 0 ? XM.bulbG : XM.bulbW, px, yy, pz, 0, h * (big ? 0.0105 : 0.009), h * (big ? 0.0105 : 0.009), h * (big ? 0.0105 : 0.009));
  }
  // 구슬 장식: 빨강 · 금 (크기 여러 가지)
  const orn = [XM.ornRed, XM.ornGold, XM.ornRed, XM.ornGold, XM.ornSilver];
  const nO = big ? Math.round(h * 24) : Math.round(12 + h * 7);
  for (let i = 0; i < nO; i++) {
    const yy = base + rnd() * (top - base) * 0.94, a = rnd() * Math.PI * 2, [px, pz] = onSurf(yy, a, 1.0), sz = big ? h * (0.011 + rnd() * 0.013) : h * (0.016 + rnd() * 0.02);
    k.add(BALL, orn[i % orn.length], px, yy, pz, 0, sz, sz, sz);
  }
  // 큰 눈꽃 장식 (밖을 바라보게)
  const nF = big ? 7 : 2;
  for (let i = 0; i < nF; i++) {
    const yy = base + (0.15 + 0.7 * ((i * 0.37) % 1)) * (top - base), a = i * 2.4 + rnd(), [px, pz] = onSurf(yy, a, 1.06);
    k.add(FLAKE_GEO, XM.giftWhite, px, yy, pz, Math.atan2(Math.cos(a), Math.sin(a)), h * 0.06, h * 0.06, h * 0.06);
  }
  // 꼭대기 별 (금빛, 앞뒤로 보이게 두 장 교차)
  for (const ry of [0, Math.PI / 2]) k.add(STAR_GEO, XM.star, x, top + h * 0.06, z, ry, h * 0.06, h * 0.06, h * 0.06);
  // 밑동 초록 화환 + 빨간 구슬
  if (big) {
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; k.add(ICO, i % 2 ? XM.pine : XM.pineLight, x + Math.cos(a) * R * 1.05, y + h * 0.02, z + Math.sin(a) * R * 1.05, a, h * 0.045, h * 0.03, h * 0.045); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2; k.add(BALL, i % 2 ? XM.ornRed : XM.ornGold, x + Math.cos(a) * R * 1.12, y + h * 0.04, z + Math.sin(a) * R * 1.12, 0, h * 0.014, h * 0.014, h * 0.014); }
  }
}
// 북극곰 인형 (트리 옆에 앉아 있음)
export function polarBear(k, x, y, z, s = 1, ry = 0) {
  const W = XM.giftWhite, sn = Math.sin(ry), cs = Math.cos(ry), P = (fx, fy, fz) => [x + (cs * fx + sn * fz) * s, y + fy * s, z + (-sn * fx + cs * fz) * s];
  const b = (fx, fy, fz, rx, ryy, rz, mat = W) => k.add(BALL, mat, ...P(fx, fy, fz), ry, rx * s, ryy * s, rz * s);
  b(0, 0.42, 0, 0.42, 0.4, 0.36);               // 몸
  b(0, 0.95, 0.1, 0.26, 0.24, 0.24);            // 머리
  b(0, 0.9, 0.32, 0.11, 0.09, 0.1);             // 주둥이
  b(0, 0.93, 0.42, 0.035, 0.03, 0.03, XM.coal); // 코
  for (const e of [-1, 1]) {
    b(e * 0.08, 1.02, 0.31, 0.025, 0.025, 0.02, XM.coal);   // 눈
    b(e * 0.17, 1.15, 0.05, 0.07, 0.07, 0.05);              // 귀
    b(e * 0.28, 0.4, 0.25, 0.12, 0.2, 0.12);                // 앞발
    b(e * 0.22, 0.12, 0.32, 0.14, 0.1, 0.18);               // 뒷발
  }
  k.add(new THREE.TorusGeometry(0.2, 0.05, 6, 16).rotateX(Math.PI / 2), XM.ornRed, ...P(0, 0.74, 0.08), ry, s, s, s); // 빨간 목도리
}
// 선물 상자 더미
export function xmasGifts(k, x, z, n, spread, seed = 1, y = 0) {
  const rnd = xrng(seed * 31 + 7), mats = [XM.giftRed, XM.giftWhite, XM.giftRed, XM.ornGold, XM.giftGreen, XM.giftBlue];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(), d = spread * (spread > 2 ? 0.9 + rnd() * 0.1 : 0.6 + rnd() * 0.4), w = (0.22 + rnd() * 0.22) * (spread > 2 ? 2.2 : 1), hh = (0.16 + rnd() * 0.2) * (spread > 2 ? 2.2 : 1);
    const gx = x + Math.cos(a) * d, gz = z + Math.sin(a) * d, ry = rnd() * 1.5;
    k.box(w, hh, w, gx, y, gz, mats[i % mats.length], ry);
    const rb = mats[i % mats.length] === XM.ornGold ? XM.ornRed : mats[i % mats.length] === XM.giftRed ? XM.giftWhite : XM.ornRed;
    k.add(BOX, rb, gx, y + hh / 2, gz, ry, w + 0.01, hh + 0.01, w * 0.14);
    k.add(BOX, rb, gx, y + hh / 2, gz, ry, w * 0.14, hh + 0.01, w + 0.01);
    for (const e of [-1, 1]) k.add(new THREE.TorusGeometry(1, 0.35, 6, 12), rb, gx + Math.cos(ry) * e * w * 0.13, y + hh + w * 0.08, gz - Math.sin(ry) * e * w * 0.13, ry, w * 0.13, w * 0.11, w * 0.13); // 리본 고리
    k.add(ICO, rb, gx, y + hh + 0.02, gz, ry, w * 0.08, w * 0.06, w * 0.08);
  }
}
// 눈사람
function snowman(k, x, z, ry = 0) {
  const s = Math.sin(ry), c = Math.cos(ry), fx = (d) => x + s * d, fz = (d) => z + c * d;
  k.add(BALL, XM.snow, x, 0.42, z, 0, 0.42, 0.4, 0.42); k.add(BALL, XM.snow, x, 0.98, z, 0, 0.3, 0.29, 0.3); k.add(BALL, XM.snow, x, 1.4, z, 0, 0.21, 0.2, 0.21);
  for (const e of [-1, 1]) k.add(ICO, XM.coal, fx(0.19) + c * e * 0.07, 1.45, fz(0.19) - s * e * 0.07, 0, 0.025, 0.025, 0.025);
  for (let i = 0; i < 3; i++) k.add(ICO, XM.coal, fx(0.29 - i * 0.004), 1.08 - i * 0.12, fz(0.29 - i * 0.004), 0, 0.03, 0.03, 0.03);
  k.add(new THREE.ConeGeometry(0.035, 0.18, 8).rotateX(Math.PI / 2), XM.carrot, fx(0.27), 1.39, fz(0.27), ry);
  k.add(new THREE.TorusGeometry(0.19, 0.05, 6, 16).rotateX(Math.PI / 2), XM.ornRed, x, 1.2, z);
  k.box(0.08, 0.32, 0.05, fx(0.12) + c * 0.12, 1.02, fz(0.12) - s * 0.12, XM.ornRed, ry);              // 목도리 끝
  k.cyl(0.2, 0.025, x, 1.56, z, XM.coal, 14); k.cyl(0.13, 0.22, x, 1.58, z, XM.coal, 14);              // 모자
  for (const e of [-1, 1]) k.add(new THREE.CylinderGeometry(0.015, 0.02, 0.5, 5).rotateZ(e * 1.1), M.walnut, x + c * e * 0.42, 1.1, z - s * e * 0.42, ry);
}
// 사탕 지팡이
function candyCane(k, x, z, h = 1.2, ry = 0) {
  for (let i = 0; i < 8; i++) k.cyl(0.05, h / 8, x, (i * h) / 8, z, i % 2 ? XM.giftWhite : XM.ornRed, 10);
  k.add(new THREE.TorusGeometry(0.16, 0.05, 8, 14, Math.PI).rotateY(ry), XM.ornRed, x + Math.cos(ry) * 0.16, h, z - Math.sin(ry) * 0.16);
}
// 유리창 윗가장자리를 따라 늘어진 가랜드 + 색 전구 + 리본
function xmasGarland(k, y = CEIL - 0.22) {
  const ix = HX - 0.22, iz = HZ - 0.22;
  const sides = [[-ix, -iz, ix, -iz], [ix, -iz, ix, iz], [ix, iz, -ix, iz], [-ix, iz, -ix, -iz]];
  let b = 0;
  for (const [x0, z0, x1, z1] of sides) {
    const L = Math.hypot(x1 - x0, z1 - z0), spans = Math.round(L / 1.7);
    for (let sIdx = 0; sIdx < spans; sIdx++) {
      const n = 8;
      for (let j = 0; j <= n; j++) {
        const t = (sIdx + j / n) / spans, sag = Math.sin((j / n) * Math.PI) * 0.22;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        k.add(ICO, j % 2 ? XM.pine : XM.pineLight, x, y - sag, z, j, 0.1, 0.08, 0.1);
        if (j % 2 === 1) k.add(ICO, xmasBulb(b++), x, y - sag - 0.08, z, 0, 0.035, 0.035, 0.035);
      }
      const ax = x0 + ((x1 - x0) * sIdx) / spans, az = z0 + ((z1 - z0) * sIdx) / spans;
      for (const e of [-1, 1]) k.add(new THREE.ConeGeometry(0.06, 0.12, 4).rotateZ(e * Math.PI / 2), XM.ornRed, ax, y + 0.02, az, Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2);
      k.add(ICO, XM.ornRed, ax, y + 0.02, az, 0, 0.04, 0.04, 0.04);
    }
  }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
// 모서리를 둥글린 상자 (같은 크기는 한 번만 만들어 재사용)
const RBOX = new Map();
function roundedBox(w, h, d) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  let g = RBOX.get(key);
  if (!g) {
    const m = Math.min(w, h, d);
    g = new RoundedBoxGeometry(w, h, d, m > 0.3 ? 3 : 2, Math.min(0.07, m * 0.3)).toNonIndexed();
    RBOX.set(key, g);
  }
  return g;
}
const SHARP = new Set(); // 둥글리지 않을 재질 (유리 · 조명 줄 · 화면)
class Kit {
  constructor(round = true) { this.parts = new Map(); this.round = round; }
  add(geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) {
    y += this.dy || 0; // 묶음째 높이를 낮출 때 (예: 카페 카운터)
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(_up, ry), _s.set(sx, sy, sz));
    g.applyMatrix4(_m);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    // 가구 윗면 높이를 알아 두려고 조각마다 크기를 기록 (발이 가구 속으로 파묻히지 않게)
    if (!mat.transparent) { g.computeBoundingBox(); const b = g.boundingBox; (this.boxes ||= []).push([b.min.x, b.min.z, b.max.x, b.max.z, b.min.y, b.max.y]); }
  }
  // 부딪힘 상자의 높이(top)를 실제로 그려진 윗면에 맞춤: 상자를 넓게 덮는 조각 중 가장 높은 윗면
  fitTops(colliders) {
    const parts = this.boxes || [];
    for (const c of colliders) {
      if (c.tall || c.noStand || c.fixedTop) continue;
      const top = c.top ?? 0.6, area = Math.max(1e-4, (c.x2 - c.x1) * (c.z2 - c.z1));
      let best = -1;
      for (const [x1, z1, x2, z2, y1, y2] of parts) {
        if (y2 < top - 0.35 || y2 > top + 0.35 || y1 > top + 0.3) continue;
        const ov = Math.max(0, Math.min(x2, c.x2) - Math.max(x1, c.x1)) * Math.max(0, Math.min(z2, c.z2) - Math.max(z1, c.z1));
        if (ov >= area * 0.4 && y2 > best) best = y2;
      }
      if (best > 0) c.top = +best.toFixed(3);
    }
  }
  // y는 바닥 높이
  box(w, h, d, x, y, z, mat, ry = 0) {
    // 가구는 모서리를 둥글게, 얇은 판·유리·조명은 그대로
    if (this.round && Math.min(w, h, d) >= 0.05 && Math.max(w, h, d) < 12 && !SHARP.has(mat)) this.add(roundedBox(w, h, d), mat, x, y + h / 2, z, ry);
    else this.add(BOX, mat, x, y + h / 2, z, ry, w, h, d);
  }
  cyl(r, h, x, y, z, mat, seg = 14, rTop = r) { this.add(new THREE.CylinderGeometry(rTop, r, h, seg), mat, x, y + h / 2, z); }
  ball(r, x, y, z, mat, sy = 1) { this.add(BALL, mat, x, y, z, 0, r, r * sy, r); }
  flush(parent) {
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      if (mat.transparent) mesh.renderOrder = 2;
      parent.add(mesh);
    }
    this.parts.clear();
  }
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function signTex(text, sub = '', { w = 512, h = 128, bg = '#0b0c10', fg = '#f0e2c0', size = 60 } = {}) {
  return canvasTex(w, h, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = fg; ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
    if (sub) { ctx.font = `400 ${size * 0.45}px ${FONT}`; ctx.fillStyle = '#9aa0ab'; ctx.fillText(sub, w / 2, h * 0.75); }
  });
}
// 벽에 붙이는 그림판: ry는 바라보는 방향 (0 = +z)
function panel(parent, tex, w, h, x, y, z, ry, basic = true) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

// ---------- 가구 ----------
// 지금 만드는 층의 앉을 자리 목록 (의자 · 스툴 · 소파가 스스로 등록)
let SEATS = null, DESK = false, TASK = false; // DESK: 컴퓨터 책상 의자 (일하기 가능), TASK: 사무용 메시 의자로 그림
// 사무용 메시 의자 (하얀·아이보리) — 모양은 한 번만 만들어 두고 자리마다 돌려 놓음
let TASK_GEO = null;
function taskChairGeo() {
  if (TASK_GEO) return TASK_GEO;
  const parts = { frame: [], mesh: [], caster: [] };
  const put = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    parts[list].push(g);
  };
  // 다리 5개 (가운데에서 바깥으로 살짝 내려감) + 둥근 바퀴
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 5;
    put('frame', new RoundedBoxGeometry(0.05, 0.035, 0.27, 2, 0.015), Math.sin(a) * 0.14, 0.075, Math.cos(a) * 0.14, -0.12, a);
    put('caster', new THREE.SphereGeometry(0.03, 10, 8), Math.sin(a) * 0.27, 0.03, Math.cos(a) * 0.27);
  }
  put('frame', new THREE.CylinderGeometry(0.05, 0.06, 0.06, 14), 0, 0.09, 0);          // 가운데 허브
  put('frame', new THREE.CylinderGeometry(0.022, 0.022, 0.28, 10), 0, 0.25, 0);        // 가스 실린더
  put('frame', new RoundedBoxGeometry(0.22, 0.05, 0.24, 2, 0.02), 0, 0.395, 0);        // 좌판 받침
  // 좌판: 둥근 쿠션, 앞쪽이 살짝 내려감 (폭포형)
  put('frame', new RoundedBoxGeometry(0.5, 0.05, 0.47, 3, 0.022), 0, 0.43, 0.01);
  put('mesh', new RoundedBoxGeometry(0.46, 0.025, 0.43, 3, 0.012), 0, 0.46, 0.01);
  put('frame', new THREE.CylinderGeometry(0.035, 0.035, 0.48, 12, 1, false, 0, Math.PI), 0, 0.43, 0.235, 0, 0, Math.PI / 2);
  // 등받이: 사람 쪽으로 오목하게 휜 판 (원기둥의 일부), 뒤로 살짝 누움
  const backArc = (r, h, th) => new THREE.CylinderGeometry(r, r, h, 20, 1, true, Math.PI - th / 2, th);
  const BR = 0.55;
  const backAt = (list, geo, y) => put(list, geo, 0, y, -0.27 + BR, -0.12);
  backAt('frame', backArc(BR + 0.015, 0.56, 0.86), 0.8);                                  // 바깥 테
  backAt('mesh', backArc(BR - 0.005, 0.5, 0.78), 0.8);                                    // 하얀 메시
  backAt('frame', backArc(BR + 0.012, 0.06, 0.66), 0.66);                                 // 허리 받침 줄
  put('frame', new RoundedBoxGeometry(0.07, 0.34, 0.05, 2, 0.02), 0, 0.5, -0.27, -0.25);  // 등받이 기둥
  // 팔걸이: 좌판 옆에서 올라와 앞으로 뻗은 둥근 패드
  for (const sd of [-1, 1]) {
    put('frame', new RoundedBoxGeometry(0.04, 0.24, 0.06, 2, 0.015), sd * 0.27, 0.55, -0.06, 0.18);
    put('frame', new RoundedBoxGeometry(0.075, 0.035, 0.27, 3, 0.016), sd * 0.27, 0.675, 0.02);
  }
  TASK_GEO = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, mergeGeometries(v)]));
  return TASK_GEO;
}
function taskChair(k, x, y, z, ry) {
  const g = taskChairGeo();
  k.add(g.frame, M.chairFrame, x, y, z, ry);
  k.add(g.mesh, M.chairMesh, x, y, z, ry);
  k.add(g.caster, M.caster, x, y, z, ry);
  SEATS?.push({ x, z, ry, h: 0.48, desk: DESK });
}
function chair(k, x, y, z, ry, mat = M.chairGray) {
  if (TASK) { taskChair(k, x, y, z, ry); return; }
  const s = Math.sin(ry), c = Math.cos(ry);
  SEATS?.push({ x, z, ry, h: 0.48, desk: DESK });
  k.box(0.5, 0.08, 0.5, x, y + 0.44, z, mat, ry);
  k.box(0.5, 0.55, 0.07, x - s * 0.24, y + 0.52, z - c * 0.24, mat, ry);
  k.cyl(0.03, 0.42, x, y + 0.02, z, M.metal, 6);
  k.cyl(0.27, 0.04, x, y, z, M.metal, 10);
}
function stool(k, x, y, z, ry = 0, h = 0.5) {
  // 캐릭터(약 1m)에 맞춘 낮은 스툴
  SEATS?.push({ x, z, ry, h: h + 0.06, desk: DESK });
  k.cyl(0.2, 0.06, x, y + h, z, M.walnut, 12);
  k.cyl(0.025, h, x, y, z, M.metal, 6);
  k.cyl(0.18, 0.03, x, y, z, M.metal, 10);
}

// 💆 안마의자 (12-01 직원 의견 · 사용자 참고 사진: 샴페인 골드 유광 몸체가 등 · 머리 위를 감싸고, 베이지 가죽 쿠션 · 종아리 · 발 마사지기)
// 의자 기준 좌표: 앞 = +z, 위 = +y, 바닥 가운데 = 0. ry = 앉은 사람이 바라보는 방향
let MC_GEO = null;
function massageGeos() {
  if (MC_GEO) return MC_GEO;
  const side = new THREE.Shape();                               // 옆 껍데기 옆모습 (x = 앞뒤, y = 높이) — 통으로 된 큰 물결 판 (사용자 옆모습 사진)
  side.moveTo(-0.52, 0.06);
  side.bezierCurveTo(-0.7, 0.45, -0.7, 1.08, -0.52, 1.34);      // 등 뒤로 둥글게 올라감
  side.quadraticCurveTo(-0.36, 1.52, -0.1, 1.42);               // 머리 위 덮개 끝 (앞으로 말림)
  side.quadraticCurveTo(-0.04, 1.36, -0.12, 1.28);
  side.bezierCurveTo(-0.06, 0.9, 0.24, 0.74, 0.4, 0.5);         // 앞 가장자리: 머리 위에서 앞 아래로 길게 휘어 내려옴
  side.quadraticCurveTo(0.47, 0.38, 0.44, 0.1);
  side.quadraticCurveTo(0.42, 0.06, 0.36, 0.06);
  side.lineTo(-0.52, 0.06);
  const shell = new THREE.ExtrudeGeometry(side, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 18 });
  shell.rotateY(-Math.PI / 2);                                  // 옆모습 x → 의자 앞뒤(z), 두께 → 의자 좌우(x)
  const R = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r).toNonIndexed();
  MC_GEO = { shell, back: R(0.58, 0.9, 0.16, 0.06), pillow: R(0.34, 0.2, 0.15, 0.06), bag: R(0.12, 0.3, 0.2, 0.05), seat: R(0.62, 0.13, 0.56, 0.05),
    base: R(0.68, 0.42, 0.66, 0.05), calf: R(0.19, 0.46, 0.17, 0.07), legBack: R(0.5, 0.5, 0.1, 0.04), foot: R(0.52, 0.2, 0.38, 0.07), footIn: R(0.4, 0.04, 0.26, 0.015),
    arm: R(0.12, 0.08, 0.48, 0.035), accent: R(0.012, 0.03, 0.62, 0.008), hood: R(0.86, 0.08, 0.26, 0.035), line: R(0.48, 0.025, 0.03, 0.01), strip: R(0.44, 0.03, 0.03, 0.012) };
  return MC_GEO;
}
function massageChair(k, col, x, z, ry) {
  const G = massageGeos(), gold = M.mcGold, pad = M.mcPad, padD = M.mcPadDark;
  const s = Math.sin(ry), c = Math.cos(ry);
  SEATS?.push({ x: x - s * 0.02, z: z - c * 0.02, ry, h: 0.55, massage: true });
  const part = (geo, mat, lx, ly, lz, rx = 0) => { const g = geo.clone(); if (rx) g.rotateX(rx); g.translate(lx, ly, lz); k.add(g, mat, x, 0, z, ry); };
  for (const e of [-1, 1]) { part(G.shell, gold, e > 0 ? 0.47 : -0.39, 0, 0); part(G.accent, M.mcBronze, e * 0.5, 0.36, -0.02, 0.3); } // 양옆 껍데기 + 비스듬한 구리색 띠
  part(G.hood, gold, 0, 1.42, -0.3, 0.35);                                           // 머리 위 덮개
  part(G.base, gold, 0, 0.2, -0.06);                                                 // 아래 몸통
  part(G.back, pad, 0, 0.92, -0.34, -0.4);                                           // 등받이 (뒤로 기움)
  for (let i = 0; i < 5; i++) part(G.line, padD, 0, 0.62 + i * 0.13, -0.24 - i * 0.055, -0.4); // 누빔 · 롤러 줄
  part(G.pillow, pad, 0, 1.24, -0.48, -0.4);                                         // 머리 쿠션
  for (const e of [-1, 1]) { part(G.bag, pad, e * 0.28, 1.0, -0.36, -0.4); part(G.arm, pad, e * 0.31, 0.66, 0.04); } // 어깨 에어백 · 팔걸이 쿠션
  part(G.seat, pad, 0, 0.47, 0.0, -0.08);                                            // 방석
  part(G.legBack, gold, 0, 0.3, 0.42, -0.75);                                        // 다리 받침 (앞으로 비스듬히)
  for (const e of [-1, 1]) part(G.calf, pad, e * 0.12, 0.33, 0.47, -0.75);           // 종아리 마사지
  part(G.foot, gold, 0, 0.1, 0.66);                                                  // 발 마사지기
  part(G.footIn, padD, 0, 0.205, 0.64);
  part(G.strip, M.black, 0, 0.12, 0.855);                                            // 앞 검은 띠
  const hw = Math.abs(c) * 0.5 + Math.abs(s) * 0.8, hd = Math.abs(s) * 0.5 + Math.abs(c) * 0.8;
  const cx = x + s * 0.08, cz = z + c * 0.08; col(cx - hw, cz - hd, cx + hw, cz + hd, false, 0.7);
}

function plant(k, col, x, y, z, s = 1) {
  if (XMAS && s >= 0.9) { // 크리스마스: 큰 화분은 작은 트리 + 선물로
    k.cyl(0.3 * s, 0.3 * s, x, y, z, XM.ornRed, 14, 0.34 * s);
    xmasTree(k, x, y + 0.3 * s, z, 1.9 * s, 0.3, Math.round(x * 7 + z * 3));
    xmasGifts(k, x, z, 3, 0.5 * s, Math.round(x * 5 - z), y);
    col(x - 0.5 * s, z - 0.5 * s, x + 0.5 * s, z + 0.5 * s);
    return;
  }
  k.cyl(0.32 * s, 0.6 * s, x, y, z, M.pot, 14, 0.38 * s);
  k.ball(0.55 * s, x, y + 1.15 * s, z, M.leaf, 1.35);
  k.ball(0.35 * s, x + 0.2 * s, y + 1.7 * s, z - 0.1 * s, M.leaf);
  col(x - 0.4 * s, z - 0.4 * s, x + 0.4 * s, z + 0.4 * s);
}
// 등받이가 -z 쪽인 소파를 ry만큼 돌려 놓기
function sofa(k, col, x, y, z, ry, len = 2.4, mat = M.fabricGray) {
  const s = Math.sin(ry), c = Math.cos(ry);
  k.box(len, 0.42, 0.9, x, y, z, mat, ry);
  k.box(len, 0.85, 0.22, x - s * 0.4, y, z - c * 0.4, mat, ry);
  k.box(0.2, 0.62, 0.9, x + c * (len / 2 - 0.1), y, z - s * (len / 2 - 0.1), mat, ry);
  k.box(0.2, 0.62, 0.9, x - c * (len / 2 - 0.1), y, z + s * (len / 2 - 0.1), mat, ry);
  const hw = Math.abs(c) * len / 2 + Math.abs(s) * 0.45, hd = Math.abs(s) * len / 2 + Math.abs(c) * 0.45;
  col(x - hw, z - hd, x + hw, z + hd, false, 0.45);
  const n = Math.max(1, Math.round(len / 1.0));
  for (let i = 0; i < n; i++) { const t = (i - (n - 1) / 2) * ((len - 0.5) / n); SEATS?.push({ x: x + c * t + s * 0.05, z: z - s * t + c * 0.05, ry, h: 0.42 }); }
}
// ---- 부드러운 곡선 모양 (콩 · 물방울) ----
const SHAPES = new Map();
function beanShape(len, wid, bend = 0.3) {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const x = Math.cos(t) * len / 2;
    const z = Math.sin(t) * wid / 2 * (1 - bend * Math.cos(t) * Math.cos(t)) + bend * wid * 0.5 * (Math.cos(t) * Math.cos(t) - 0.5);
    pts.push(new THREE.Vector2(x, z));
  }
  return new THREE.Shape(pts);
}
// 바닥에 까는 곡선 카펫 (올리브)
function carpetBlob(k, cx, cz, len, wid, ry = 0, bend = 0.25, mat = M.carpet) {
  const key = `c${len}|${wid}|${bend}`;
  let g = SHAPES.get(key);
  if (!g) { g = new THREE.ShapeGeometry(beanShape(len, wid, bend), 24); g.rotateX(-Math.PI / 2); SHAPES.set(key, g); }
  k.add(g, mat, cx, 0.028, cz, ry);
}
// 콩 모양 소파 (등받이 없는 둥근 패브릭 소파)
function blobSofa(k, col, cx, cz, ry, mat = M.lime, len = 2.4, wid = 1.0) {
  const key = `s${len}|${wid}`;
  let g = SHAPES.get(key);
  if (!g) {
    g = new THREE.ExtrudeGeometry(beanShape(len, wid, 0.35), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 24 });
    g.rotateX(-Math.PI / 2); g.translate(0, 0.08, 0);
    SHAPES.set(key, g);
  }
  k.add(g, mat, cx, 0, cz, ry);
  const s = Math.sin(ry), c = Math.cos(ry);
  const hw = Math.abs(c) * len / 2 + Math.abs(s) * wid / 2, hd = Math.abs(s) * len / 2 + Math.abs(c) * wid / 2;
  col(cx - hw * 0.9, cz - hd * 0.9, cx + hw * 0.9, cz + hd * 0.9, false, 0.46);
  for (const t of [-0.6, 0.6]) SEATS?.push({ x: cx + c * t * len / 2, z: cz - s * t * len / 2, ry: ry + Math.PI / 2, h: 0.46 });
}
function beanBag(k, col, x, z, mat = M.pastelYellow) {
  k.ball(0.42, x, 0.26, z, mat, 0.62);
  k.ball(0.3, x, 0.5, z - 0.15, mat, 0.9);
  col(x - 0.38, z - 0.38, x + 0.38, z + 0.38, false, 0.5);
  SEATS?.push({ x, z: z + 0.05, ry: 0, h: 0.36 });
}
function steelTable(k, col, x, z, r = 0.28, h = 0.45) {
  k.cyl(r, h, x, 0, z, M.steel, 24);
  k.cyl(r * 0.98, 0.01, x, h, z, M.white, 24);
  col(x - r, z - r, x + r, z + r, false, h, { circle: true, cx: x, cz: z, r }); // 둥근 탁자는 둥글게 막음
}
// 가는 실내 나무
function slimTree(k, x, z, h = 2.4) {
  // 줄기 + 가지 둘, 위쪽에 잎을 몽글몽글 모아서 (듬성듬성하지 않게)
  k.cyl(0.035, h * 0.62, x, 0.15, z, M.walnut, 7, 0.022);
  k.add(new THREE.CylinderGeometry(0.012, 0.02, h * 0.3, 6).rotateZ(0.5), M.walnut, x - 0.08, 0.15 + h * 0.6, z);
  k.add(new THREE.CylinderGeometry(0.012, 0.02, h * 0.28, 6).rotateX(-0.5), M.walnut, x, 0.15 + h * 0.58, z + 0.07);
  const cy = 0.15 + h * 0.72;
  const clumps = [[0, 0.12, 0, 0.3], [-0.2, -0.02, 0.05, 0.24], [0.18, 0.0, -0.08, 0.23], [0.04, -0.1, 0.2, 0.22], [-0.05, 0.28, -0.05, 0.2], [0.12, 0.2, 0.14, 0.17], [-0.16, 0.18, -0.15, 0.17]];
  clumps.forEach(([dx, dy, dz, rr], i) => k.ball(rr, x + dx, cy + dy, z + dz, i % 3 === 2 ? M.leaf : M.leafLight, 0.85));
}

// 하얀 자갈 화단 (곡선) + 고사리 · 가는 나무 · 동그란 바닥 조명
function slatArc(k, col, cx, cz, r, a0, a1) {
  // 매끈한 곡선 화단 하나 (하얀 자갈 + 은색 테두리), 위에는 나무 하나와 풀 두 포기만 — 단정하게
  const shape = new THREE.Shape();
  const w = 0.32, seg = 24;
  for (let i = 0; i <= seg; i++) { const a = a0 + ((a1 - a0) * i) / seg; const p = [Math.cos(a) * (r + w), Math.sin(a) * (r + w)]; i ? shape.lineTo(...p) : shape.moveTo(...p); }
  for (let i = seg; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / seg; shape.lineTo(Math.cos(a) * (r - w), Math.sin(a) * (r - w)); }
  const bed = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 8 });
  bed.rotateX(Math.PI / 2); bed.translate(0, 0.14, 0);
  k.add(bed, M.pebble, cx, 0, cz);
  const mid = (a0 + a1) / 2, at = (t) => { const a = a0 + (a1 - a0) * t; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, a]; };
  { const [x, z] = at(0.5); slimTree(k, x, z, 2.2); }
  for (const t of [0.2, 0.8]) { const [x, z, a] = at(t); k.add(new THREE.ConeGeometry(0.11, 0.42, 6), M.leafLight, x, 0.35, z, a); }
  for (const t of [0.33, 0.67]) { const [x, z] = at(t); k.ball(0.09, x, 0.22, z, M.orb); }
  void mid;
  const n = Math.max(2, Math.round(((a1 - a0) * r) / 0.5));
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    col(x - 0.3, z - 0.3, x + 0.3, z + 0.3, false, 0.16, { circle: true, cx: x, cz: z, r: 0.3 }); // 곡선 화단도 둥글게 (사이로 걸어갈 수 있게)
  }
}
// 라운지 한 묶음: 곡선 카펫 + 콩 소파 2개 + 빈백 + 스테인리스 원탁
function loungeSet(k, col, cx, cz, n = 3, face = 0) {
  carpetBlob(k, cx, cz, 4.2, 3.2, face, 0.2);
  steelTable(k, col, cx, cz, 0.3, 0.42);
  const s = Math.sin(face), c = Math.cos(face);
  blobSofa(k, col, cx - s * 1.1, cz - c * 1.1, face, M.lime, 2.2, 0.85);
  if (n > 2) blobSofa(k, col, cx + c * 1.3 + s * 0.2, cz - s * 1.3 + c * 0.2, face + Math.PI / 2, M.cream, 1.8, 0.8);
  beanBag(k, col, cx - c * 1.25 + s * 0.6, cz + s * 1.25 + c * 0.6, M.pastelYellow);
}
// 조약돌 모양 하얀 펜던트 조명
function pendant(k, x, z, y = 2.35) {
  k.cyl(0.004, CEIL - y - 0.1, x, y + 0.1, z, M.black, 4);
  k.ball(0.14, x, y, z, M.orb, 0.75);
}
// 머그잔 (받침 포함)
function mug(k, x, y, z, mat = M.white) {
  k.cyl(0.07, 0.01, x, y, z, M.white, 12);
  k.cyl(0.04, 0.09, x, y + 0.01, z, mat, 10);
  k.cyl(0.033, 0.005, x, y + 0.095, z, M.coffee, 10);
}
function roundTable(k, col, x, y, z, r = 0.45, h = 0.74, top = M.white) {
  k.cyl(r, 0.04, x, y + h - 0.04, z, top, 18);
  k.cyl(0.04, h - 0.04, x, y, z, M.metal, 6);
  k.cyl(0.25, 0.03, x, y, z, M.metal, 10);
  col(x - r, z - r, x + r, z + r, false, h, { circle: true, cx: x, cz: z, r }); // 둥근 탁자는 둥글게 막음
}

// ---------- 건물 ----------
// 코어(엘리베이터): x -10 ~ -7.5, z -6.5 ~ -2, 문은 남쪽 면(z = -2) 가운데 x = -8.75
const CX = -8.75, CZ = -4.25, CW = 2.5, CD = 4.5, CE = -7.5, CS = -2;

export function createBuilding() {
  const shell = new THREE.Group();
  const sk = new Kit(false);
  for (const m of [M.glass, M.glassRoom, M.light, M.lightWarm, M.led, M.screen, M.lamp, M.slab, M.orb]) SHARP.add(m);
  const floors = FLOORS.map((f, i) => {
    const group = new THREE.Group();
    group.position.y = f.y;
    const colliders = [];
    return { ...f, index: i, group, colliders, seats: [], kit: new Kit(), col: (x1, z1, x2, z2, tall = false, top = 0.6, round = null) => colliders.push({ x1, z1, x2, z2, tall, top, ...(round || {}) }) };
  });
  const W = HX * 2, D = HZ * 2;
  // 모니터 화면 (문서 · 표 · 코드가 섞인 업무 화면 한 장)
  M.screen.map = canvasTex(256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#1d2433'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2b3550'; ctx.fillRect(0, 0, w, 14); ctx.fillRect(0, 14, 48, h);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(56, 22, w - 64, h - 30);
    ctx.fillStyle = '#4f8cff'; ctx.fillRect(64, 30, 90, 8);
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 3 ? '#c9cfdb' : '#8aa4d8'; ctx.fillRect(64, 46 + i * 12, 40 + ((i * 37) % 110), 5); }
    ctx.fillStyle = '#3ecf8e'; ctx.fillRect(200, 90, 10, 30); ctx.fillStyle = '#ffb547'; ctx.fillRect(214, 76, 10, 44); ctx.fillStyle = '#4f8cff'; ctx.fillRect(228, 60, 10, 60);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = '#5d6b8c'; ctx.fillRect(8, 24 + i * 16, 32, 6); }
  });

  // 외피: 슬래브 · 유리 · 멀리언 · 코어
  sk.box(W + 1, 0.3, D + 1, 0, -0.3, 0, M.slab);
  for (const y of [4, 8, 12, 16]) {
    sk.box(W + 0.4, 0.35, D + 0.4, 0, y - 0.35, 0, M.slab);
    sk.box(W + 0.5, 0.05, 0.05, 0, y - 0.2, HZ + 0.23, M.led); sk.box(W + 0.5, 0.05, 0.05, 0, y - 0.2, -HZ - 0.23, M.led);
    sk.box(0.05, 0.05, D + 0.5, HX + 0.23, y - 0.2, 0, M.led); sk.box(0.05, 0.05, D + 0.5, -HX - 0.23, y - 0.2, 0, M.led);
  }
  // 유리벽 (1층 남쪽은 입구 자리를 비움)
  sk.box(W, 12, 0.03, 0, 4, HZ, M.glass);
  sk.box(HX - 1.15, 4, 0.03, -(HX + 1.15) / 2, 0, HZ, M.glass);
  sk.box(HX - 1.15, 4, 0.03, (HX + 1.15) / 2, 0, HZ, M.glass);
  sk.box(2.3, 1.3, 0.03, 0, 2.7, HZ, M.glass);
  sk.box(0.03, 16, D, -HX, 0, 0, M.glass);
  // 북쪽 유리: 2층부터는 통으로, 1층은 뒷문(눈싸움장 쪽) 자리를 비움
  {
    const [n0, n1] = NORTH_DOOR;
    sk.box(W, 12, 0.03, 0, 4, -HZ, M.glass);
    sk.box(n0 + HX, 4, 0.03, (-HX + n0) / 2, 0, -HZ, M.glass);
    sk.box(HX - n1, 4, 0.03, (n1 + HX) / 2, 0, -HZ, M.glass);
    sk.box(n1 - n0, 1.3, 0.03, (n0 + n1) / 2, 2.7, -HZ, M.glass);
    sk.box(0.12, 2.7, 0.14, n0, 0, -HZ, M.frame); sk.box(0.12, 2.7, 0.14, n1, 0, -HZ, M.frame);
    sk.box(n1 - n0 + 0.12, 0.12, 0.14, (n0 + n1) / 2, 2.6, -HZ, M.frame);
    sk.box(n1 - n0 + 1.0, 0.1, 1.4, (n0 + n1) / 2, 2.8, -HZ - 0.7, M.slab);                // 작은 차양
    sk.box(n1 - n0 + 0.8, 0.03, 0.03, (n0 + n1) / 2, 2.78, -HZ - 1.38, M.lightWarm);
  }
  // 동쪽 유리: 2층부터는 통으로, 1층은 옆문 자리를 비움
  {
    const [e0, e1] = EAST_DOOR;
    sk.box(0.03, 12, D, HX, 4, 0, M.glass);
    sk.box(0.03, 4, e0 + HZ, HX, 0, (-HZ + e0) / 2, M.glass);
    sk.box(0.03, 4, HZ - e1, HX, 0, (e1 + HZ) / 2, M.glass);
    sk.box(0.03, 1.3, e1 - e0, HX, 2.7, (e0 + e1) / 2, M.glass);
    sk.box(0.14, 2.7, 0.12, HX, 0, e0, M.frame); sk.box(0.14, 2.7, 0.12, HX, 0, e1, M.frame);
    sk.box(0.14, 0.12, e1 - e0 + 0.12, HX, 2.6, (e0 + e1) / 2, M.frame);
    sk.box(1.4, 0.1, e1 - e0 + 1.0, HX + 0.7, 2.8, (e0 + e1) / 2, M.slab);                 // 작은 차양
    sk.box(0.03, 0.03, e1 - e0 + 0.8, HX + 1.38, 2.78, (e0 + e1) / 2, M.lightWarm);
  }
  const nx = 8, nz = 5;
  for (let i = 0; i <= nx; i++) {
    const x = -HX + (W * i) / nx;
    if (Math.abs(x) > 1.3) sk.box(0.07, 16, 0.12, x, 0, HZ, M.frame); else sk.box(0.07, 12, 0.12, x, 4, HZ, M.frame);
    if (Math.abs(x) > 1.3) sk.box(0.07, 16, 0.12, x, 0, -HZ, M.frame); else sk.box(0.07, 12, 0.12, x, 4, -HZ, M.frame);
  }
  for (let i = 0; i <= nz; i++) { const z = -HZ + (D * i) / nz; sk.box(0.12, 16, 0.07, HX, 0, z, M.frame); sk.box(0.12, 16, 0.07, -HX, 0, z, M.frame); }
  // 코어 (엘리베이터) — 옥상 위로 펜트하우스
  sk.box(CW, 19.2, CD, CX, 0, CZ, M.core);
  sk.box(CW + 0.3, 0.2, CD + 0.3, CX, 19.2, CZ, M.slab);
  // 1층 입구: 문틀 · 차양 · 계단
  sk.box(0.12, 2.7, 0.14, -1.15, 0, HZ, M.frame); sk.box(0.12, 2.7, 0.14, 1.15, 0, HZ, M.frame);
  sk.box(2.42, 0.12, 0.14, 0, 2.6, HZ, M.frame);
  sk.box(3.4, 0.12, 1.6, 0, 2.85, HZ + 0.8, M.slab);
  sk.box(3.0, 0.03, 0.03, 0, 2.83, HZ + 1.58, M.lightWarm);
  // 옥상 유리 난간
  for (const [w, d, x, z] of [[W, 0.03, 0, HZ - 0.1], [W, 0.03, 0, -HZ + 0.1], [0.03, D, HX - 0.1, 0], [0.03, D, -HX + 0.1, 0]]) {
    sk.box(w, 1.1, d, x, 16, z, M.glassRoom);
    sk.box(w + (d > 1 ? 0.06 : 0), 0.05, d + (w > 1 ? 0.06 : 0), x, 17.1, z, M.metal);
  }
  sk.flush(shell);

  // 회사 간판 (펜트하우스 북쪽 · 동쪽, 옥상 남쪽 가장자리)
  const logoBig = signTex(CONFIG.companyName, '', { w: 1024, h: 256, bg: '#07080b', fg: '#f3dfae', size: 150 });
  panel(shell, logoBig, 2.3, 0.58, CX, 18.4, -HZ - 0.03, Math.PI);
  panel(shell, logoBig, 3.2, 0.8, CE + 0.02, 18.2, CZ, Math.PI / 2);
  panel(shell, logoBig, 3.6, 0.9, 3, 17.75, HZ - 0.3, 0);
  panel(shell, logoBig, 3.6, 0.9, 3, 17.75, HZ - 0.32, Math.PI);
  {
    const k = new Kit();
    k.box(3.8, 0.08, 0.08, 3, 17.25, HZ - 0.31, M.frame);
    k.cyl(0.04, 1.3, 1.3, 16, HZ - 0.31, M.metal, 6); k.cyl(0.04, 1.3, 4.7, 16, HZ - 0.31, M.metal, 6);
    k.flush(shell);
  }

  // ---------- 층마다 공통: 코어 · 엘리베이터 문 · 천장 조명 ----------
  const doors = [];
  floors.forEach((F) => {
    const { kit: k, col, group } = F;
    const top = F.index === ROOF;
    col(-HX, -HZ, CE, CS, true);
    k.box(1.7, 2.55, 0.1, CX, 0, CS + 0.03, M.frame);
    k.box(0.3, 0.06, 0.04, CX + 1.0, 1.2, CS + 0.1, M.metal);
    panel(group, signTex(`${F.label}  ${F.name}`, '', { w: 512, h: 96, size: 44 }), 2.2, 0.41, CX, 2.95, CS + 0.06, 0);
    const L = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.4, 0.05), M.gold);
    const R = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.4, 0.05), M.gold);
    L.position.set(CX - 0.36, 1.2, CS + 0.1); R.position.set(CX + 0.36, 1.2, CS + 0.1);
    group.add(L, R);
    doors.push({ floor: F.index, L, R, open: 0 });
    if (!top) {
      // 하얀 천장 + 사각 매립등 + 둥근 환기구
      k.box(W - 0.1, 0.03, D - 0.1, 0, CEIL - 0.03, 0, M.ceiling);
      // 작고 둥근 매립 다운라이트를 고르게
      for (let x = -6.6; x <= 9.2; x += 1.8) for (let z = -5.4; z <= 5.8; z += 1.8) {
        if (x < CE + 0.4 && z < CS + 0.4) continue;
        k.cyl(0.075, 0.012, x, CEIL - 0.045, z, M.light, 12);
      }
    }
  });

  // ---------- 1F 로비 · 카페 ----------
  {
    const F = floors[0], { kit: k, col, group } = F;
    SEATS = F.seats;
    k.box(W - 0.2, 0.02, D - 0.2, 0, 0, 0, M.stone);
    k.box(10, 0.03, D - 0.2, 5, 0, 0, M.oak);
    k.box(2.4, 0.02, 1.6, 0, 0.03, HZ - 1, M.carpetWarm); // 입구 매트
    // 1층 유리벽은 걷기를 막음 (입구만 열림)
    col(-HX, HZ - 0.1, -1.1, HZ + 0.1, true); col(1.1, HZ - 0.1, HX, HZ + 0.1, true);
    col(-HX, -HZ - 0.1, NORTH_DOOR[0] - 0.05, -HZ + 0.1, true); col(NORTH_DOOR[1] + 0.05, -HZ - 0.1, HX, -HZ + 0.1, true); // 뒷문만 열림
    k.box(2.4, 0.02, 1.4, 0, 0.03, -HZ + 0.8, M.carpetWarm); // 뒷문 매트
    panel(group, signTex(CONFIG.snowfight !== false ? '⛄ 눈싸움장  ↑' : '🌳 정원  ↑', '', { w: 512, h: 112, bg: '#13233a', fg: '#eaf4ff', size: 54 }), 1.3, 0.28, 0, 2.95, -HZ + 0.08, 0);
    col(-HX - 0.1, -HZ, -HX + 0.1, HZ, true);
    col(HX - 0.1, -HZ, HX + 0.1, EAST_DOOR[0] + 0.05, true); col(HX - 0.1, EAST_DOOR[1] - 0.05, HX + 0.1, HZ, true); // 동쪽 옆문만 열림
    k.box(1.4, 0.02, 1.4, HX - 0.8, 0.03, (EAST_DOOR[0] + EAST_DOOR[1]) / 2, M.carpetWarm); // 옆문 매트
    panel(group, signTex('👜 BOUTIQUE  →', '', { w: 512, h: 112, bg: '#0e0e12', fg: '#e8c56a', size: 54 }), 1.3, 0.28, HX - 0.08, 2.95, (EAST_DOOR[0] + EAST_DOOR[1]) / 2, -Math.PI / 2);
    // 로고 벽 (코어 동쪽 면)
    const logo = canvasTex(1024, 384, (ctx, w, h) => {
      // 아이보리 벽에 붙인 하얀 입체 글자 느낌 (배경 투명 + 그림자)
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(90,70,40,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#ffffff'; ctx.font = `800 140px ${FONT}`; ctx.fillText(CONFIG.companyName, w / 2, h / 2 - 20);
      ctx.shadowBlur = 6; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3;
      ctx.font = `600 40px ${FONT}`; ctx.fillStyle = '#b9a27e'; ctx.fillText('WELCOME', w / 2, h / 2 + 95);
    });
    panel(group, logo, 3.6, 1.35, CE + 0.03, 1.95, CZ, Math.PI / 2).material.transparent = true;
    k.box(0.04, 0.04, 3.8, CE + 0.04, 2.75, CZ, M.lightWarm);
    // 안내 데스크
    k.box(0.7, 0.72, 2.6, -5.4, 0, -4.3, M.white); col(-5.75, -5.6, -5.05, -3.0);
    k.box(0.8, 0.04, 2.7, -5.4, 0.72, -4.3, M.oak);
    k.box(0.03, 0.03, 2.4, -5.03, 0.6, -4.3, M.lightWarm);
    k.box(0.4, 0.26, 0.03, -5.55, 0.76, -4.0, M.black, Math.PI / 2);          // 비서 모니터
    k.cyl(0.05, 0.12, -5.3, 0.76, -4.9, M.pot, 8); k.ball(0.08, -5.3, 0.93, -4.9, M.leafLight); // 작은 화분
    chair(k, -6.1, 0, -4.3, Math.PI / 2);
    F.seats.pop(); // 비서 자리는 비워 둠 (NPC가 앉음)
    // 로비 소파 (창을 바라봄)
    // 로비 라운지: 둥근 러그 + 달걀 의자 + 원목 루버 칸막이
    loungeSet(k, col, -5.4, 3.5, 3, 0);
    slatArc(k, col, -5.4, 3.5, 2.3, Math.PI * 1.12, Math.PI * 1.88);
    for (const [dx, dz, y] of [[-0.6, -0.3, 2.5], [0.3, -0.6, 2.25], [0.7, 0.3, 2.6], [-0.2, 0.5, 2.35], [-0.9, 0.6, 2.7], [0.1, 0.0, 2.8]]) pendant(k, -5.4 + dx, 3.5 + dz, y);
    // ===== 사내 카페 =====
    k.box(5.2, 0.015, 3.6, 4.2, 0.03, 0.4, M.carpetWarm);                        // 테이블 구역 러그
    // 뒷카운터 (에스프레소 머신 · 그라인더 · 싱크)
    k.box(3.8, 0.68, 0.6, 7.8, 0, -5.95, M.walnut); col(5.9, -6.3, 9.7, -5.6, false, 0.72);
    k.dy = -0.27; // 캐릭터 키에 맞춰 카운터 위 물건도 함께 낮춤
    k.box(3.9, 0.04, 0.66, 7.8, 0.95, -5.95, M.white);
    k.box(0.75, 0.45, 0.45, 6.6, 0.99, -5.98, M.steel);                          // 에스프레소 머신
    k.box(0.75, 0.06, 0.45, 6.6, 1.44, -5.98, M.black);
    for (const dx of [-0.18, 0.18]) { k.cyl(0.045, 0.08, 6.6 + dx, 1.12, -5.72, M.black, 8); k.cyl(0.03, 0.02, 6.6 + dx, 1.0, -5.7, M.metal, 8); }
    k.cyl(0.012, 0.18, 6.95, 1.06, -5.72, M.metal, 6);                            // 스팀 노즐
    for (const dx of [-0.25, -0.08, 0.08, 0.25]) k.cyl(0.035, 0.06, 6.6 + dx, 1.5, -6.0, M.white, 8); // 위에 데워 둔 잔
    k.cyl(0.09, 0.32, 7.35, 0.99, -6.0, M.black, 12);                             // 그라인더
    k.cyl(0.12, 0.2, 7.35, 1.31, -6.0, M.glassRoom, 12, 0.07);
    k.box(0.5, 0.03, 0.36, 8.3, 0.98, -5.95, M.steel);                           // 싱크
    k.cyl(0.015, 0.25, 8.3, 0.99, -6.12, M.metal, 6);
    for (let i = 0; i < 3; i++) k.cyl(0.05, 0.13, 9.0 + i * 0.13, 0.99, -6.02, i % 2 ? M.mugRed : M.white, 10); // 우유 · 시럽 병
    k.dy = -0.3;
    // 벽 선반 + 원두 병 · 컵
    for (const y of [1.6, 2.0]) {
      k.box(3.6, 0.03, 0.22, 7.8, y, -6.35, M.walnut);
      for (let i = 0; i < 8; i++) {
        const x = 6.2 + i * 0.45;
        if (y < 1.8) k.cyl(0.06, 0.18, x, y + 0.03, -6.35, i % 3 === 0 ? M.coffee : (i % 3 === 1 ? M.glassRoom : M.mugYellow), 10);
        else { k.cyl(0.045, 0.08, x, y + 0.03, -6.35, M.white, 8); k.cyl(0.045, 0.08, x, y + 0.11, -6.35, M.white, 8); }
      }
    }
    const menu = canvasTex(768, 384, (ctx, w, h) => {
      ctx.fillStyle = '#1b1d18'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f0e2c0'; ctx.font = `700 50px ${FONT}`; ctx.fillText('MENU', 40, 66);
      ctx.font = `400 32px ${FONT}`; ctx.fillStyle = '#d8d2c6';
      [['아메리카노', '2.0'], ['카페라테', '2.5'], ['바닐라라테', '3.0'], ['자몽 에이드', '3.0'], ['오늘의 차', '2.0']].forEach(([a, b], i) => {
        ctx.fillText(a, 40, 124 + i * 50); ctx.textAlign = 'right'; ctx.fillText(b, w - 40, 124 + i * 50); ctx.textAlign = 'left';
      });
      ctx.fillStyle = '#9fcf8f'; ctx.font = `500 26px ${FONT}`; ctx.fillText('직원 할인 50% ☕', w - 260, 66);
    });
    k.dy = 0;
    panel(group, menu, 2.0, 1.0, 7.8, 2.45, -6.42, 0, false);
    // 앞카운터 (주문대 · 진열장 · 계산대)
    k.box(3.4, 0.72, 0.6, 7.6, 0, -3.9, M.walnut); col(5.9, -4.2, 9.3, -3.6, false, 0.77);
    k.dy = -0.33;
    k.box(3.6, 0.05, 0.75, 7.6, 1.05, -3.9, M.white);
    k.box(3.2, 0.03, 0.03, 7.6, 0.95, -3.58, M.lightWarm);
    k.box(1.1, 0.5, 0.55, 8.65, 1.1, -3.9, M.glassRoom);                         // 빵 진열장
    k.box(1.1, 0.03, 0.55, 8.65, 1.1, -3.9, M.walnut); k.box(1.04, 0.02, 0.5, 8.65, 1.33, -3.9, M.glassRoom);
    for (let i = 0; i < 5; i++) {
      k.ball(0.07, 8.25 + i * 0.2, 1.18, -3.95, i % 2 ? M.pastry : M.pastryPink, 0.6);
      k.ball(0.06, 8.25 + i * 0.2, 1.4, -3.9, i % 2 ? M.pastryPink : M.pastry, 0.7);
    }
    k.box(0.32, 0.08, 0.26, 6.55, 1.1, -3.95, M.black);                          // 계산대
    k.box(0.3, 0.2, 0.02, 6.55, 1.18, -4.03, M.screen);
    for (let i = 0; i < 4; i++) k.cyl(0.045, 0.1, 7.15, 1.1 + i * 0.09, -4.0, M.white, 10, 0.05); // 테이크아웃 컵
    k.cyl(0.05, 0.14, 7.55, 1.1, -3.8, M.glassRoom, 10);                         // 팁 병 · 꽃
    k.ball(0.07, 7.55, 1.3, -3.8, M.pastryPink);
    k.dy = 0;
    for (const x of [6.6, 7.6, 8.6]) { k.cyl(0.01, 1.1, x, 2.55, -3.9, M.black, 4); k.cyl(0.16, 0.14, x, 2.42, -3.9, M.black, 12, 0.05); k.ball(0.08, x, 2.42, -3.9, M.bulb); }
    const cafeSign = canvasTex(768, 192, (ctx, w, h) => {
      ctx.fillStyle = '#14120f'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e8d3a0'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#f3dfae'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 84px ${FONT}`; ctx.fillText(`${CONFIG.companyName} CAFE`, w / 2, h / 2 + 4);
    });
    panel(group, cafeSign, 2.4, 0.6, 7.6, 3.2, -3.88, 0);
    // 입간판
    const board = canvasTex(256, 320, (ctx, w, h) => {
      ctx.fillStyle = '#23271f'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f4f1e6'; ctx.font = `700 34px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('오늘의 커피', w / 2, 60);
      ctx.font = `400 26px ${FONT}`; ctx.fillText('에티오피아', w / 2, 120); ctx.fillText('예가체프', w / 2, 156);
      ctx.fillStyle = '#ffb547'; ctx.fillText('★ 디카페인 가능', w / 2, 230);
    });
    k.box(0.6, 0.85, 0.05, 4.2, 0, -3.0, M.walnut, -0.2); col(3.85, -3.2, 4.55, -2.8);
    panel(group, board, 0.5, 0.62, 4.2 + Math.sin(-0.2) * 0.03, 0.5, -3.0 + Math.cos(-0.2) * 0.03, -0.2, false);
    // 카페 테이블 (머그잔과 작은 꽃병)
    for (const [x, z] of [[2.6, -1.0], [5.6, -1.0], [2.6, 2.0], [5.6, 2.0]]) {
      const TH = 0.56; // 캐릭터 눈높이에 맞춘 낮은 테이블
      roundTable(k, col, x, 0, z, 0.45, TH, M.oak);
      chair(k, x - 0.8, 0, z, Math.PI / 2, M.fabricWarm);
      chair(k, x + 0.8, 0, z, -Math.PI / 2, M.fabricWarm);
      mug(k, x - 0.18, TH, z + 0.05, (x + z) % 2 ? M.white : M.mugYellow);
      mug(k, x + 0.18, TH, z - 0.05);
      k.cyl(0.03, 0.12, x, TH, z - 0.15, M.glassRoom, 8); k.ball(0.04, x, TH + 0.16, z - 0.15, M.pastryPink);
    }
    // 동쪽 벽 긴 소파 + 사각 테이블
    sofa(k, col, 9.35, 0, 1.2, -Math.PI / 2, 3.6, M.fabricGreen);
    for (const z of [0.3, 2.1]) {
      k.box(0.7, 0.04, 0.7, 8.35, 0.52, z, M.oak); k.cyl(0.04, 0.52, 8.35, 0, z, M.metal, 6); col(8.0, z - 0.35, 8.7, z + 0.35);
      chair(k, 7.5, 0, z, Math.PI / 2, M.fabricWarm);
      mug(k, 8.35, 0.56, z, M.mugRed);
    }
    // 창가 바 (입구 오른쪽, 창을 바라봄)
    k.box(7.4, 0.05, 0.45, 5.9, 0.75, HZ - 0.55, M.walnut); col(2.2, HZ - 0.8, 9.6, HZ - 0.3, false, 0.8);
    for (let x = 2.8; x <= 9.2; x += 1.1) { k.cyl(0.02, 0.75, x + 0.5, 0, HZ - 0.4, M.metal, 6); stool(k, x, 0, HZ - 1.2, 0); if (Math.round(x * 10) % 3 === 0) mug(k, x, 0.8, HZ - 0.5, M.white); }
    for (const [x, z, s] of [[-9.3, 5.8, 1], [-9.3, 1.2, 0.9], [-2, 5.7, 0.8], [2, -5.8, 0.8]]) plant(k, col, x, 0, z, s);
  }

  // ---------- 2F 업무 공간 (16자리) ----------
  let punchCanvas, punchTex;
  {
    const F = floors[1], { kit: k, col, group } = F;
    SEATS = F.seats;
    TASK = true; // 2층 · 3층은 사무용 메시 의자
    k.box(W - 0.2, 0.02, D - 0.2, 0, 0, 0, M.stone);
    carpetBlob(k, 0, -1.3, 12.5, 8.6, 0, 0.12);                                    // 책상 구역 곡선 카펫
    carpetBlob(k, 6.5, 3.6, 4.0, 3.2, 0.3, 0.2, M.carpetWarm);
    DESK = true;
    for (const zc of [-3.8, 1.2]) {
      for (const xc of [-2.5, 2.5]) {
        k.box(3.2, 0.04, 1.6, xc, 0.72, zc, M.oak);
        k.box(3.2, 0.36, 0.03, xc, 0.76, zc, M.white);
        k.box(0.05, 0.72, 1.5, xc - 1.55, 0, zc, M.metal); k.box(0.05, 0.72, 1.5, xc + 1.55, 0, zc, M.metal);
        col(xc - 1.6, zc - 0.8, xc + 1.6, zc + 0.8, false, 0.76);
        // 스탠드 조명 (밤에 켜짐)
        k.cyl(0.012, 0.42, xc, 0.76, zc, M.black, 6); k.box(0.22, 0.05, 0.1, xc, 1.18, zc, M.lamp);
        for (const dx of [-0.8, 0.8]) for (const s of [-1, 1]) {
          const x = xc + dx;
          k.box(0.6, 0.36, 0.02, x, 0.92, zc + s * 0.45, M.black);
          k.box(0.56, 0.32, 0.006, x, 0.94, zc + s * 0.476, M.screen);        // 화면 (모니터 앞으로 띄워 깜빡임 방지)
          k.box(0.42, 0.02, 0.14, x, 0.76, zc + s * 0.6, M.black);              // 키보드
          k.cyl(0.03, 0.12, x, 0.76, zc + s * 0.47, M.metal, 6);                 // 모니터 받침
          k.box(0.06, 0.02, 0.1, x + 0.3, 0.76, zc + s * 0.6, M.white);          // 마우스
          const seed = Math.round((x + 10) * 3 + zc * 7 + s * 5);
          mug(k, x - 0.33, 0.76, zc + s * 0.62, [M.white, M.mugRed, M.mugYellow][Math.abs(seed) % 3]);
          if (seed % 2) k.box(0.22, 0.03, 0.3, x + 0.1, 0.76, zc + s * 0.3, M.paper, 0.15 * s); // 서류
          if (seed % 3 === 0) { k.cyl(0.05, 0.08, x - 0.6, 0.76, zc + s * 0.3, M.pot, 8); k.ball(0.08, x - 0.6, 0.9, zc + s * 0.3, M.leaf); } // 작은 화분
          k.box(0.38, 0.55, 0.45, x + 0.45, 0.02, zc + s * 0.4, M.metal);        // 서랍장
          chair(k, x, 0, zc + s * 1.15, s > 0 ? Math.PI : 0);
        }
      }
    }
    // 팀장 자리
    k.box(0.85, 0.05, 1.8, 8.4, 0.74, -3.8, M.walnut); k.box(0.05, 0.72, 1.7, 8.8, 0.02, -3.8, M.walnut);
    col(7.95, -4.7, 8.85, -2.9);
    k.box(0.03, 0.38, 0.6, 8.6, 0.94, -3.8, M.black);
    chair(k, 7.5, 0, -3.8, Math.PI / 2);
    DESK = false;
    // 서류장 (북쪽 창가) + 바인더
    for (let i = 0; i < 3; i++) {
      const x = 4.9 + i * 0.85;
      k.box(0.8, 1.0, 0.45, x, 0, -6.15, M.white); k.box(0.7, 0.02, 0.02, x, 0.5, -5.92, M.metal);
      for (let j = 0; j < 5; j++) k.box(0.06, 0.28, 0.22, x - 0.25 + j * 0.12, 1.0, -6.15, [M.mugRed, M.books2, M.mugYellow, M.books, M.fabricGreen][j]);
    }
    col(4.45, -6.4, 7.05, -5.9);
    // 벽시계 · 팀 보드 (코어 동쪽 면)
    const clock = canvasTex(256, 256, (ctx) => {
      ctx.fillStyle = '#f7f5ef'; ctx.beginPath(); ctx.arc(128, 128, 120, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 8; ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; ctx.fillStyle = '#333'; ctx.fillRect(128 + Math.sin(a) * 96 - 3, 128 - Math.cos(a) * 96 - 3, 6, 6); }
      ctx.lineCap = 'round'; ctx.strokeStyle = '#222'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 50, 128 - 30); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 40); ctx.stroke();
    });
    const clockMesh = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ map: clock, roughness: 0.5 }));
    clockMesh.position.set(CE + 0.03, 2.8, -3.0); clockMesh.rotation.y = Math.PI / 2; group.add(clockMesh);
    const team = canvasTex(512, 320, (ctx, w, h) => {
      ctx.fillStyle = '#c9a77c'; ctx.fillRect(0, 0, w, h);
      const notes = [['#fff59a', '기획안 마감 금요일'], ['#ffc4d6', '점심 메뉴 투표!'], ['#b9f0c9', '새 팀원 환영해요'], ['#bfe0ff', '회의실 예약 확인']];
      notes.forEach(([c, t], i) => {
        const x = 24 + (i % 2) * 248, y = 24 + Math.floor(i / 2) * 148;
        ctx.fillStyle = c; ctx.fillRect(x, y, 216, 124);
        ctx.fillStyle = '#d23'; ctx.beginPath(); ctx.arc(x + 108, y + 10, 7, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#333'; ctx.font = `500 24px ${FONT}`; ctx.fillText(t, x + 14, y + 70);
      });
    });
    panel(group, team, 1.8, 1.12, CE + 0.03, 1.6, -4.9, Math.PI / 2, false);
    // 옷걸이 · 휴지통
    k.cyl(0.025, 1.7, -9.4, 0, 0.3, M.walnut, 6); k.cyl(0.22, 0.03, -9.4, 0, 0.3, M.walnut, 10);
    for (let a = 0; a < 4; a++) k.box(0.18, 0.02, 0.02, -9.4 + Math.cos(a * 1.57) * 0.09, 1.62, 0.3 + Math.sin(a * 1.57) * 0.09, M.walnut, a * 1.57);
    k.cyl(0.18, 0.2, -9.42, 1.35, 0.3, M.fabricBlue, 8, 0.12);                   // 걸린 겉옷
    col(-9.65, 0.05, -9.15, 0.55);
    for (const [x, z] of [[-4.4, -1.25], [4.4, -1.25], [0, -1.25]]) k.cyl(0.13, 0.32, x, 0, z, M.metal, 10, 0.15);
    // 창가 노트북 바 (서쪽 창을 바라보고 스툴에 앉아 일하기 — 4층 창가 바처럼)
    k.box(0.5, 0.05, 4.6, -9.4, 0.75, 3.2, M.walnut); col(-9.7, 0.9, -9.1, 5.5, false, 0.8);
    for (const z of [1.1, 3.2, 5.3]) k.cyl(0.02, 0.75, -9.4, 0, z, M.metal, 6);
    DESK = true;
    for (const z of [1.6, 2.65, 3.7, 4.75]) {
      stool(k, -8.7, 0, z, -Math.PI / 2);
      k.box(0.24, 0.015, 0.32, -9.32, 0.8, z, M.metal);                       // 노트북 바닥
      k.box(0.014, 0.22, 0.32, -9.45, 0.8, z, M.metal);                       // 노트북 화면 뒷판
      k.box(0.004, 0.19, 0.29, -9.44, 0.815, z, M.screen);                    // 화면
      mug(k, -9.35, 0.8, z + 0.3, z > 3 ? M.mugYellow : M.white);
    }
    DESK = false;
    pendant(k, -9.2, 2.1); pendant(k, -9.2, 4.2);
    // 🥊 샌드백 '오늘의 순위' 전광판 — 동쪽 벽(엘리베이터에서 내리면 바로 정면), 11-29 화이트보드 대신
    {
      const wx = HX - 0.16, wz = -0.3, bw = 2.8, bh = bw * 580 / 1280, by = 1.8;
      k.box(0.12, CEIL, 3.6, wx, 0, wz, M.white); col(wx - 0.1, wz - 1.85, HX, wz + 1.85, true);              // 창 앞에 세운 흰 벽
      k.box(0.06, bh + 0.12, bw + 0.12, wx - 0.08, by - bh / 2 - 0.06, wz, M.black);                          // 화면 테두리
      punchCanvas = document.createElement('canvas'); punchCanvas.width = 1280; punchCanvas.height = 580;
      punchTex = new THREE.CanvasTexture(punchCanvas); punchTex.colorSpace = THREE.SRGBColorSpace;
      drawPunchBoard(punchCanvas, []); punchTex.needsUpdate = true;
      panel(group, punchTex, bw, bh, wx - 0.115, by, wz, -Math.PI / 2);
    }
    // 창가 작은 회의 테이블
    roundTable(k, col, 6.5, 0, 3.6, 0.65, 0.74, M.oak);
    slatArc(k, col, 6.5, 3.6, 1.95, Math.PI * 1.12, Math.PI * 1.88);
    pendant(k, 6.5, 3.6);
    for (let a = 0; a < 4; a++) { const t = (a / 4) * Math.PI * 2 + 0.4; chair(k, 6.5 + Math.sin(t) * 1.1, 0, 3.6 + Math.cos(t) * 1.1, t + Math.PI, M.fabricGreen); }
    // 프린터 · 정수기
    k.box(0.7, 0.9, 0.6, 9.4, 0, 0.6, M.white); k.box(0.6, 0.1, 0.5, 9.4, 0.9, 0.6, M.black); col(9.0, 0.25, 9.8, 0.95);
    k.box(0.4, 1.2, 0.4, 9.5, 0, -0.5, M.white); k.cyl(0.15, 0.4, 9.5, 1.2, -0.5, M.glassRoom); col(9.25, -0.75, 9.75, -0.25);
    for (const [x, z, s] of [[9.3, 5.8, 1], [-6.6, -1.2, 0.8]]) plant(k, col, x, 0, z, s);
    // ☕ 홈카페장 (남서쪽 창가, 나무 자리) — 커피 머신 · 그라인더 · 주전자 · 컵 선반
    {
      const cx = -6.8, cz = 6.05;
      k.box(2.6, 0.86, 0.5, cx, 0, cz, M.white); k.box(2.66, 0.04, 0.56, cx, 0.86, cz, M.walnut);
      for (const dx of [-0.65, 0.65]) k.box(0.02, 0.6, 0.01, cx + dx, 0.13, cz - 0.255, M.metal);   // 문 손잡이 선
      col(cx - 1.35, cz - 0.3, cx + 1.35, cz + 0.4);
      // 커피 머신
      k.box(0.38, 0.42, 0.32, cx - 0.85, 0.9, cz + 0.02, M.black); k.box(0.38, 0.05, 0.32, cx - 0.85, 1.32, cz + 0.02, M.metal);
      k.box(0.24, 0.02, 0.12, cx - 0.85, 0.92, cz - 0.17, M.metal); k.cyl(0.03, 0.06, cx - 0.85, 1.1, cz - 0.12, M.metal, 8);
      k.cyl(0.035, 0.06, cx - 0.85, 0.94, cz - 0.17, M.white, 10);
      // 그라인더 (원두 통)
      k.cyl(0.07, 0.24, cx - 0.35, 0.9, cz + 0.05, M.black, 10); k.cyl(0.05, 0.14, cx - 0.35, 1.14, cz + 0.05, M.glassRoom, 10, 0.085);
      k.cyl(0.07, 0.06, cx - 0.35, 1.15, cz + 0.05, M.coffee, 10);
      // 전기 주전자 · 드리퍼
      k.cyl(0.075, 0.18, cx + 0.1, 0.9, cz + 0.05, M.metal, 12, 0.06); k.box(0.02, 0.1, 0.06, cx + 0.18, 0.96, cz + 0.05, M.black);
      k.cyl(0.035, 0.07, cx + 0.45, 0.98, cz, M.white, 10, 0.07); k.cyl(0.06, 0.08, cx + 0.45, 0.9, cz, M.glassRoom, 10);
      // 머그 · 쟁반
      k.box(0.5, 0.02, 0.3, cx + 0.95, 0.9, cz, M.oak);
      mug(k, cx + 0.82, 0.92, cz - 0.05, M.mugRed); mug(k, cx + 1.02, 0.92, cz + 0.06, M.mugYellow); mug(k, cx + 1.1, 0.92, cz - 0.07, M.white);
      // 위 선반 2단 + 원두 병 · 컵
      for (const dx of [-1.25, 1.25]) k.box(0.04, 1.1, 0.25, cx + dx, 0.9, cz + 0.12, M.walnut);
      for (const y of [1.5, 1.92]) {
        k.box(2.54, 0.03, 0.26, cx, y, cz + 0.12, M.walnut);
        for (let i = 0; i < 7; i++) {
          const x = cx - 1.05 + i * 0.35;
          if (y < 1.7) k.cyl(0.055, 0.16, x, y + 0.03, cz + 0.12, i % 3 === 0 ? M.coffee : (i % 3 === 1 ? M.glassRoom : M.mugYellow), 10);
          else { k.cyl(0.045, 0.08, x, y + 0.03, cz + 0.12, i % 2 ? M.white : M.pastelBlue, 8); k.cyl(0.045, 0.08, x, y + 0.11, cz + 0.12, M.white, 8); }
        }
      }
      k.box(0.3, 0.2, 0.2, cx + 0.95, 1.95, cz + 0.12, M.lime);                                        // 작은 화분 받침
      k.ball(0.12, cx + 0.95, 2.22, cz + 0.12, M.leaf);
      const sign = signTex('HOME CAFE', '오늘의 커피 한 잔 ☕', { w: 512, h: 160, bg: '#2b2420', fg: '#f3e2c4', size: 64 });
      panel(group, sign, 0.9, 0.28, cx - 0.6, 2.32, cz + 0.2, Math.PI, false);
      pendant(k, cx, cz - 0.3);
    }
  }

  // ---------- 3F 회의실 2개 + 공지판 ----------
  let noticeCanvas, noticeTex, investCanvas, investTex;
  {
    const F = floors[2], { kit: k, col, group } = F;
    SEATS = F.seats;
    k.box(W - 0.2, 0.02, D - 0.2, 0, 0, 0, M.stone);
    k.box(17.4, 0.03, 4.4, 1.25, 0, -4.25, M.oak);                                // 회의실은 원목 바닥
    // 복도 천장의 곡선 LED 라인
    { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(-7 + 16 * t, CEIL - 0.06, -1.3 + 0.9 * Math.pow(t, 6))); }
      for (let a = 0; a <= 12; a++) { const q = (a / 12) * Math.PI / 2; pts.push(new THREE.Vector3(9 + Math.sin(q) * 0.6, CEIL - 0.06, -0.4 + (1 - Math.cos(q)) * 0.6 + a * 0.15)); }
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 4), M.light)); }
    carpetBlob(k, 2.5, 3.6, 9, 4.6, 0.1, 0.3);
    // 남쪽 칸막이 (z = -2): 나무벽(공지판) | 문A | 유리 | 벽 | 유리 | 문B | 유리
    k.box(3.3, CEIL, 0.2, -5.85, 0, -2, M.walnut); col(-7.5, -2.1, -4.2, -1.9, true);
    for (const [a, b] of [[-2.8, 1.5], [1.5, 4.8], [6.2, 10]]) {
      k.box(b - a, CEIL, 0.03, (a + b) / 2, 0, -2, M.glassRoom); col(a, -2.1, b, -1.9, true);
      k.box(b - a, 0.05, 0.08, (a + b) / 2, 0, -2, M.frame); k.box(b - a, 0.05, 0.08, (a + b) / 2, CEIL - 0.05, -2, M.frame);
      k.box(b - a, 0.25, 0.035, (a + b) / 2, 1.1, -2, M.white);
    }
    for (const x of [-3.5, 5.5]) {
      k.box(0.08, CEIL, 0.12, x - 0.72, 0, -2, M.frame); k.box(0.08, CEIL, 0.12, x + 0.72, 0, -2, M.frame);
      k.box(1.52, CEIL - 2.4, 0.12, x, 2.4, -2, M.frame);
    }
    k.box(0.2, CEIL, 4.5, 1.5, 0, -4.25, M.walnut); col(1.4, -HZ, 1.6, -2, true);
    panel(group, signTex('회의실 A'), 1.2, 0.3, -3.5, 2.95, -1.93, 0);
    panel(group, signTex('회의실 B'), 1.2, 0.3, 5.5, 2.95, -1.93, 0);
    const meeting = (cx, len, n, mat) => {
      k.box(len, 0.06, 1.4, cx, 0.72, -4.3, M.walnut); col(cx - len / 2, -5.0, cx + len / 2, -3.6);
      k.box(0.3, 0.72, 0.3, cx - len / 2 + 0.5, 0, -4.3, M.black); k.box(0.3, 0.72, 0.3, cx + len / 2 - 0.5, 0, -4.3, M.black);
      for (let i = 0; i < n; i++) {
        const x = cx - len / 2 + 0.55 + (i * (len - 1.1)) / (n - 1);
        chair(k, x, 0, -3.15, Math.PI, mat); chair(k, x, 0, -5.45, 0, mat);
      }
    };
    meeting(-2.9, 3.8, 3, M.fabricWarm);
    meeting(5.9, 4.4, 3, M.fabricWarm);
    pendant(k, -3.6, -4.3, 2.2); pendant(k, -2.2, -4.3, 2.2); pendant(k, 5.1, -4.3, 2.2); pendant(k, 6.7, -4.3, 2.2);
    const tvTex = (label) => canvasTex(640, 360, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#16223f'); g.addColorStop(1, '#2d5a8a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff'; ctx.font = `700 50px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(label, w / 2, h / 2 - 6);
      ctx.font = `400 26px ${FONT}`; ctx.fillStyle = '#b8c8e8'; ctx.fillText('화면 공유 대기 중', w / 2, h / 2 + 44);
    });
    k.box(0.06, 1.3, 2.2, CE + 0.03, 1.2, -4.3, M.black);
    panel(group, tvTex('회의실 A'), 2.1, 1.18, CE + 0.07, 1.85, -4.3, Math.PI / 2);
    k.box(0.06, 1.3, 2.2, 1.63, 1.2, -4.3, M.black);
    panel(group, tvTex('회의실 B'), 2.1, 1.18, 1.67, 1.85, -4.3, Math.PI / 2);
    // 공지판 (나무벽 남쪽 면)
    noticeCanvas = document.createElement('canvas');
    noticeCanvas.width = 1024; noticeCanvas.height = 576;
    noticeTex = new THREE.CanvasTexture(noticeCanvas);
    noticeTex.colorSpace = THREE.SRGBColorSpace;
    k.box(3.1, 1.85, 0.06, -5.85, 0.95, -1.87, M.frame);
    panel(group, noticeTex, 2.95, 1.66, -5.85, 1.88, -1.83, 0);
    // 홀: 대기 소파 · 폰부스 · 벤치
    loungeSet(k, col, 3.0, 3.9, 3, Math.PI);
    slatArc(k, col, 3.0, 3.9, 2.2, Math.PI * 0.55, Math.PI * 1.35);
    pendant(k, 3.0, 3.9);
    for (const x of [7.3, 8.9]) {
      k.box(1.4, 2.3, 1.4, x, 0, 5.6, M.glassRoom); k.box(1.4, 0.08, 1.4, x, 2.3, 5.6, M.frame);
      k.box(0.55, 0.45, 0.45, x, 0, 5.95, M.fabricWarm);
      col(x - 0.7, 4.9, x + 0.7, 6.3, true);
    }
    k.box(3, 0.45, 0.5, -5, 0, 6.0, M.oak); col(-6.5, 5.75, -3.5, 6.25);
    for (const [x, z, s] of [[-9.3, 5.8, 1], [-0.5, 5.8, 0.8], [9.3, -1.35, 0.9]]) plant(k, col, x, 0, z, s);
    // 💹 투자 상담실 (동쪽 창가): 시세 전광판 · 상담 책상 · 손님 의자. sg = 손님 쪽 방향(+1 동쪽 / -1 서쪽)
    {
      const { x: ix, z: iz, s: sg = 1 } = INVEST, wx = ix - sg * 1.4, face = sg * Math.PI / 2;
      carpetBlob(k, ix + sg * 1.4, iz, 4.2, 3.4, 0, 0.2, M.carpetWarm);
      k.box(0.12, 2.0, 3.0, wx, 0, iz, M.walnut); col(Math.min(wx - sg * 0.2, wx + sg * 0.15), iz - 1.55, Math.max(wx - sg * 0.2, wx + sg * 0.15), iz + 1.55, true);  // 전광판 벽
      k.box(0.05, 1.5, 2.7, wx + sg * 0.08, 0.7, iz, M.black);
      investCanvas = document.createElement('canvas'); investCanvas.width = 1024; investCanvas.height = 576;
      investTex = new THREE.CanvasTexture(investCanvas); investTex.colorSpace = THREE.SRGBColorSpace;
      panel(group, investTex, 2.6, 1.4, wx + sg * 0.11, 1.45, iz, face);
      panel(group, signTex('💹 투자 상담실', '주식 · 적금 (게임 속 가상 돈)', { w: 640, h: 160, size: 58 }), 1.6, 0.4, wx + sg * 0.07, 2.38, iz, face);
      // 상담 책상 (캐릭터 키에 맞춘 낮은 책상) + 상담원 의자
      const dx = (d) => ix + sg * d;
      k.box(0.8, 0.05, 1.7, dx(0.75), 0.5, iz, M.walnut); k.box(0.05, 0.48, 1.6, dx(1.12), 0.02, iz, M.walnut);
      for (const dz of [-0.78, 0.78]) k.box(0.7, 0.5, 0.05, dx(0.75), 0, iz + dz, M.walnut);
      col(Math.min(dx(0.33), dx(1.17)), iz - 0.88, Math.max(dx(0.33), dx(1.17)), iz + 0.88, false, 0.55);
      k.box(0.03, 0.24, 0.38, dx(0.5), 0.55, iz - 0.4, M.black); k.box(0.006, 0.21, 0.34, dx(0.52), 0.565, iz - 0.4, M.screen); // 모니터
      k.box(0.25, 0.02, 0.3, dx(0.85), 0.55, iz + 0.3, M.paper, 0.2);                                                         // 상담 서류
      mug(k, dx(0.6), 0.55, iz + 0.55, M.white);
      k.cyl(0.22, 0.06, ix, 0.36, iz, M.fabricGreen, 12); k.cyl(0.03, 0.36, ix, 0, iz, M.metal, 6); k.cyl(0.2, 0.03, ix, 0, iz, M.metal, 10);
      k.box(0.06, 0.45, 0.42, dx(-0.22), 0.42, iz, M.fabricGreen);
      for (const dz of [-0.55, 0.55]) chair(k, dx(1.85), 0, iz + dz, -face, M.fabricGreen);
      pendant(k, dx(0.75), iz);
    }
  }

  // ---------- 4F 라운지 ----------
  {
    const F = floors[3], { kit: k, col, group } = F;
    SEATS = F.seats;
    TASK = false;
    k.box(W - 0.2, 0.02, D - 0.2, 0, 0, 0, M.oak);
    // 곡선 올리브 카펫 위에 라임 · 크림 콩 소파, 파스텔 빈백, 스테인리스 원탁
    carpetBlob(k, 0.5, 2.6, 8.5, 4.8, -0.08, 0.3);
    blobSofa(k, col, -0.6, 1.6, 0.15, M.lime, 2.6, 1.0);
    blobSofa(k, col, 2.6, 3.3, -0.4, M.cream, 2.4, 1.0);
    blobSofa(k, col, 0.4, 4.4, 0.05, M.lime, 2.0, 0.85);
    steelTable(k, col, 1.0, 2.6, 0.3, 0.45); steelTable(k, col, -2.0, 3.4, 0.24, 0.4);
    beanBag(k, col, -3.4, 2.2, M.pastelYellow); beanBag(k, col, -4.5, 3.4, M.pastelBlue);
    // 창가 바
    k.box(14, 0.05, 0.45, 2.3, 0.75, HZ - 0.55, M.walnut); col(-4.7, HZ - 0.8, 9.3, HZ - 0.3, false, 0.8);
    for (let x = -4.1; x <= 9; x += 1.2) { k.cyl(0.02, 0.75, x + 0.6, 0, HZ - 0.4, M.metal, 6); stool(k, x, 0, HZ - 1.2); }
    // 탕비실 (북쪽)
    k.box(5.6, 0.92, 0.6, -3.9, 0, -6.1, M.white); col(-6.7, -6.45, -1.1, -5.8);
    k.box(5.6, 0.04, 0.65, -3.9, 0.92, -6.1, M.walnut);
    k.box(0.85, 2, 0.7, -0.5, 0, -6.05, M.metal); col(-0.95, -6.45, -0.05, -5.7);
    k.box(0.5, 0.35, 0.4, -5.8, 0.94, -6.1, M.black);
    for (const x of [-5.8, -3.9, -2]) k.box(1.5, 0.65, 0.33, x, 1.9, -6.3, M.white);
    slatArc(k, col, -4.0, 2.8, 1.9, Math.PI * 0.55, Math.PI * 1.45);
    pendant(k, -4.6, -3.8); pendant(k, -3.2, -3.8);
    // 아일랜드 테이블
    k.box(3, 0.06, 1.0, -3.9, 0.72, -3.8, M.walnut); k.box(2.7, 0.7, 0.75, -3.9, 0, -3.8, M.white); col(-5.4, -4.3, -2.4, -3.3, false, 0.78);
    for (const x of [-5, -3.9, -2.8]) stool(k, x, 0, -2.85, Math.PI);
    // (탁구대 자리 — 지금은 비워 둠)
    const TX = 1.6, TZ = -4.3;
    // ===== 결투장 (칼싸움) =====
    k.cyl(1.75, 0.012, ARENA.x, 0.03, ARENA.z, M.black, 40);
    k.cyl(1.62, 0.014, ARENA.x, 0.031, ARENA.z, M.mugRed, 40);
    k.cyl(1.45, 0.016, ARENA.x, 0.032, ARENA.z, M.black, 40);
    k.box(0.06, 0.017, 1.2, ARENA.x, 0.033, ARENA.z, M.white);
    const arenaSign = canvasTex(768, 160, (ctx, w, h) => {
      ctx.fillStyle = '#0d0f16'; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 80px ${FONT}`;
      ctx.fillStyle = '#ffcf6b'; ctx.fillText('⚔️ DUEL ARENA', w / 2, h / 2 + 4);
    });
    panel(group, arenaSign, 2.2, 0.46, ARENA.x, 2.6, -HZ + 0.15, 0);
    void TX; void TZ; // 탁구대는 뺐음
    // 대형 TV (코어 동쪽 면)
    k.box(0.06, 1.4, 2.4, CE + 0.03, 1.1, CZ, M.black);
    const tv = canvasTex(640, 360, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e1a33'); g.addColorStop(1, '#3a2a55');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffd99a'; ctx.font = `700 54px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('LOUNGE', w / 2, h / 2);
      ctx.font = `400 26px ${FONT}`; ctx.fillStyle = '#c8c0dd'; ctx.fillText('오늘도 수고했어요 :)', w / 2, h / 2 + 50);
    });
    panel(group, tv, 2.3, 1.3, CE + 0.07, 1.8, CZ, Math.PI / 2);
    for (const [x, z, s] of [[-9.3, 5.8, 1.1], [-6.6, -1.2, 0.8]] /* 12-15 4층 동쪽 화분은 순위 보드를 가려서 치움 */) plant(k, col, x, 0, z, s);
    // 💆 안마의자 3대 (서쪽 창가, 라운지 쪽을 바라봄) + 작은 간판
    carpetBlob(k, -8.9, 2.9, 2.2, 4.6, 0, 0.15, M.carpetWarm);
    for (const z of [1.5, 2.9, 4.3]) massageChair(k, col, -9.0, z, Math.PI / 2);
    panel(group, signTex('💆 안마의자', '앉으면 시원하게 두두두~', { w: 640, h: 160, size: 58 }), 1.4, 0.35, -9.93, 2.25, 2.9, Math.PI / 2);
    // ===== 오락존: 투명 부스 5칸 + 샌드백 =====
    const FX = 8.4; // 부스 앞 유리 위치
    k.box(10 - FX, 0.03, 8.5, (FX + 10) / 2, 0.02, -2.15, M.black);              // 고무 바닥
    for (let i = 0; i <= 5; i++) {                                                // 칸막이 유리
      const z = -6.4 + i * 1.7;
      k.box(10 - FX, 2.3, 0.04, (FX + 10) / 2, 0, z, M.glassRoom);
      k.box(10 - FX, 0.06, 0.08, (FX + 10) / 2, 2.3, z, M.metal);
      k.box(0.08, 2.36, 0.08, FX, 0, z, M.metal);
      col(FX, z - 0.06, 10, z + 0.06);
    }
    for (const b of BOOTHS) {
      // 앞 유리 (가운데 0.8m는 열린 입구)
      for (const [a, c] of [[b.z1, b.zc - 0.4], [b.zc + 0.4, b.z2]]) {
        k.box(0.04, 2.3, c - a, FX, 0, (a + c) / 2, M.glassRoom); col(FX - 0.06, a, FX + 0.06, c);
      }
      k.box(0.08, 0.06, 1.7, FX, 2.3, b.zc, M.metal);
      k.box(0.03, 0.03, 1.6, FX - 0.05, 2.22, b.zc, M.lamp);                      // 부스 위 조명 띠
      k.box(1.2, 0.06, 0.06, b.bagX, 2.3, b.zc, M.metal);                          // 샌드백 거는 봉
      k.box(1.0, 0.02, 0.8, 8.95, 0.05, b.zc, [M.mugRed, M.books2, M.mugYellow, M.fabricGreen, M.pastryPink][b.i]); // 칸 색 매트
      col(b.bagX - 0.24, b.zc - 0.24, b.bagX + 0.24, b.zc + 0.24);
      panel(group, signTex(`${b.i + 1}`, '', { w: 128, h: 128, size: 90, bg: '#101218', fg: ['#ff6b6b', '#4f8cff', '#ffb547', '#3ecf8e', '#ff7ac6'][b.i] }), 0.32, 0.32, FX - 0.07, 2.55, b.zc, -Math.PI / 2);
    }
    const arcadeSign = canvasTex(768, 160, (ctx, w, h) => {
      ctx.fillStyle = '#0d0f16'; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 78px ${FONT}`;
      ctx.fillStyle = '#ff6b9a'; ctx.fillText('🥊 PUNCH ZONE', w / 2, h / 2 + 4);
    });
    panel(group, arcadeSign, 2.4, 0.5, FX - 0.07, 3.1, -2.15, -Math.PI / 2);
    // 🥊 오늘의 순위 보드 (12-15 사용자: '4층에서도 보이게' → '부스 위는 4·5 숫자를 가려서, 샌드백 오른쪽 빈 곳에 보드처럼')
    // 2층 전광판과 같은 그림(텍스처)을 다리 달린 스탠드 보드에. 부스 쪽(북서)을 살짝 바라봄
    if (punchTex) {
      const bw = 2.2, bh = bw * 580 / 1280, by = 1.45, ry = -Math.PI / 2 - 0.35, st = new THREE.Group();
      st.position.set(9.0, 0, 4.2); st.rotation.y = ry; group.add(st);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, bh + 0.12, 0.06), M.black); frame.position.set(0, by, -0.035); st.add(frame);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: punchTex })); scr.position.set(0, by, 0.001); st.add(scr);
      for (const e of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, by, 0.06), M.metal); leg.position.set(e * (bw / 2 - 0.2), by / 2, -0.04); st.add(leg);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.6), M.metal); foot.position.set(e * (bw / 2 - 0.2), 0.02, -0.04); st.add(foot);
      }
      st.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      col(8.5, 3.6, 9.6, 4.8);
    }
  }

  // ---------- 옥상 테라스 ----------
  const roofLights = [];
  {
    const F = floors[4], { kit: k, col } = F;
    SEATS = F.seats;
    k.box(W - 0.2, 0.05, D - 0.2, 0, 0, 0, M.deck);
    for (let x = -9.75; x <= 9.75; x += 0.5) k.box(0.02, 0.01, D - 0.2, x, 0.05, 0, M.walnut);
    sofa(k, col, 0, 0, 1.4, 0, 3.0, M.fabricGray);
    sofa(k, col, -2.6, 0, 2.9, Math.PI / 2, 2.0, M.fabricGray);
    sofa(k, col, 2.6, 0, 2.9, -Math.PI / 2, 2.0, M.fabricGray);
    // ===== 불멍존: 둥근 돌 화로 + 장작 + 일렁이는 불꽃 =====
    k.cyl(1.25, 0.02, 0, 0.05, 3.0, M.stoneLight, 32);                          // 화로 둘레 돌 바닥
    k.cyl(0.62, 0.32, 0, 0.05, 3.0, M.stoneLight, 24, 0.66);                     // 돌 화로
    k.cyl(0.5, 0.03, 0, 0.36, 3.0, M.black, 24);                                 // 안쪽 재
    for (let i = 0; i < 5; i++) {                                                 // 장작 (원뿔 모양으로 기대 세움)
      const a = (i / 5) * Math.PI * 2;
      k.add(new THREE.CylinderGeometry(0.045, 0.05, 0.62, 6).rotateX(0.55), M.walnut, Math.sin(a) * 0.14, 0.58, 3.0 + Math.cos(a) * 0.14, a + Math.PI);
    }
    col(-0.68, 2.32, 0.68, 3.68, false, 0.4);
    for (const [x, z] of [[5.5, -3.6], [7.9, -0.6]]) {
      roundTable(k, col, x, 0, z, 0.5);
      k.cyl(0.03, 2.4, x, 0.74, z, M.metal, 6);
      k.cyl(1.3, 0.35, x, 2.9, z, M.white, 16, 0.02);
      chair(k, x - 0.8, 0, z, Math.PI / 2, M.white); chair(k, x + 0.8, 0, z, -Math.PI / 2, M.white);
    }
    for (const [x, z] of [[-6, 5.6], [7.5, 5.6], [-3.5, -5.6], [9, -5.6]]) {
      k.box(1.5, 0.6, 1.0, x, 0, z, M.stoneLight); col(x - 0.75, z - 0.5, x + 0.75, z + 0.5);
      k.cyl(0.08, 1.1, x, 0.6, z, M.walnut, 6);
      k.ball(0.8, x, 1.95, z, M.leaf, 1.1); k.ball(0.5, x + 0.35, 2.45, z - 0.2, M.leaf);
    }
    k.box(5, 0.45, 0.55, 3.2, 0, -6.0, M.oak); col(0.7, -6.3, 5.7, -5.7);
    k.cyl(0.05, 1.1, -8.5, 0, 5.8, M.metal, 6); k.box(0.2, 0.2, 0.6, -8.5, 1.15, 5.8, M.black); col(-8.75, 5.55, -8.25, 6.05);
    const poles = [[-6.5, -1.2], [9.5, -1.2], [9.5, 6.2], [-6.5, 6.2]];
    for (const [x, z] of poles) k.cyl(0.05, 2.9, x, 0, z, M.black, 6);
    const string = (x0, z0, x1, z1, sag) => {
      const n = Math.max(6, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.8));
      for (let j = 0; j <= n; j++) { const t = j / n; roofLights.push([x0 + (x1 - x0) * t, 2.85 - Math.sin(t * Math.PI) * sag, z0 + (z1 - z0) * t]); }
    };
    for (let i = 0; i < 4; i++) { const [a, b] = poles[i], [c, d] = poles[(i + 1) % 4]; string(a, b, c, d, 0.5); }
    string(-6.5, -1.2, 9.5, 6.2, 0.7);
    if (XMAS) string(9.5, -1.2, -6.5, 6.2, 0.7);
    roofLights.forEach(([x, y, z], i) => (XMAS ? k.add(ICO, xmasBulb(i), x, y, z, 0, 0.055, 0.055, 0.055) : k.ball(0.045, x, y, z, M.bulb)));
    if (XMAS) {
      // 🎄 옥상 크리스마스: 큰 트리 · 선물 더미 · 눈사람 · 사탕 지팡이 · 눈 쌓인 화분 · 눈 더미
      xmasTree(k, 0, 0.05, -3.2, 4.4, 0.32, 5);
      xmasGifts(k, 0, -3.2, 9, 1.75, 3, 0.05);
      polarBear(k, 1.3, 0.05, -1.75, 0.7, 0.3);
      col(-1.5, -4.7, 1.5, -1.7, false, 0.5); F.colliders[F.colliders.length - 1].noStand = true;
      snowman(k, -4.6, 0.7, 0.4); col(-5.05, 0.25, -4.15, 1.15, false, 1.6); F.colliders[F.colliders.length - 1].noStand = true;
      snowman(k, 4.4, 1.0, -0.5); col(3.95, 0.55, 4.85, 1.45, false, 1.6); F.colliders[F.colliders.length - 1].noStand = true;
      for (const [x, z, ry] of [[-2.3, -2.2, 0], [2.3, -2.2, Math.PI], [-2.3, -4.3, 0], [2.3, -4.3, Math.PI]]) candyCane(k, x, z, 1.1, ry);
      for (const [x, z] of [[-6, 5.6], [7.5, 5.6], [-3.5, -5.6], [9, -5.6]]) k.add(BALL, XM.snow, x, 2.42, z, 0, 0.62, 0.22, 0.62);
      for (const [x, z, w] of [[-9.2, 6.0, 1.3], [9.3, 0.8, 1.0], [-6.8, -6.0, 1.1], [6.5, 6.1, 1.4], [-0.5, 6.1, 0.9]]) k.add(BALL, XM.snow, x, 0.05, z, 0, w, 0.18, w * 0.6);
      // 옥상 난간을 따라 전구
      for (let i = 0, x = -9.8; x <= 9.8; x += 0.5, i++) { k.add(ICO, xmasBulb(i), x, 1.08, -6.42, 0, 0.05, 0.05, 0.05); k.add(ICO, xmasBulb(i + 1), x, 1.08, 6.42, 0, 0.05, 0.05, 0.05); }
      for (let i = 0, z = -6.3; z <= 6.3; z += 0.5, i++) { k.add(ICO, xmasBulb(i + 2), 9.82, 1.08, z, 0, 0.05, 0.05, 0.05); k.add(ICO, xmasBulb(i + 3), -9.82, 1.08, z, 0, 0.05, 0.05, 0.05); }
    }
  }

  SEATS = null;
  if (XMAS) for (let i = 0; i < ROOF; i++) xmasGarland(floors[i].kit); // 🎄 층마다 창가 가랜드
  floors.forEach((F) => { F.kit.fitTops(F.colliders); F.kit.flush(F.group); delete F.kit; });

  // 샌드백 (위 봉에 매달려 흔들림)
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xb8332e, roughness: 0.55 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.6 });
  const bags = BOOTHS.map((b) => {
    const pivot = new THREE.Group();
    pivot.position.set(b.bagX, 2.3, b.zc);
    const bk = new Kit();
    bk.cyl(0.008, 1.25, 0, -1.25, 0, M.metal, 4);                                  // 줄
    bk.cyl(0.19, 0.8, 0, -2.05, 0, bagMat, 18);                                    // 샌드백 (바닥에서 0.25~1.05m)
    bk.cyl(0.195, 0.07, 0, -1.3, 0, capMat, 18); bk.cyl(0.195, 0.07, 0, -2.08, 0, capMat, 18);
    bk.cyl(0.196, 0.05, 0, -1.7, 0, capMat, 18);
    bk.flush(pivot);
    floors[3].group.add(pivot);
    return { pivot, ang: 0, vel: 0, wob: Math.random() * 6, squash: 0 };
  });

  // 불꽃 (옥상 불멍존) — 겹친 원뿔 몇 개가 일렁임 + 따뜻한 불빛
  const fire = new THREE.Group();
  fire.position.set(0, 0.4, 3.0);
  const flameMats = [new THREE.MeshBasicMaterial({ color: C(1.6, 0.5, 0.1), transparent: true, opacity: 0.9, depthWrite: false }), new THREE.MeshBasicMaterial({ color: C(1.9, 1.05, 0.28), transparent: true, opacity: 0.85, depthWrite: false })];
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.17 - (i % 3) * 0.035, 0.75 - (i % 3) * 0.15, 8, 1, true), flameMats[i % 2]);
    const a = (i / 6) * Math.PI * 2;
    f.userData = { bx: i < 2 ? 0 : Math.sin(a) * 0.1, bz: i < 2 ? 0 : Math.cos(a) * 0.1, ph: i * 1.7, h: 0.75 - (i % 3) * 0.15 };
    f.position.set(f.userData.bx, f.userData.h / 2, f.userData.bz);
    fire.add(f); flames.push(f);
  }
  const fireLight = new THREE.PointLight(0xff9a4a, 6, 7, 2);
  fireLight.position.set(0, 0.9, 0);
  fire.add(fireLight);
  floors[ROOF].group.add(fire);
  let fireT = 0, xT = 0;

  const group = new THREE.Group();
  group.add(shell, ...floors.map((f) => f.group));

  // 층마다 옮겨 다니는 조명 3개 (조명 개수가 바뀌지 않아 셰이더를 다시 만들지 않음)
  const hemi = new THREE.HemisphereLight(0x9aa6d0, 0x3a2c20, 1.1);
  const amb = new THREE.AmbientLight(0xffffff, 0.08);
  const rig = [new THREE.PointLight(0xffd8b0, 10, 16, 2), new THREE.PointLight(0xe8eeff, 10, 16, 2), new THREE.PointLight(0xffc890, 10, 16, 2)];
  group.add(hemi, amb, ...rig);
  const LED = M.led.color.clone(), BULB = M.bulb.color.clone();
  const LIGHT_N = M.light.color.clone(), LIGHT_D = new THREE.Color(0.62, 0.64, 0.66);
  const WARM_N = M.lightWarm.color.clone(), WARM_D = new THREE.Color(0.75, 0.6, 0.45);
  const LAMP_N = M.lamp.color.clone(), LAMP_D = new THREE.Color(0.55, 0.52, 0.48);
  const RIG_N = new THREE.Color(0xffe2c2), RIG_D = new THREE.Color(0xf2f5ff);
  let dayK = 0, curFloor = 0;
  // 낮: 햇빛이 들어오니 실내등은 약하고 하얀빛 / 밤: 실내등이 밝고 따뜻한 빛
  const applyRig = () => {
    const f = curFloor, roof = f === ROOF;
    (LIGHTS[f] || [[-2.5, -1.5], [2.5, -1.5], [0, 2]]).forEach(([x, z], i) => { /* 🏠 집 안(5번부터)은 가운데 기본 조명 */
      rig[i].position.set(x, FLOORS[f].y + (roof ? 3.2 : f >= 5 ? 2.6 : 3.3), z);
      rig[i].intensity = roof ? 7 * (1 - dayK) : 8; // 밤에도 너무 환하지 않게
      rig[i].color.copy(RIG_N).lerp(RIG_D, dayK);
    });
  };
  const LIGHTS = [
    [[-4.5, -2], [5, -1], [3, 4]],
    [[-2.5, -1.3], [3.5, -1.3], [4, 4]],
    [[-2.9, -4.3], [5.9, -4.3], [1, 3.5]],
    [[-3.5, -3.5], [1, 3], [5.3, -4.0]],
    [[0, 3], [6, -2], [-5, 2]],
  ];

  return {
    group,
    floors,
    notice: { canvas: noticeCanvas, texture: noticeTex },
    investBoard: { canvas: investCanvas, texture: investTex },
    punchBoard: { canvas: punchCanvas, texture: punchTex },
    bags,
    // 무거운 샌드백: 조금만 밀리고 맞은 자리가 움푹 들어갔다 돌아옴 (멀리 날아가지 않게)
    hitBag(i, power) { const b = bags[i]; if (b) { b.vel += power * 0.22; b.squash = Math.min(1, b.squash + 0.55 + power * 0.1); } },
    // 걷는 층만 보이기 (all=true면 모든 층)
    setFloor(f, all = false) {
      floors.forEach((F) => { F.group.visible = all || F.index === f; });
      curFloor = f;
      applyRig();
    },
    setDay(d) {
      if (XMAS) xmasTwinkle(xT, d);
      hemi.intensity = 0.9 + 1.1 * d;
      M.ceiling.emissive.setRGB(0.2 + 0.28 * d, 0.19 + 0.27 * d, 0.17 + 0.25 * d); // 밤에는 천장도 어둡게
      hemi.color.setRGB(0.6 + 0.3 * d, 0.65 + 0.3 * d, 0.82 + 0.15 * d);
      M.led.color.copy(LED).multiplyScalar(1 - 0.85 * d);
      M.bulb.color.copy(BULB).multiplyScalar(1 - 0.75 * d);
      M.light.color.copy(LIGHT_N).lerp(LIGHT_D, d);
      M.lightWarm.color.copy(WARM_N).lerp(WARM_D, d);
      M.lamp.color.copy(LAMP_N).lerp(LAMP_D, d);
      dayK = d;
      applyRig();
    },
    update(dt, player) {
      if (XMAS) { xT += dt; xmasTwinkle(xT); }
      // 불꽃 일렁임 (옥상이 보일 때만)
      if (floors[ROOF].group.visible) {
        fireT += dt;
        for (const f of flames) {
          const u = f.userData, k = 0.8 + 0.25 * Math.sin(fireT * 9 + u.ph) + 0.12 * Math.sin(fireT * 23 + u.ph * 2);
          f.scale.set(1 + 0.1 * Math.sin(fireT * 13 + u.ph), k, 1 + 0.1 * Math.cos(fireT * 11 + u.ph));
          f.position.set(u.bx + 0.02 * Math.sin(fireT * 7 + u.ph), (u.h * k) / 2, u.bz + 0.02 * Math.cos(fireT * 6 + u.ph));
          f.rotation.y = fireT * (0.5 + (u.ph % 1));
        }
        fireLight.intensity = 5 + 1.5 * Math.sin(fireT * 17) + Math.sin(fireT * 7.3);
      }
      // 샌드백 흔들림 (스프링처럼 돌아옴)
      for (const b of bags) {
        b.vel += (-40 * b.ang - 7 * b.vel) * dt;
        b.ang += b.vel * dt;
        b.ang = Math.max(-0.22, Math.min(0.22, b.ang));
        b.wob += dt * 3;
        b.pivot.rotation.z = b.ang;
        b.pivot.rotation.x = Math.sin(b.wob) * Math.min(Math.abs(b.ang), 0.08) * 0.4;
        // 맞으면 순간 찌그러졌다가 출렁이며 돌아옴
        b.squash = Math.max(0, b.squash - dt * 6);
        const q = b.squash * b.squash * (1 + 0.3 * Math.sin(b.squash * 18));
        b.pivot.scale.set(1 - 0.12 * q, 1, 1 + 0.07 * q);
      }
      for (const d of doors) {
        const near = player && player.floor === d.floor && Math.hypot(player.x - ELEV.x, player.z - ELEV.z) < 2.2;
        d.open += ((near ? 1 : 0) - d.open) * Math.min(1, dt * 5);
        d.L.position.x = CX - 0.36 - d.open * 0.62;
        d.R.position.x = CX + 0.36 + d.open * 0.62;
      }
    },
  };
}

// 🎮 정문 앞 광장 게임 자리 (12-14 사용자: '각 게임들의 크기와 간격을 균일하게 · 폰트 크기 고려')
// 서→동: 🎱 미로 · 🏁 레이스 · ☁️ 하늘 코스 · 🗺️ 땅따먹기. 모두 5×5m 칸, 1.5m 간격, 안내판은 칸 바로 남쪽(같은 크기 · 같은 글씨).
export const GAME_SLOT = { w: 5, z0: 35, z1: 40, z: 37.5, xs: [-9.75, -3.25, 3.25, 9.75], kz: 40.9 };
export function gameSign(x, title, lines, bg, colliders, postColor = 0x2a2d34, y = 0) {
  const g = new THREE.Group(), kz = GAME_SLOT.kz, wood = new THREE.MeshStandardMaterial({ color: postColor, roughness: 0.5, metalness: 0.4 });
  for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), wood); p.position.set(x + e * 0.75, y + 1.0, kz); g.add(p); }
  const tex = canvasTex(640, 360, (ctx, w, h) => {
    bg(ctx, w, h);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6;
    ctx.font = `900 68px ${FONT}`; ctx.fillText(title, w / 2, 120);
    ctx.font = `800 40px ${FONT}`; lines.slice(0, 2).forEach((t, i) => ctx.fillText(t, w / 2, 214 + i * 62));
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.96), new THREE.MeshBasicMaterial({ map: tex }));
  board.position.set(x, y + 1.75, kz - 0.06); board.rotation.y = Math.PI; g.add(board); // 앞(부지 쪽) · 뒤 두 장, 기둥 바깥에
  const back = board.clone(); back.rotation.y = 0; back.position.z = kz + 0.06; g.add(back);
  colliders?.push({ x1: x - 0.85, z1: kz - 0.1, x2: x + 0.85, z2: kz + 0.1, tall: true });
  return g;
}
export { Kit, M as MATERIALS, chair, plant, canvasTex, signTex, panel, ICO, BALL, BOX };
