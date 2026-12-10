// ☁️ 하늘 코스 (12-10, 사용자: '점프도 뛰고 높이 올라가기도 하는 복잡한 맵' → 미리보기 보고 '만들어봐')
// 정문 앞 광장 오른쪽 '☁️ 하늘 코스' 칸에서 참가 → 회사 하늘 높이(SKY.y) 떠 있는 코스를 한 번 쭉 달림. 레이스 진행은 race.js(course 'sky')
// 하늘에 떠 있는 출발섬 → 점프 → 나선 탑(두 바퀴 올라감) → 난간 없는 하늘 다리(출렁) → 급강하 → 큰 점프(구름 구멍) → 기울어진 커브(안쪽은 발판 지름길) → 결승섬
// 코스는 '거북이'처럼 길이 · 회전 · 높이 변화를 이어 붙여 0.5m 간격 점(x, y, z, 방향, 폭, 기울기, 종류)으로 만든다.
import * as THREE from 'three';

const STEP = 0.5;
export const SKY = { x: 80, y: 160, z: -60 }; /* 코스 출발점 (회사 북쪽 하늘 높이) */
// 구간: len(m) · turn(왼쪽 +, 라디안) · dy(높이 변화) · y(u)→ 높이 모양 · w(폭) · bank(기울기) · kind
const SEGS = [
  { kind: 'start', len: 24, w: 10, rail: 1, island: 1 },
  { len: 26, w: 9, rail: 1, pads: [0.45], items: [0.85] },
  { kind: 'ramp', len: 7, w: 6, dy: 2.2, y: (u) => u * u },
  { kind: 'gap', len: 13, dy: -1.6, hoop: 1 },
  { len: 18, w: 9, rail: 1, island: 1 },
  { len: 40.8, turn: -Math.PI, w: 8, rail: 1, bank: -0.12 },
  { len: 12, w: 8, rail: 1, pads: [0.5] },
  { kind: 'spiral', len: 188.5, turn: 4 * Math.PI, dy: 24, w: 7, rail: 1, bank: 0.1, items: [0.5] },
  { len: 14, w: 8, rail: 1 },
  { kind: 'bridge', len: 64, w: 3.2, y: (u) => u * 0 + Math.sin(u * Math.PI * 3) * 1.6 / 1, dy: 0, wave: 1 },
  { len: 18.8, turn: Math.PI / 2, w: 6, rail: 1 },
  { kind: 'drop', len: 46, dy: -22, y: (u) => u * u * (3 - 2 * u), w: 8, rail: 1, pads: [0.55] },
  { kind: 'ramp', len: 8, w: 6, dy: 2.8, y: (u) => u * u },
  { kind: 'gap', len: 24, dy: -5, hoop: 1, big: 1 },
  { len: 20, w: 10, rail: 1, island: 1, items: [0.6] },
  { kind: 'bank', len: 69.1, turn: Math.PI, w: 8, bank: 0.32, rail: 'out' }, /* 안쪽은 난간 없음 → 발판 지름길 */
  { len: 30, w: 9, rail: 1, pads: [0.4] },
  { kind: 'finish', len: 14, w: 10, rail: 1, island: 1 },
];

