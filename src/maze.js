// 🎱 다 같이 미로 (12-11 사용자: '4명이 꼭 같이 해야 효율이 오르는 협동 게임 · 한 명은 위 화살표만 …')
// 정문 앞 광장 서쪽 테이블. 2~4명이 테이블 옆에 모여 E(누르기)로 시작 → 각자 맡은 방향(⬆⬇⬅➡)으로만 판을 기울여 공을 굴려 탈출.
// 💀 빨간 구멍에 빠지면 출발점으로 · ⭐ 별 3개 다 모으면 보너스. 탈출하면 팀 모두 상금(서버 maze_reward, 하루 한도).
// 공 움직임은 '방장'(참가자 중 id가 가장 작은 사람) 화면이 계산해서 0.1초마다 알림({t:'maze',k:'st'}), 나머지는 이어서 그림.
// 각자 누르는 방향은 바뀔 때 + 누르는 동안 0.7초마다 알림({k:'in'}) → 방장이 합쳐서 기울임.
import * as THREE from 'three';

export const MAZE = { x: -11.5, z: 38.2, N: 9, CELL: 0.3, H: 0.5, ring: 2.3, limit: 240 };
const { N, CELL } = MAZE, B = N * CELL, BR = 0.08, WH = 0.1, T = 0.04;
const U = 1, D = 2, L = 4, R = 8, ORDER = [U, D, L, R];
const ARW = { [U]: '⬆️', [D]: '⬇️', [L]: '⬅️', [R]: '➡️' }, DNAME = { [U]: '위', [D]: '아래', [L]: '왼쪽', [R]: '오른쪽' };
const TMAX = 0.11, TRATE = 0.9, GACC = 6.5, DAMP = 0.8, VMAX = 1.4;
const PAY = 20000, PAY_STARS = 10000;
export const inMazeRing = (f, x, z) => f === 0 && Math.hypot(x - MAZE.x, z - MAZE.z) < MAZE.ring;

// ---- 미로 (늘 같은 모양) ----
const LAYOUT = (() => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const V = [...Array(N)].map(() => Array(N + 1).fill(true)), Hh = [...Array(N + 1)].map(() => Array(N).fill(true));
  const seen = [...Array(N)].map(() => Array(N).fill(false)), stk = [[0, 0]]; seen[0][0] = true;
  while (stk.length) {
    const [x, y] = stk[stk.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen[b][a]);
    if (!nb.length) { stk.pop(); continue; }
    const [a, b, dx] = nb[Math.floor(rnd() * nb.length)];
    if (dx) V[y][Math.max(x, a)] = false; else Hh[Math.max(y, b)][x] = false;
    seen[b][a] = true; stk.push([a, b]);
  }
  const open = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= N || b >= N) return false; return dx ? !V[y][Math.max(x, a)] : !Hh[Math.max(y, b)][x]; }).map(([dx, dy]) => [x + dx, y + dy]);
  // 정답 길 (출발 → 도착)
  const prev = new Map(), q = [[0, 0]], key = (x, y) => y * N + x; prev.set(0, -1);
  while (q.length) { const [x, y] = q.shift(); for (const [a, b] of open(x, y)) if (!prev.has(key(a, b))) { prev.set(key(a, b), key(x, y)); q.push([a, b]); } }
  const path = new Set(); for (let k = key(N - 1, N - 1); k !== -1; k = prev.get(k)) path.add(k);
  // 구멍: 정답 길 바로 옆의 막다른 칸(지나가다 빠지기 쉬운 곳) · 별: 길에서 먼 막다른 칸
  const dead = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!path.has(key(x, y)) && open(x, y).length === 1) dead.push([x, y]);
  const nextToPath = ([x, y]) => open(x, y).some(([a, b]) => path.has(key(a, b)));
  const pick = (l, n) => l.length <= n ? l : [...Array(n)].map((_, i) => l[Math.floor((i + 0.5) * l.length / n)]);
  const holes = pick(dead.filter(nextToPath), 6), hk = new Set(holes.map(([x, y]) => key(x, y)));
  const stars = pick(dead.filter((c) => !hk.has(key(...c)) && !nextToPath(c)), 3);
  return { V, H: Hh, holes, stars };
})();
const cc = (i) => -B / 2 + i * CELL + CELL / 2; // 칸 가운데 (판 기준)
const WALLS = []; // 판 기준 네모 [x1, z1, x2, z2]
for (let y = 0; y < N; y++) for (let x = 0; x <= N; x++) if (LAYOUT.V[y][x]) { const wx = -B / 2 + x * CELL, z0 = -B / 2 + y * CELL; WALLS.push([wx - T / 2, z0 - T / 2, wx + T / 2, z0 + CELL + T / 2]); }
for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) if (LAYOUT.H[y][x]) { const wz = -B / 2 + y * CELL, x0 = -B / 2 + x * CELL; WALLS.push([x0 - T / 2, wz - T / 2, x0 + CELL + T / 2, wz + T / 2]); }
const HOLES = LAYOUT.holes.map(([i, j]) => ({ x: cc(i), z: cc(j) })), STARS = LAYOUT.stars.map(([i, j]) => ({ x: cc(i), z: cc(j) }));
const START = { x: cc(0), z: cc(0) }, GOAL = { x: cc(N - 1), z: cc(N - 1) };
// 사람 수에 따라 맡는 방향 (한 사람이 한 줄(위+아래 같은)을 다 갖지 않게)
export function rolesFor(ids) {
  const n = Math.min(4, ids.length), out = {};
  ids.slice(0, n).forEach((id) => (out[id] = 0));
  ORDER.forEach((bit, i) => { const id = ids[i % n]; out[id] |= bit; });
  return out;
}
const fmt = (ms) => { const s = Math.max(0, ms) / 1000; return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };

function buildTable(colliders) {
  const g = new THREE.Group(); g.position.set(MAZE.x, 0, MAZE.z);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  const ring = new THREE.Mesh(new THREE.RingGeometry(MAZE.ring - 0.12, MAZE.ring, 48), M(0xffcf3a, { emissive: 0x553300 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  const mat = new THREE.Mesh(new THREE.CircleGeometry(MAZE.ring - 0.12, 48), M(0x3b3f66)); mat.rotation.x = -Math.PI / 2; mat.position.y = 0.015; mat.receiveShadow = true; g.add(mat);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, MAZE.H - 0.1, 20), M(0x5b4a8a, { metalness: 0.3 })); leg.position.y = (MAZE.H - 0.1) / 2; leg.castShadow = true; g.add(leg);
  const board = new THREE.Group(); board.position.y = MAZE.H; g.add(board);
  const base = new THREE.Mesh(new THREE.BoxGeometry(B + 0.3, 0.12, B + 0.3), M(0xc98d4f, { roughness: 0.5 })); base.position.y = -0.06; base.castShadow = true; base.receiveShadow = true; board.add(base);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(B, B), M(0xf1e3c4, { roughness: 0.7 })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.002; fl.receiveShadow = true; board.add(fl);
  { const wm = M(0x8a4fd8, { roughness: 0.35, emissive: 0x24104a }), im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wm, WALLS.length), m4 = new THREE.Matrix4();
    WALLS.forEach(([x1, z1, x2, z2], i) => { m4.compose(new THREE.Vector3((x1 + x2) / 2, WH / 2, (z1 + z2) / 2), new THREE.Quaternion(), new THREE.Vector3(x2 - x1, WH, z2 - z1)); im.setMatrixAt(i, m4); });
    im.castShadow = true; board.add(im); }
  const flat = (geo, mat, x, z, y = 0.004) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); board.add(m); return m; };
  const hm = M(0x080808), hr = M(0xff3b4f, { emissive: 0x991122 });
  for (const h of HOLES) { flat(new THREE.CircleGeometry(0.1, 20), hm, h.x, h.z); flat(new THREE.RingGeometry(0.1, 0.125, 20), hr, h.x, h.z, 0.005); }
  flat(new THREE.CircleGeometry(0.12, 20), M(0x4fd27a, { emissive: 0x115522 }), START.x, START.z);
  flat(new THREE.CircleGeometry(0.12, 20), M(0xffffff, { emissive: 0x666666 }), GOAL.x, GOAL.z);
  { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28), M(0xdddddd)); pole.position.set(GOAL.x + 0.09, 0.14, GOAL.z + 0.09); board.add(pole);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.08), M(0xff3b4f, { side: THREE.DoubleSide })); f.position.set(GOAL.x + 0.155, 0.24, GOAL.z + 0.09); board.add(f); }
  const starM = M(0xffd23a, { emissive: 0xaa7a00, metalness: 0.4 });
  const stars = STARS.map((s) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), starM); m.position.set(s.x, 0.11, s.z); board.add(m); return m; });
  // 판 가장자리 방향 표시 (모두 같은 쪽에서 보므로 ⬆ = 화면 위)
  const label = (txt, x, z, ry) => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const k = c.getContext('2d'); k.font = '96px system-ui,"Noto Color Emoji",sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(txt, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, 0.002, z); board.add(m); };
  const e = B / 2 + 0.08; label('⬆️', 0, -e, 0); label('⬇️', 0, e, 0); label('⬅️', -e, 0, 0); label('➡️', e, 0, 0);
  // 공 (반사가 잘 보이게 간단한 하늘 그림)
  const env = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const k = c.getContext('2d'), gr = k.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#b9c6ff'); gr.addColorStop(0.55, '#5b4a8a'); gr.addColorStop(1, '#2a2f45'); k.fillStyle = gr; k.fillRect(0, 0, 128, 64); const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BR, 24, 16), new THREE.MeshStandardMaterial({ color: 0xf2f5fb, metalness: 0.9, roughness: 0.15, envMap: env, envMapIntensity: 1.6 })); ball.castShadow = true; ball.position.set(START.x, BR, START.z); board.add(ball);
  // 안내판
  { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const k = c.getContext('2d'); k.fillStyle = '#2b2350'; k.beginPath(); k.roundRect(0, 0, 512, 256, 36); k.fill(); k.fillStyle = '#ffd76a'; k.font = '800 64px system-ui,"Noto Sans KR",sans-serif'; k.textAlign = 'center'; k.fillText('🎱 다 같이 미로', 256, 92); k.fillStyle = '#fff'; k.font = '700 34px system-ui,"Noto Sans KR",sans-serif'; k.fillText('2~4명이 테이블 옆에 모여서', 256, 158); k.fillText('E(누르기)로 시작! 각자 한 방향씩', 256, 206);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 1.75, -MAZE.ring - 0.1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), M(0x666a80)); post.position.set(0, 0.7, -MAZE.ring - 0.14); g.add(post, s); }
  colliders.push({ x1: MAZE.x - B / 2 - 0.2, z1: MAZE.z - B / 2 - 0.2, x2: MAZE.x + B / 2 + 0.2, z2: MAZE.z + B / 2 + 0.2 });
  colliders.push({ x1: MAZE.x - 0.1, z1: MAZE.z - MAZE.ring - 0.2, x2: MAZE.x + 0.1, z2: MAZE.z - MAZE.ring - 0.05 });
  return { group: g, board, ball, stars };
}