export function skyLine() {
  const P = []; let x = SKY.x, y = SKY.y, z = SKY.z, h = 0, s = 0;
  const marks = { pads: [], items: [], hoops: [], islands: [], steps: [], spiral: null, bankTurn: null };
  for (const g of SEGS) {
    const n = Math.max(1, Math.round(g.len / STEP)), y0 = y, i0 = P.length, x0 = x, z0 = z, h0 = h;
    if (g.kind === 'spiral') { const r = g.len / Math.abs(g.turn), sg = Math.sign(g.turn); marks.spiral = { x: x + sg * Math.cos(h) * r, z: z + sg * Math.sin(h) * r, y0: y, y1: y + g.dy, r }; }
    if (g.kind === 'bank') marks.bankTurn = { i0, x0, z0, h0 };
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const hh = h + (g.turn || 0) * (1 / n) * 0.5;
      const yy = y0 + (g.y ? (g.wave ? g.y(u) : g.y(u) * (g.dy || 0)) : (g.dy || 0) * u);
      const gy = g.kind === 'gap' ? y0 + (g.dy || 0) * u + Math.sin(u * Math.PI) * (g.big ? 6 : 3) : yy; /* 날아가는 길(보이지 않음) */
      P.push({ x, y: gy, z, h: hh, w: g.w || 8, bank: g.bank || 0, kind: g.kind || 'road', rail: g.rail === 'out' ? 'out' : !!g.rail, s });
      h += (g.turn || 0) / n;
      x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP; s += STEP;
    }
    y = y0 + (g.dy || 0);
    const at = (u) => P[i0 + Math.min(n - 1, Math.floor(u * n))];
    for (const u of g.pads || []) marks.pads.push(at(u));
    for (const u of g.items || []) marks.items.push(at(u));
    if (g.hoop) marks.hoops.push({ p: at(0.5), big: !!g.big });
    if (g.island) marks.islands.push({ a: P[i0], b: P[P.length - 1], w: g.w });
    if (g.kind === 'bank') { marks.bankTurn.x1 = x; marks.bankTurn.z1 = z; marks.bankTurn.y = y; }
  }
  P.forEach((p, i) => { const q = P[Math.min(i + 1, P.length - 1)], r = P[Math.max(i - 1, 0)]; const dx = q.x - r.x, dz = q.z - r.z, d = Math.hypot(dx, dz) || 1; p.tx = dx / d; p.tz = dz / d; });
  return { P, L: s, marks };
}

// ---- 그림 재료 ----
function tex(w, h, draw, rep = [1, 1]) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const roadTex = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = '#3a3f5e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.fillStyle = '#ff5fa8'; g.fillRect(0, 0, 14, h); g.fillStyle = '#4fe3ff'; g.fillRect(w - 14, 0, 14, h);
  g.fillStyle = '#fff'; g.fillRect(14, 0, 5, h); g.fillRect(w - 19, 0, 5, h);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(w / 2 - 4, 0, 8, h * 0.5);
});
const bridgeTex = () => tex(128, 128, (g, w, h) => {
  g.fillStyle = '#c98a4b'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = y % 32 ? '#b67638' : '#d59a5a'; g.fillRect(0, y, w, 14); g.fillStyle = '#6b3f1b'; g.fillRect(0, y + 14, w, 2); }
  g.fillStyle = '#ffe28a'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
});
const rampTex = () => tex(128, 128, (g, w, h) => {
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1f2b';
  for (let y = -h; y < h * 2; y += 48) { g.beginPath(); g.moveTo(0, y + 40); g.lineTo(w / 2, y); g.lineTo(w, y + 40); g.lineTo(w, y + 64); g.lineTo(w / 2, y + 24); g.lineTo(0, y + 64); g.fill(); }
});
const labelTex = (text, bg, fg = '#fff') => tex(1024, 256, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = (i % 2) ? '#111' : '#fff'; g.fillRect(i * 64, 0, 64, 28); g.fillStyle = (i % 2) ? '#fff' : '#111'; g.fillRect(i * 64, h - 28, 64, 28); }
  g.fillStyle = fg; g.font = '900 130px system-ui, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 6);
});

export function buildSkyCourse() {
  const { P, L, marks } = skyLine();
  const group = new THREE.Group();
  const mats = {
    road: new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.6, metalness: 0.1 }),
    bridge: new THREE.MeshStandardMaterial({ map: bridgeTex(), roughness: 0.8 }),
    ramp: new THREE.MeshStandardMaterial({ map: rampTex(), roughness: 0.5 }),
    under: new THREE.MeshStandardMaterial({ color: 0x5b4b9a, roughness: 0.7, emissive: 0x2a1c66, emissiveIntensity: 0.35 }),
  };
  mats.bridge.map.repeat.set(1, 1);
  // 길 판: 같은 재료가 이어지는 구간마다 한 덩어리
  const matOf = (p) => (p.kind === 'gap' ? null : p.kind === 'bridge' ? 'bridge' : p.kind === 'ramp' ? 'ramp' : 'road');
  let run = [];
  const flush = () => {
    if (run.length < 2) { run = []; return; }
    const key = matOf(run[0]), pos = [], uv = [], idx = [], T = 0.45;
    const side = [], sUv = [], sIdx = [];
    run.forEach((p, i) => {
      const nx = p.tz, nz = -p.tx, hw = p.w / 2, by = Math.sin(p.bank) * hw;
      const L0 = [p.x - nx * hw, p.y - by, p.z - nz * hw], R0 = [p.x + nx * hw, p.y + by, p.z + nz * hw];
      pos.push(...L0, ...R0); const v = (p.s / (key === 'bridge' ? 2 : 6)); uv.push(0, v, 1, v);
      side.push(...L0, L0[0], L0[1] - T, L0[2], ...R0, R0[0], R0[1] - T, R0[2]); sUv.push(0, 0, 0, 1, 1, 0, 1, 1);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); const b = (i - 1) * 4; sIdx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4, b + 2, b + 6, b + 3, b + 3, b + 6, b + 7, b + 1, b + 3, b + 5, b + 3, b + 7, b + 5); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mats[key]); m.receiveShadow = true; m.castShadow = true; group.add(m);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(side, 3)); g2.setIndex(sIdx); g2.computeVertexNormals();
    const m2 = new THREE.Mesh(g2, mats.under); m2.material.side = THREE.DoubleSide; m2.castShadow = true; group.add(m2);
    run = [];
  };
  let last = null;
  for (const p of P) { const k = matOf(p); if (k !== last) { if (run.length && k) run.push(p); flush(); } if (k) run.push(p); last = k; }
  flush();

  // 난간: 빛나는 관 (왼쪽 분홍 · 오른쪽 하늘색) + 기둥
  const railMat = [new THREE.MeshStandardMaterial({ color: 0xff7ab8, emissive: 0xff3d94, emissiveIntensity: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x8af0ff, emissive: 0x2fd4ff, emissiveIntensity: 0.9 })];
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ff, roughness: 0.4, metalness: 0.4 });
  let rr = [];
  const flushRail = () => {
    if (rr.length > 3) for (const sd of rr[0].rail === 'out' ? [1] : [-1, 1]) {
      const pts = rr.filter((_, i) => i % 2 === 0 || i === rr.length - 1).map((p) => { const nx = p.tz, nz = -p.tx, hw = p.w / 2 - 0.15, by = Math.sin(p.bank) * hw * sd; return new THREE.Vector3(p.x + nx * hw * sd, p.y + by + 0.75, p.z + nz * hw * sd); });
      const curve = new THREE.CatmullRomCurve3(pts);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, pts.length), 0.09, 6), railMat[sd > 0 ? 1 : 0]));
      for (let i = 0; i < pts.length; i += 8) { const pp = pts[i], post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), postMat); post.position.set(pp.x, pp.y - 0.37, pp.z); group.add(post); }
    }
    rr = [];
  };
  for (const p of P) { if (rr.length && rr[0].rail !== p.rail) flushRail(); if (p.rail && p.kind !== 'gap') rr.push(p); else flushRail(); }
  flushRail();

  // 떠 있는 섬: 풀 덮인 윗면 + 거꾸로 선 바위
  const rock = new THREE.MeshStandardMaterial({ color: 0x8a6a52, roughness: 0.95, flatShading: true }), grass = new THREE.MeshStandardMaterial({ color: 0x7fd36b, roughness: 0.9, flatShading: true });
  for (const is of marks.islands) {
    const cx = (is.a.x + is.b.x) / 2, cz = (is.a.z + is.b.z) / 2, cy = Math.min(is.a.y, is.b.y), len = Math.hypot(is.b.x - is.a.x, is.b.z - is.a.z), r = Math.max(len / 2, is.w * 0.6) + 3;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 1.2, 9), grass); top.position.set(cx, cy - 1.05, cz); top.rotation.y = Math.random(); group.add(top);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, r * 1.5, 9, 3), rock); cone.rotation.x = Math.PI; cone.position.set(cx, cy - 1.6 - r * 0.75, cz); group.add(cone);
    for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, d = r * (0.5 + Math.random() * 0.4), t = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x3fae6a, flatShading: true })); t.position.set(cx + Math.cos(a) * d, cy - 0.3 + 1.1, cz + Math.sin(a) * d); if (Math.hypot(t.position.x - cx, t.position.z - cz) > is.w * 0.7) group.add(t); }
  }
  // 나선 탑 가운데 수정 기둥
  if (marks.spiral) {
    const sp = marks.spiral, H = sp.y1 - sp.y0 + 34;
    const crystal = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, H, 6), new THREE.MeshStandardMaterial({ color: 0xb9a6ff, emissive: 0x6b4bff, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.3, flatShading: true }));
    crystal.position.set(sp.x, sp.y0 - 20 + H / 2, sp.z); group.add(crystal);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 6), crystal.material); tip.position.set(sp.x, sp.y0 - 20 + H + 3, sp.z); group.add(tip);
    const base = new THREE.Mesh(new THREE.ConeGeometry(9, 16, 8), rock); base.rotation.x = Math.PI; base.position.set(sp.x, sp.y0 - 26, sp.z); group.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(9, 8.4, 1.2, 8), grass); top.position.set(sp.x, sp.y0 - 18, sp.z); group.add(top);
    // 길을 받치는 빛 다리(가운데 기둥 → 길 바깥)
    for (const p of P) if (p.kind === 'spiral' && Math.round(p.s * 2) % 24 === 0) { const dx = p.x - sp.x, dz = p.z - sp.z, d = Math.hypot(dx, dz); const arm = new THREE.Mesh(new THREE.BoxGeometry(d - 3, 0.25, 0.4), mats.under); arm.position.set(sp.x + dx / 2, p.y - 0.5, sp.z + dz / 2); arm.rotation.y = -Math.atan2(dz, dx); group.add(arm); }
  }
  // 하늘 다리 밧줄 기둥 (출렁다리 느낌)
  for (const p of P) if (p.kind === 'bridge' && Math.round(p.s * 2) % 16 === 0) for (const sd of [-1, 1]) { const nx = p.tz, nz = -p.tx; const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), new THREE.MeshStandardMaterial({ color: 0x6b3f1b })); pole.position.set(p.x + nx * 1.6 * sd, p.y + 0.5, p.z + nz * 1.6 * sd); group.add(pole); }

  // ⚡ 부스터 발판 · 🎁 아이템 상자 · 🟡 점프 링
  const padMat = new THREE.MeshBasicMaterial({ map: tex(128, 128, (g, w, h) => { g.fillStyle = '#0bd3ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const y of [10, 60]) { g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w - 14, y + 40); g.lineTo(w - 34, y + 40); g.lineTo(w / 2, y + 18); g.lineTo(34, y + 40); g.lineTo(14, y + 40); g.fill(); } }), transparent: true, opacity: 0.95 });
  for (const p of marks.pads) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), padMat); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(p.tx, -p.tz)); m.position.set(p.x, p.y + 0.03, p.z); group.add(m); }
  const boxMat = new THREE.MeshStandardMaterial({ map: tex(128, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff6ad5'); gr.addColorStop(0.5, '#ffd36a'); gr.addColorStop(1, '#6ae6ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 96px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 4); }), emissive: 0x332244, transparent: true, opacity: 0.92 });
  const boxes = [];
  for (const p of marks.items) for (const lat of [-2.6, 0, 2.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), boxMat); b.position.set(p.x + p.tz * lat, p.y + 0.9, p.z - p.tx * lat); b.rotation.set(0.5, 0.6, 0.3); group.add(b); boxes.push({ x: b.position.x, y: p.y, z: b.position.z, by: b.position.y, mesh: b, back: 0 }); }
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 });
  for (const { p: hp, big } of marks.hoops) { const r = big ? 4.2 : 3; const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28, 10, 40), hoopMat); t.position.set(hp.x, hp.y + 1.2, hp.z); t.rotation.y = Math.atan2(hp.tx, hp.tz); group.add(t); }

  // 🏁 출발 · 결승 문
  const gate = (p, text, bg) => {
    const g = new THREE.Group(), pil = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
    for (const sd of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 6, 10), pil); c.position.set(sd * (p.w / 2 + 0.4), 3, 0); g.add(c); }
    const b = new THREE.Mesh(new THREE.BoxGeometry(p.w + 1.4, 1.6, 0.3), [pil, pil, pil, pil, new THREE.MeshBasicMaterial({ map: labelTex(text, bg) }), new THREE.MeshBasicMaterial({ map: labelTex(text, bg) })]);
    b.position.y = 6; g.add(b);
    g.position.set(p.x, p.y, p.z); g.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI; group.add(g);
  };
  gate(P[24], 'START', '#ff4f8b'); gate(P[P.length - 10], 'FINISH 🏁', '#2b2f4a');

  // ⤴ 지름길: 기울어진 커브 안쪽을 가로지르는 떠 있는 발판 3개 (점프로 건너야 함)
  const bt = marks.bankTurn;
  if (bt) {
    const sx = bt.x0, sz = bt.z0, ex = bt.x1, ez = bt.z1, y0 = P[bt.i0].y;
    const pm = new THREE.MeshStandardMaterial({ color: 0xffe36a, emissive: 0xffb300, emissiveIntensity: 0.35, roughness: 0.4 });
    for (const u of [0.2, 0.5, 0.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 5), pm); m.position.set(sx + (ex - sx) * u, y0 - 1.3 + Math.sin(u * Math.PI) * 0.4, sz + (ez - sz) * u); /* 기울어진 길 안쪽 끝(약 1.3m 낮음)에서 ⤒ 점프로 닿는 높이 */ m.rotation.y = Math.atan2(ex - sx, ez - sz); group.add(m); marks.steps.push({ x: m.position.x, y: m.position.y + 0.3, z: m.position.z, r: 2.9 }); }
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('지름길 ⤴', '#ffb300', '#1d1f2b') })); sign.scale.set(8, 2, 1); sign.position.set(sx + (ex - sx) * 0.05, y0 + 4, sz + (ez - sz) * 0.05); group.add(sign);
  }

  // ☁️ 구름
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
  const box = new THREE.Box3(); for (const p of P) box.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)); const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const cl = new THREE.Group(), n = 4 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(2 + rnd() * 3, 10, 8), cloudMat); s.position.set((k - n / 2) * 2.6, rnd() * 1.5, rnd() * 3); cl.add(s); }
    const under = rnd() < 0.85, far = under ? 1.8 : 3.2; let cx, cz; do { cx = (rnd() - 0.5) * sz.x * far; cz = (rnd() - 0.5) * sz.z * far; } while (!under && Math.abs(cx) < sz.x * 0.7 && Math.abs(cz) < sz.z * 0.7); /* 위 구름은 코스를 가리지 않게 멀리 */
    cl.position.set(c.x + cx, under ? box.min.y - 14 - rnd() * 22 : box.max.y + 4 + rnd() * 14, c.z + cz);
    cl.scale.setScalar(1 + rnd() * 1.6); group.add(cl);
  }
  return { group, P, L, marks, boxes };
}