export function createMaze(api) {
  const { $, me, peers } = api;
  const V = buildTable(api.colliders); api.scene.add(V.group);
  const now = () => Date.now();
  const st = { phase: 'idle', ids: [], roles: {}, host: null, at: 0, gid: '', quit: new Set(),
    b: { x: START.x, z: START.z, vx: 0, vz: 0 }, ta: 0, tb: 0, a: 0, bt: 0, stars: 0, holes: 0, e: 0, u: 0,
    masks: new Map(), myMask: 0, lastIn: 0, lastSt: 0, recv: 0, rx: null, endAt: 0, result: null, other: 0 };
  const mine = () => st.ids.includes(me.id) && !st.quit.has(me.id);
  const active = () => st.ids.filter((id) => !st.quit.has(id) && (id === me.id || peers.has(id)));
  const iAmHost = () => { const a = active(); return a.length && a.slice().sort()[0] === me.id; };
  const myRole = () => st.roles[me.id] || 0;
  const atTable = () => { const out = []; const p = api.player(); if (inMazeRing(p.floor, p.x, p.z)) out.push(me.id); for (const [id, q] of peers) if ((q.floor || 0) === 0 && isFinite(q.tx) && Math.hypot(q.tx - MAZE.x, q.tz - MAZE.z) < MAZE.ring + 0.3) out.push(id); return out; };
  const nameOf = (id) => (id === me.id ? me.name : peers.get(id)?.name || '누군가');
  const busyOther = () => st.other && now() - st.other < 5000;

  function tryStart() {
    if (st.phase !== 'idle' || busyOther()) { api.toast('🎱 지금 다른 팀이 하고 있어요. 끝나면 시작할 수 있어요'); return; }
    const ids = atTable();
    if (ids.length < 2) { api.toast('🎱 2명 이상 테이블 옆에 모여야 시작할 수 있어요! (지금 1명)'); return; }
    const p = api.player(); ids.sort((a, b) => dist(a, p) - dist(b, p)); // 가까운 4명
    const pick = ids.slice(0, 4).sort();
    const e = { t: 'maze', k: 'start', id: me.id, gid: `${me.id}:${now()}`, ids: pick, at: now() + 4000, names: pick.map(nameOf) };
    api.send(e); onEvent(e);
  }
  const dist = (id, p) => { if (id === me.id) return 0; const q = peers.get(id); return Math.hypot(q.tx - p.x, q.tz - p.z); };
  function quit() { if (!mine()) return; const e = { t: 'maze', k: 'quit', gid: st.gid, id: me.id }; api.send(e); onEvent(e); }
  function reset() { Object.assign(st, { phase: 'idle', ids: [], roles: {}, gid: '', b: { x: START.x, z: START.z, vx: 0, vz: 0 }, ta: 0, tb: 0, stars: 0, holes: 0, e: 0, u: 0, myMask: 0, rx: null }); st.quit.clear(); st.masks.clear(); V.stars.forEach((s) => (s.visible = true)); ui(); }

  function onEvent(e) {
    if (!e || e.t !== 'maze') return;
    if (e.k === 'start' && Array.isArray(e.ids)) {
      const ids = e.ids.filter((x) => typeof x === 'string').slice(0, 4);
      if (st.phase !== 'idle' && st.gid && st.gid < String(e.gid)) return; // 거의 동시에 두 번 시작하면 먼저 만든 쪽
      if (!ids.includes(me.id)) { st.other = now(); if (api.player().floor === 0 && !mine()) api.sys(`🎱 ${(e.names || []).slice(0, 4).join(' · ')} 팀이 다 같이 미로를 시작했어요!`); return; }
      reset(); Object.assign(st, { phase: 'count', ids, gid: String(e.gid), at: +e.at || now() + 4000, roles: rolesFor(ids) });
      st.b = { x: START.x, z: START.z, vx: 0, vz: 0 };
      api.sys(`🎱 다 같이 미로 시작! 내 역할: ${dirs(myRole())} — ${api.isTouch ? '아래 버튼' : '방향키(또는 스페이스)'}를 누르고 있는 동안만 판이 그쪽으로 기울어요`);
      api.changed(); ui();
    } else if (e.gid !== st.gid) {
      if (e.k === 'st' || e.k === 'end') st.other = e.k === 'st' ? now() : 0;
      if (e.k === 'end' && e.ok && Array.isArray(e.names)) api.sys(`🎱 ${e.names.slice(0, 4).map((x) => String(x).slice(0, 16)).join(' · ')} 팀이 다 같이 미로 탈출! ${fmt(+e.ms || 0)}${(+e.s || 0) === 7 ? ' ⭐3' : ''}`);
      if (e.k === 'st' && !mine()) showRemote(e);
    } else if (e.k === 'quit') {
      st.quit.add(e.id); if (e.id !== me.id) api.sys(`🎱 ${nameOf(e.id)}님이 미로에서 나갔어요`);
      if (e.id === me.id) { reset(); api.changed(); return; }
      if (iAmHost()) reassign();
    } else if (e.k === 'roles' && Array.isArray(e.ids)) {
      st.roles = rolesFor(e.ids.filter((x) => typeof x === 'string'));
      if (mine()) api.sys(`🎱 역할이 바뀌었어요 → 내 역할: ${dirs(myRole())}`);
      ui();
    } else if (e.k === 'in' && typeof e.id === 'string') {
      st.masks.set(e.id, { m: (+e.m || 0) & 15, t: now() });
    } else if (e.k === 'st') {
      st.recv = now(); st.lastHost = e.h;
      if (!iAmHost()) {
        st.rx = { x: +e.x, z: +e.z, vx: +e.vx, vz: +e.vz, t: now() };
        st.ta = +e.a || 0; st.tb = +e.b || 0; st.u = +e.u || 0; st.e = +e.e || 0;
        if (st.phase === 'count' && now() >= st.at - 300) st.phase = 'run';
        gotStars(+e.s || 0); gotHoles(+e.o || 0);
      }
    } else if (e.k === 'end') {
      finish(!!e.ok, +e.ms || 0, +e.s || 0, +e.o || 0, false);
    }
  }
  const dirs = (m) => ORDER.filter((b) => m & b).map((b) => `${ARW[b]} ${DNAME[b]}`).join(' + ') || '구경';
  function gotStars(s) { const nw = s & ~st.stars; st.stars |= s; V.stars.forEach((m, i) => (m.visible = !(st.stars & (1 << i)))); if (nw && st.phase === 'run') { api.ding(); pop(`⭐ 별 ${count(st.stars)}/3${count(st.stars) === 3 ? ' — 보너스 확정!' : ''}`); } }
  function gotHoles(o) { if (o > st.holes && st.phase === 'run') { api.beep(220, 0.35); pop('💀 구멍에 빠졌어요! 출발점으로~'); } st.holes = Math.max(st.holes, o); }
  const count = (s) => (s & 1) + ((s >> 1) & 1) + ((s >> 2) & 1);
  let popT = 0; function pop(t) { const el = $('mazePop'); if (!el) return; el.textContent = t; el.hidden = false; popT = now() + 1600; }
  function showRemote(e) { st.ta = +e.a || 0; st.tb = +e.b || 0; st.rx = { x: +e.x, z: +e.z, vx: +e.vx, vz: +e.vz, t: now() }; }
  function reassign() {
    const a = active().sort();
    if (st.phase !== 'done' && a.length < 2) { endGame(false, '사람이 모자라서'); return; }
    const e = { t: 'maze', k: 'roles', gid: st.gid, ids: a }; api.send(e); onEvent(e);
  }

  // ---- 방장: 공 굴리기 ----
  function simulate(dt) {
    const u = union(); st.u = u;
    st.ta = ((u & R ? 1 : 0) - (u & L ? 1 : 0)) * TMAX; st.tb = ((u & D ? 1 : 0) - (u & U ? 1 : 0)) * TMAX;
    const n = 4, h = dt / n, b = st.b;
    for (let k = 0; k < n; k++) {
      st.a += Math.max(-TRATE * h, Math.min(TRATE * h, st.ta - st.a)); st.bt += Math.max(-TRATE * h, Math.min(TRATE * h, st.tb - st.bt));
      b.vx += GACC * Math.sin(st.a) * h; b.vz += GACC * Math.sin(st.bt) * h;
      const d = Math.exp(-DAMP * h); b.vx *= d; b.vz *= d;
      const sp = Math.hypot(b.vx, b.vz); if (sp > VMAX) { b.vx *= VMAX / sp; b.vz *= VMAX / sp; }
      b.x += b.vx * h; b.z += b.vz * h;
      for (const [x1, z1, x2, z2] of WALLS) {
        const cx = Math.max(x1, Math.min(x2, b.x)), cz = Math.max(z1, Math.min(z2, b.z)), dx = b.x - cx, dz = b.z - cz, dd = dx * dx + dz * dz;
        if (dd >= BR * BR) continue;
        const dl = Math.sqrt(dd) || 1e-6, nx = dd ? dx / dl : 0, nz = dd ? dz / dl : 1;
        b.x += nx * (BR - dl); b.z += nz * (BR - dl);
        const vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vz -= 1.3 * vn * nz; if (vn < -0.35) api.knock?.(); }
      }
    }
    for (const q of HOLES) if (Math.hypot(b.x - q.x, b.z - q.z) < 0.075) { st.b = { x: START.x, z: START.z, vx: 0, vz: 0 }; gotHoles(st.holes + 1); break; }
    STARS.forEach((q, i) => { if (!(st.stars & (1 << i)) && Math.hypot(b.x - q.x, b.z - q.z) < 0.12) gotStars(st.stars | (1 << i)); });
    if (Math.hypot(st.b.x - GOAL.x, st.b.z - GOAL.z) < 0.1) endGame(true);
  }
  function union() {
    let u = 0; const t = now();
    for (const id of active()) { const r = st.roles[id] || 0; const m = id === me.id ? st.myMask : (st.masks.get(id)?.t > t - 1500 ? st.masks.get(id).m : 0); u |= m & r; }
    return u;
  }
  function endGame(ok, why = '') {
    if (st.phase !== 'run' && st.phase !== 'count') return;
    const e = { t: 'maze', k: 'end', gid: st.gid, ok: ok ? 1 : 0, ms: Math.round(st.e), s: st.stars, o: st.holes, why, names: active().sort().map(nameOf) };
    api.send(e); finish(ok, e.ms, e.s, e.o, true, why);
  }
  function finish(ok, ms, s, o, local, why = '') {
    if (st.phase === 'done' || !mine()) return;
    st.phase = 'done'; st.endAt = now(); gotStars(s);
    const all = count(st.stars) === 3, team = st.ids.filter((id) => !st.quit.has(id)).map(nameOf);
    let g = 0;
    if (ok) {
      g = PAY + (all ? PAY_STARS : 0);
      api.reward(g);
      api.ding();
      let best = 0; try { best = +localStorage.getItem('work-maze-best') || 0; } catch {}
      const pb = !best || ms < best; if (pb) try { localStorage.setItem('work-maze-best', String(ms)); } catch {}
      st.result = { ok, ms, all, o, g, pb, team };
    } else st.result = { ok, ms, all, o, g: 0, team, why: why || '시간 초과' };
    ui();
  }

  // ---- 내 입력 ----
  function setMask(m) {
    m &= myRole();
    const t = now();
    if (m !== st.myMask || (m && t - st.lastIn > 700)) { st.myMask = m; st.lastIn = t; const e = { t: 'maze', k: 'in', gid: st.gid, id: me.id, m }; api.send(e); }
  }
  let touchMask = 0;
  function readKeys(keys) {
    let m = touchMask;
    if (keys.has('ArrowUp') || keys.has('KeyW')) m |= U;
    if (keys.has('ArrowDown') || keys.has('KeyS')) m |= D;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) m |= L;
    if (keys.has('ArrowRight') || keys.has('KeyD')) m |= R;
    if (keys.has('Space')) m |= myRole() & -myRole(); // 스페이스 = 내 첫 번째 방향
    return m;
  }

  // ---- 매 프레임 ----
  let lastSend = 0, lastCheck = 0, prevT = performance.now();
  function tick(keys) {
    const pt = performance.now(), dt = Math.min(0.05, (pt - prevT) / 1000); prevT = pt;
    const t = now();
    if (popT && t > popT) { popT = 0; const el = $('mazePop'); if (el) el.hidden = true; }
    if (mine()) {
      if (st.phase === 'count' && t >= st.at) { st.phase = 'run'; api.beep(1200, 0.2); pop('출발! 🎱'); }
      if (st.phase === 'run' || st.phase === 'count') setMask(st.phase === 'run' ? readKeys(keys) : 0);
      if (st.phase === 'run' && iAmHost()) {
        st.e = t - st.at;
        simulate(dt);
        if (st.e > MAZE.limit * 1000) endGame(false, '시간 초과(4분)');
        if (t - lastSend > 100 && st.phase === 'run') { lastSend = t; const b = st.b; api.send({ t: 'maze', k: 'st', gid: st.gid, h: me.id, x: +b.x.toFixed(3), z: +b.z.toFixed(3), vx: +b.vx.toFixed(3), vz: +b.vz.toFixed(3), a: +st.ta.toFixed(3), b: +st.tb.toFixed(3), s: st.stars, o: st.holes, e: Math.round(st.e), u: st.u }); }
      } else if (st.phase === 'run') {
        st.e = t - st.at;
        // 방장이 사라졌는데 다음 방장이 나면: 받은 자리에서 이어서 계산
        if (st.rx && iAmHost()) { st.b = { x: st.rx.x, z: st.rx.z, vx: st.rx.vx, vz: st.rx.vz }; st.rx = null; }
      }
      if (t - lastCheck > 1000) { lastCheck = t; if ((st.phase === 'run' || st.phase === 'count') && iAmHost()) { const a = active().sort().join(','); if (active().length < 2) endGame(false, '사람이 모자라서'); else if (Object.keys(st.roles).sort().join(',') !== a) reassign(); } }
      if (st.phase === 'done' && t - st.endAt > 9000) { reset(); api.changed(); }
      ui();
    }
    // 그리기: 기울기 · 공
    if (!(mine() && iAmHost())) {
      st.a += (st.ta - st.a) * Math.min(1, dt * 6); st.bt += (st.tb - st.bt) * Math.min(1, dt * 6);
      if (st.rx) { const age = Math.min(0.3, (t - st.rx.t) / 1000), px = st.rx.x + st.rx.vx * age, pz = st.rx.z + st.rx.vz * age, k = Math.min(1, dt * 12);
        if (Math.hypot(px - st.b.x, pz - st.b.z) > 0.4) { st.b.x = px; st.b.z = pz; } else { st.b.x += (px - st.b.x) * k; st.b.z += (pz - st.b.z) * k; } }
    }
    if (!mine() && !busyOther() && st.phase === 'idle') { st.ta = st.tb = 0; if (st.rx && t - st.rx.t > 5000) { st.rx = null; st.b = { x: START.x, z: START.z, vx: 0, vz: 0 }; V.stars.forEach((s) => (s.visible = true)); } }
    V.board.rotation.x = st.bt; V.board.rotation.z = -st.a;
    const ox = V.ball.position.x, oz = V.ball.position.z;
    V.ball.position.set(st.b.x, BR, st.b.z);
    const mx = st.b.x - ox, mz = st.b.z - oz; if (mx || mz) { V.ball.rotation.z -= mx / BR; V.ball.rotation.x += mz / BR; }
  }

  // ---- 화면 ----
  let lastUi = '';
  function ui() {
    const hud = $('mazeHud'), pad = $('mazePad'), res = $('mazeRes'), q = $('mazeQuit');
    if (!hud) return;
    const on = mine() && st.phase !== 'idle';
    hud.hidden = !on || st.phase === 'done'; q.hidden = !on || st.phase === 'done';
    pad.hidden = !on || st.phase === 'done';
    if (!on) { res.hidden = true; lastUi = ''; return; }
    const t = now();
    const head = st.phase === 'count' ? `🎱 ${Math.max(1, Math.ceil((st.at - t) / 1000))}초 뒤 시작!` : `🎱 ⏱ <b>${fmt(st.e)}</b> · ⭐ ${count(st.stars)}/3 · 💀 ${st.holes}`;
    const team = active().sort().map((id) => { const r = st.roles[id] || 0, push = id === me.id ? st.myMask & r : st.u & r; return `<i class="${push ? 'on' : ''} ${id === me.id ? 'me' : ''}">${ORDER.filter((b) => r & b).map((b) => ARW[b]).join('')} ${esc(nameOf(id))}</i>`; }).join('');
    const html = `<div>${head}</div><span class="team">${team}</span>`;
    if (html !== lastUi) { hud.innerHTML = html; lastUi = html; }
    const roleKey = String(myRole());
    if (pad.dataset.r !== roleKey) {
      pad.dataset.r = roleKey;
      pad.innerHTML = `<p>내 역할: ${dirs(myRole())}</p>` + ORDER.filter((b) => myRole() & b).map((b) => `<button type="button" data-b="${b}">${ARW[b]}</button>`).join('') + `<small>${api.isTouch ? '누르고 있는 동안만 기울어요' : '방향키를 누르고 있는 동안만 기울어요 · 스페이스도 돼요'}</small>`;
      pad.querySelectorAll('button').forEach((el) => {
        const b = +el.dataset.b, on2 = (e) => { e.preventDefault(); touchMask |= b; el.classList.add('on'); }, off = (e) => { e.preventDefault(); touchMask &= ~b; el.classList.remove('on'); };
        el.addEventListener('pointerdown', on2); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
      });
    }
    pad.querySelectorAll('button').forEach((el) => el.classList.toggle('on', !!(st.myMask & +el.dataset.b)));
    if (st.phase === 'done' && st.result && res.hidden) {
      const r = st.result;
      res.innerHTML = r.ok ? `<h2>🎉 탈출 성공! ${fmt(r.ms)}</h2><p>${r.all ? '⭐ 별 3개 다 모음 (보너스!)' : `⭐ 별 ${count(st.stars)}/3`} · 💀 구멍 ${r.o}번${r.pb ? ' · 🏅 내 최고 기록!' : ''}</p><em>팀 모두 +${r.g.toLocaleString('ko-KR')}원씩</em><p class="t">${r.team.map(esc).join(' · ')}</p><button type="button" id="mazeOk">확인</button>`
        : `<h2>😵 아쉬워요!</h2><p>${esc(r.why)} · ⭐ ${count(st.stars)}/3 · 💀 ${r.o}번</p><button type="button" id="mazeOk">확인</button>`;
      res.hidden = false; $('mazeOk').onclick = () => { res.hidden = true; reset(); api.changed(); };
    }
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 내 카메라: 게임 중엔 테이블을 남쪽(⬇ 쪽)에서 내려다봄 → 모두 ⬆ = 화면 위
  function camPose(out) {
    if (!mine() || st.phase === 'idle') return false;
    const asp = innerWidth / Math.max(1, innerHeight), d = Math.max(4.4, 1.75 / (Math.tan(Math.PI / 6) * asp)); /* 세로 화면(휴대폰)이면 판이 다 보이게 멀리 */
    out.pos.set(MAZE.x, MAZE.H + d * 0.93, MAZE.z + d * 0.37); out.look.set(MAZE.x, MAZE.H, MAZE.z + 0.22); return true;
  }
  function prompt() {
    if (st.phase !== 'idle') return '';
    if (busyOther()) return '🎱 다른 팀이 미로를 하고 있어요';
    const n = atTable().length, k = api.isTouch ? '' : 'E  ';
    return n >= 2 ? `${k}🎱 다 같이 미로 시작 (지금 ${n}명${n > 4 ? ' · 4명까지' : ''})${api.isTouch ? ' — 누르기' : ''}` : '🎱 2명 이상 모이면 시작할 수 있어요 (지금 1명)';
  }
  if ($('mazeQuit')) $('mazeQuit').onclick = () => { if (confirm('미로에서 나갈까요? (남은 사람끼리 역할을 나눠 계속해요)')) quit(); };
  return { tick, onEvent, tryStart, quit, camPose, prompt, get playing() { return mine() && st.phase !== 'idle'; }, get state() { return st; } };
}