// ---- 레이스에서 쓰는 길 계산 ----
// 가장 가까운 가운데 선 점(3D, 바로 전 자리 근처만 찾음 → 나선 탑 위아래 층이 섞이지 않음)
export function skyProject(P, x, y, z, hint = -1) {
  const n = P.length; let best = 1e18, bi = 0;
  const i0 = hint >= 0 ? Math.max(0, hint - 80) : 0, i1 = hint >= 0 ? Math.min(n - 1, hint + 80) : n - 1;
  for (let i = i0; i <= i1; i++) { const p = P[i], d = (x - p.x) ** 2 + (z - p.z) ** 2 + ((y - p.y) * 1.5) ** 2; if (d < best) { best = d; bi = i; } }
  const p = P[bi], lat = (x - p.x) * p.tz - (z - p.z) * p.tx; /* + = 오른쪽(바깥) */
  return { i: bi, s: p.s, lat, p, P };
}
export const skyAt = (P, s) => P[Math.max(0, Math.min(P.length - 1, Math.round(s / STEP)))];
// 발밑 높이: 길 위면 길(기울기 포함), 지름길 발판 위면 발판, 아니면 허공(null)
export function skyGround(pr, x, z, steps) {
  const p = pr.p;
  if (p.kind !== 'gap' && Math.abs(pr.lat) <= p.w / 2 + 0.1) {
    /* 점 사이(0.5m)를 이어서 높이를 매끄럽게 (계단처럼 두두둑 하지 않게) */
    const P = pr.P, i = pr.i, a = (x - p.x) * p.tx + (z - p.z) * p.tz, q = P && P[a >= 0 ? i + 1 : i - 1];
    let y = p.y, bank = p.bank;
    if (q && q.kind !== 'gap') { const u = Math.min(1, Math.abs(a) / STEP); y += (q.y - p.y) * u; bank += (q.bank - p.bank) * u; }
    return y + Math.sin(bank) * pr.lat;
  }
  for (const st of steps) if (Math.abs(x - st.x) < st.r && Math.abs(z - st.z) < st.r) return st.y;
  return null;
}
