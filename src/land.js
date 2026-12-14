// 🗺️ 땅따먹기 (12-14 사용자: '네 모서리에서 출발하고 버튼을 많이 누를수록 영토가 넓어지는 게임', 1등 10만 원)
// 정문 앞 광장 동쪽 바닥 판(16×16칸). 2~4명이 판 옆에 모여 E(누르기)로 시작 → 각자 모서리 하나씩, 30초 동안 연타!
// 한 번 누를 때마다 내 땅 옆 빈 칸 하나가 내 색으로. 옆 사람 땅은 2번 눌러야 한 칸 뺏음. 끝나면 땅이 가장 넓은 사람이 1등.
// 땅 계산은 '방장'(참가자 중 id가 가장 작은 사람) 화면이 하고 0.15초마다 판 전체를 알림({t:'land',k:'st'}), 나머지는 받아서 그림.
// 각자 누른 횟수(누적)는 0.15초마다 알림({k:'in'}) → 방장이 늘어난 만큼 땅을 넓힘 (1초에 15번 넘게는 안 쳐줌).
import * as THREE from 'three';

export const LAND = { x: 11.6, z: 38.2, N: 16, C: 0.22, time: 30 };
const { N, C } = LAND, B = N * C, PAD = 1.0; // PAD: 판 가장자리에서 이만큼 안이면 '판 옆'
const CORNERS = [[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]]; // 북서 · 북동 · 남동 · 남서
const COLORS = ['#ff5fa8', '#4f8cff', '#ffb300', '#3fbf6b'], CNAME = ['분홍', '파랑', '노랑', '초록'];
const CORNER_K = new Set(CORNERS.map(([i, j]) => j * N + i));
const SLOTS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] }; // 2명이면 마주 보는 모서리
const PRIZE1 = 100000, PRIZE2 = 20000, STEAL = 2, MAXRATE = 15;
export const nearLand = (f, x, z) => f === 0 && Math.abs(x - LAND.x) < B / 2 + PAD && Math.abs(z - LAND.z) < B / 2 + PAD;
const cx = (i) => -B / 2 + (i + 0.5) * C;
const nb = (k) => { const i = k % N, j = (k / N) | 0, o = []; if (i > 0) o.push(k - 1); if (i < N - 1) o.push(k + 1); if (j > 0) o.push(k - N); if (j < N - 1) o.push(k + N); return o; };
const enc = (g) => Array.from(g, (o) => (o < 0 ? '.' : String(o))).join('');
const dec = (s, g) => { if (typeof s !== 'string' || s.length !== N * N) return false; for (let k = 0; k < N * N; k++) { const c = s[k]; g[k] = c >= '0' && c <= '3' ? +c : -1; } return true; };
const won = (n) => n.toLocaleString('ko-KR');

function buildBoard(colliders) {
  const g = new THREE.Group(); g.position.set(LAND.x, 0, LAND.z);
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(B + PAD * 2, B + PAD * 2), M(0x3b3f66)); mat.rotation.x = -Math.PI / 2; mat.position.y = 0.012; mat.receiveShadow = true; g.add(mat);
  { const e = B / 2 + PAD, pts = [[-e, -e], [e, -e], [e, e], [-e, e], [-e, -e]].map(([x, z]) => new THREE.Vector3(x, 0.02, z)); // 노란 테두리 (여기 안에 서면 참가)
    for (let i = 0; i < 4; i++) { const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), m = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, 0.01, 0.12), M(0xffcf3a, { emissive: 0x553300 })); m.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2); m.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); g.add(m); } }
  const base = new THREE.Mesh(new THREE.BoxGeometry(B + 0.24, 0.06, B + 0.24), M(0x2b2350)); base.position.y = 0.03; base.receiveShadow = true; g.add(base);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(C * 0.9, 1, C * 0.9), M(0xffffff, { roughness: 0.45 }), N * N); tiles.receiveShadow = true; tiles.castShadow = true; g.add(tiles);
  const flags = CORNERS.map(([i, j], p) => { const sx = i ? 1 : -1, sz = j ? 1 : -1, x = sx * (B / 2 - 0.05), z = sz * (B / 2 - 0.05);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7), M(0xdddddd)); pole.position.set(x, 0.4, z); g.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.17), M(COLORS[p], { side: THREE.DoubleSide, emissive: COLORS[p], emissiveIntensity: 0.25 })); fl.position.set(x + 0.13, 0.66, z); g.add(fl); return fl; });
  // 안내판 (북쪽)
  { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const k = c.getContext('2d'); k.fillStyle = '#2b2350'; k.beginPath(); k.roundRect(0, 0, 512, 256, 36); k.fill(); k.fillStyle = '#ffd76a'; k.font = '800 64px system-ui,"Noto Sans KR",sans-serif'; k.textAlign = 'center'; k.fillText('🗺️ 땅따먹기', 256, 92); k.fillStyle = '#fff'; k.font = '700 34px system-ui,"Noto Sans KR",sans-serif'; k.fillText('2~4명이 판 옆에 모여서 E로 시작!', 256, 158); k.fillText(`30초 연타 · 1등 ${won(PRIZE1)}원`, 256, 206);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 1.75, -B / 2 - PAD - 0.1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), M(0x666a80)); post.position.set(0, 0.7, -B / 2 - PAD - 0.14); g.add(post, s); }
  colliders.push({ x1: LAND.x - B / 2 - 0.12, z1: LAND.z - B / 2 - 0.12, x2: LAND.x + B / 2 + 0.12, z2: LAND.z + B / 2 + 0.12 });
  colliders.push({ x1: LAND.x - 0.1, z1: LAND.z - B / 2 - PAD - 0.2, x2: LAND.x + 0.1, z2: LAND.z - B / 2 - PAD - 0.05 });
  return { group: g, tiles, flags };
}

export function createLand(api) {
  const { $, me, peers } = api;
  const V = buildBoard(api.colliders); api.scene.add(V.group);
  const now = () => Date.now();
  const grid = new Int8Array(N * N).fill(-1), bump = new Float32Array(N * N);
  const st = { phase: 'idle', ids: [], slot: {}, gid: '', at: 0, e: 0, quit: new Set(), my: 0, sentN: -1, lastIn: 0,
    got: new Map(), used: new Map(), credit: [0, 0, 0, 0], presses: [0, 0, 0, 0], lastSt: 0, recv: 0, endAt: 0, result: null, other: 0, names: {} };
  const mine = () => st.ids.includes(me.id) && !st.quit.has(me.id);
  const active = () => st.ids.filter((id) => !st.quit.has(id) && (id === me.id || peers.has(id)));
  const iAmHost = () => { const a = active(); return a.length && a.slice().sort()[0] === me.id; };
  const nameOf = (id) => (id === me.id ? me.name : peers.get(id)?.name || st.names[id] || '누군가');
  const busyOther = () => st.other && now() - st.other < 5000;
  const atBoard = () => { const out = []; const p = api.player(); if (nearLand(p.floor, p.x, p.z)) out.push(me.id); for (const [id, q] of peers) if (isFinite(q.tx) && nearLand(q.floor || 0, q.tx, q.tz)) out.push(id); return out; };
  const counts = () => { const c = [0, 0, 0, 0]; for (let k = 0; k < N * N; k++) if (grid[k] >= 0) c[grid[k]]++; return c; };
  let dirty = true;
  const setCell = (k, o) => { if (grid[k] === o) return; grid[k] = o; bump[k] = 1; dirty = true; };
  function clearGrid(ids) { grid.fill(-1); bump.fill(0); (ids || []).forEach((id) => { const p = st.slot[id]; if (p !== undefined) { const [i, j] = CORNERS[p]; grid[j * N + i] = p; } }); dirty = true; }

  function tryStart() {
    if (st.phase !== 'idle' || busyOther()) { api.toast('🗺️ 지금 다른 사람들이 하고 있어요. 끝나면 시작할 수 있어요'); return; }
    const ids = atBoard();
    if (ids.length < 2) { api.toast('🗺️ 2명 이상 판 옆(노란 줄 안)에 모여야 시작할 수 있어요! (지금 1명)'); return; }
    const p = api.player(), d = (id) => { if (id === me.id) return 0; const q = peers.get(id); return Math.hypot(q.tx - p.x, q.tz - p.z); };
    const pick = ids.sort((a, b) => d(a) - d(b)).slice(0, 4).sort();
    const e = { t: 'land', k: 'start', id: me.id, gid: `${me.id}:${now()}`, ids: pick, at: now() + 4000, names: pick.map(nameOf) };
    api.send(e); onEvent(e);
  }
  function quit() { if (!mine()) return; const e = { t: 'land', k: 'quit', gid: st.gid, id: me.id }; api.send(e); onEvent(e); }
  function reset() { Object.assign(st, { phase: 'idle', ids: [], slot: {}, gid: '', e: 0, my: 0, sentN: -1, credit: [0, 0, 0, 0], presses: [0, 0, 0, 0], result: null }); st.quit.clear(); st.got.clear(); st.used.clear(); clearGrid(); ui(); }

  function onEvent(e) {
    if (!e || e.t !== 'land') return;
    if (e.k === 'start' && Array.isArray(e.ids)) {
      const ids = e.ids.filter((x) => typeof x === 'string').slice(0, 4).sort();
      if (st.phase !== 'idle' && st.gid && st.gid < String(e.gid)) return; // 거의 동시에 두 번 시작하면 먼저 만든 쪽
      const names = Array.isArray(e.names) ? e.names.map((x) => String(x).slice(0, 16)) : [];
      if (!ids.includes(me.id)) { st.other = now(); if (api.player().floor === 0 && !mine()) api.sys(`🗺️ ${names.slice(0, 4).join(' · ')} 님이 땅따먹기를 시작했어요!`); return; }
      reset();
      const slots = SLOTS[ids.length] || SLOTS[4], slot = {}; ids.forEach((id, i) => (slot[id] = slots[i]));
      Object.assign(st, { phase: 'count', ids, slot, gid: String(e.gid), at: +e.at || now() + 4000, names: Object.fromEntries(ids.map((id, i) => [id, names[i] || '누군가'])) });
      clearGrid(ids);
      const p = st.slot[me.id];
      api.sys(`🗺️ 땅따먹기 시작! 내 땅은 ${CNAME[p]}색 모서리 — ${api.isTouch ? '아래 버튼' : '스페이스'}를 마구 눌러서 땅을 넓혀요 (30초)`);
      api.changed(); ui();
    } else if (e.gid !== st.gid) {
      if (e.k === 'st' || e.k === 'end') st.other = e.k === 'st' ? now() : 0;
      if (e.k === 'st' || e.k === 'end') { if (dec(e.g, grid)) dirty = true; }
      if (e.k === 'end' && Array.isArray(e.rank) && e.rank[0]) api.sys(`🗺️ 땅따먹기 끝! 🏆 ${String(e.rank[0]).slice(0, 16)} 님이 1등!`);
    } else if (e.k === 'quit') {
      st.quit.add(e.id); if (e.id !== me.id) api.sys(`🗺️ ${nameOf(e.id)}님이 땅따먹기에서 나갔어요`);
      if (e.id === me.id) { reset(); api.changed(); return; }
    } else if (e.k === 'in' && typeof e.id === 'string') {
      const n = Math.max(0, Math.floor(+e.n || 0)); if (n > (st.got.get(e.id)?.n || 0)) st.got.set(e.id, { n, t: now() });
    } else if (e.k === 'st') {
      st.recv = now();
      if (!iAmHost()) {
        const old = Int8Array.from(grid); if (dec(e.g, grid)) { for (let k = 0; k < N * N; k++) if (grid[k] !== old[k]) bump[k] = 1; dirty = true; }
        st.e = +e.e || st.e; if (Array.isArray(e.n)) st.presses = e.n.slice(0, 4).map((x) => +x || 0);
        if (st.phase === 'count' && now() >= st.at - 300) st.phase = 'run';
      }
    } else if (e.k === 'end') {
      if (dec(e.g, grid)) dirty = true;
      finish();
    }
  }

  // ---- 방장: 땅 넓히기 ----
  let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function grow(p) {
    const [ci, cj] = CORNERS[p];
    let best = -1, bd = 1e9, steal = false;
    for (let pass = 0; pass < 2 && best < 0; pass++) {
      for (let k = 0; k < N * N; k++) {
        const o = grid[k]; if (o === p || (pass === 0 ? o >= 0 : o < 0)) continue;
        if (pass === 1 && CORNER_K.has(k)) continue; // 모서리 시작 칸은 못 뺏음 (다시 넓힐 곳이 늘 남게)
        if (!nb(k).some((m) => grid[m] === p)) continue;
        const d = Math.hypot(k % N - ci, ((k / N) | 0) - cj) + rnd() * 2.2; if (d < bd) { bd = d; best = k; }
      }
      steal = pass === 1;
    }
    if (best < 0) return 0;
    if (steal) { if (st.credit[p] < STEAL) return -1; st.credit[p] -= STEAL; } else st.credit[p] -= 1;
    setCell(best, p); return 1;
  }
  function hostStep(dt) {
    const t = now();
    for (const id of active()) {
      const p = st.slot[id]; if (p === undefined) continue;
      const n = id === me.id ? st.my : (st.got.get(id)?.n || 0), u = st.used.get(id) || { n: 0, t: st.at };
      const room = Math.max(1, Math.floor(((t - u.t) / 1000) * MAXRATE)), add = Math.min(n - u.n, room); /* 자동 연타 막기 */
      if (add > 0) { st.used.set(id, { n: u.n + add, t }); st.credit[p] += add; st.presses[p] += add; }
      else if (t - u.t > 2000) st.used.set(id, { n: u.n, t: t - 1000 }); // 쉬었다 누를 때 한꺼번에 몰리지 않게
    }
    // 돌아가며 한 칸씩 (먼저 누른 사람만 유리하지 않게)
    for (let guard = 0; guard < 64; guard++) {
      let any = false;
      for (const id of active()) { const p = st.slot[id]; if (p === undefined || st.credit[p] < 1) continue; const r = grow(p); if (r !== 0) any = r > 0 || any; if (r === 0) st.credit[p] = 0; }
      if (!any) break;
    }
  }
  function endGame() {
    if (st.phase !== 'run') return;
    const c = counts(), rank = active().slice().sort((a, b) => c[st.slot[b]] - c[st.slot[a]]).map(nameOf);
    const e = { t: 'land', k: 'end', gid: st.gid, g: enc(grid), rank };
    api.send(e); finish();
  }
  function finish() {
    if (st.phase === 'done' || !mine()) return;
    st.phase = 'done'; st.endAt = now();
    const c = counts(), rows = st.ids.filter((id) => !st.quit.has(id)).map((id) => ({ id, p: st.slot[id], n: c[st.slot[id]] })).sort((a, b) => b.n - a.n);
    const myN = c[st.slot[me.id]], better = rows.filter((r) => r.n > myN).length, place = better + 1;
    let g = 0;
    if (place === 1 && myN > 0) g = PRIZE1; else if (place === 2 && rows.length >= 3) g = PRIZE2;
    if (g) api.reward(g);
    api.ding();
    st.result = { rows, place, g };
    ui();
  }

  // ---- 내 연타 ----
  function press() {
    if (!mine() || st.phase !== 'run') return;
    st.my++; api.tick?.();
    const btn = $('landBtn'); if (btn) { btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); }
  }
  function key(e) { // main.js keydown에서 호출: 게임 중 스페이스 · J · F = 연타
    if (!mine() || st.phase === 'idle' || st.phase === 'done') return false;
    if (['Space', 'KeyJ', 'KeyF', 'KeyE'].includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); return true; }
    return false;
  }

  // ---- 매 프레임 ----
  let lastSend = 0, lastCheck = 0, prevT = performance.now();
  const tmp = new THREE.Object3D(), col = new THREE.Color(), neutral = new THREE.Color(0xe9dfc8);
  function tick() {
    const pt = performance.now(), dt = Math.min(0.05, (pt - prevT) / 1000); prevT = pt;
    const t = now();
    if (mine()) {
      if (st.phase === 'count' && t >= st.at) { st.phase = 'run'; api.beep(1200, 0.2); pop('시작! 마구 눌러요! 👊'); }
      if (st.phase === 'run') {
        if (st.my !== st.sentN && t - st.lastIn > 150) { st.sentN = st.my; st.lastIn = t; api.send({ t: 'land', k: 'in', gid: st.gid, id: me.id, n: st.my }); }
        st.e = t - st.at;
        if (iAmHost()) {
          hostStep(dt);
          if (st.e >= LAND.time * 1000) endGame();
          else if (t - lastSend > 150) { lastSend = t; api.send({ t: 'land', k: 'st', gid: st.gid, h: me.id, g: enc(grid), e: Math.round(st.e), n: st.presses }); }
        } else if (st.recv && t - st.recv > 4000 && st.e > (LAND.time + 4) * 1000) finish(); // 방장이 끝 알림 없이 사라짐
      }
      if (t - lastCheck > 1000) { lastCheck = t; if (st.phase === 'run' && iAmHost() && active().length < 2) endGame(); }
      if (st.phase === 'done' && t - st.endAt > 12000) { reset(); api.changed(); }
      ui();
    }
    if (popT && t > popT) { popT = 0; const el = $('landPop'); if (el) el.hidden = true; }
    // 다른 사람 게임이 끝나고 한참 지나면 판 비우기
    if (!mine() && st.phase === 'idle' && !busyOther() && grid.some((o) => o >= 0) && st.other === 0) { st.clearAt = st.clearAt || t + 10000; if (t > st.clearAt) { st.clearAt = 0; clearGrid(); } }
    // 타일 그리기
    let anim = false; for (let k = 0; k < N * N; k++) if (bump[k] > 0) { bump[k] = Math.max(0, bump[k] - dt * 3); anim = true; }
    if (dirty || anim) {
      for (let k = 0; k < N * N; k++) { const o = grid[k], h = o < 0 ? 0.03 : 0.08 + bump[k] * 0.1;
        tmp.position.set(cx(k % N), 0.06 + h / 2, cx((k / N) | 0)); tmp.scale.set(1, h, 1); tmp.updateMatrix(); V.tiles.setMatrixAt(k, tmp.matrix); V.tiles.setColorAt(k, o < 0 ? neutral : col.set(COLORS[o])); }
      V.tiles.instanceMatrix.needsUpdate = true; if (V.tiles.instanceColor) V.tiles.instanceColor.needsUpdate = true; dirty = false;
    }
    const s = 1 + Math.sin(pt / 180) * 0.15; V.flags.forEach((f, p) => f.scale.setScalar(mine() && st.slot[me.id] === p ? s : 1));
  }
  let popT = 0; function pop(t) { const el = $('landPop'); if (!el) return; el.textContent = t; el.hidden = false; popT = now() + 1400; }

  // ---- 화면 ----
  let lastUi = '';
  function ui() {
    const hud = $('landHud'), pad = $('landPad'), res = $('landRes'), q = $('landQuit');
    if (!hud) return;
    const on = mine() && st.phase !== 'idle';
    hud.hidden = !on || st.phase === 'done'; q.hidden = !on || st.phase === 'done'; pad.hidden = !on || st.phase === 'done';
    if (!on) { res.hidden = true; lastUi = ''; return; }
    const t = now(), c = counts(), tot = N * N, myP = st.slot[me.id];
    const head = st.phase === 'count' ? `🗺️ ${Math.max(1, Math.ceil((st.at - t) / 1000))}초 뒤 시작! 내 색: <b style="color:${COLORS[myP]}">${CNAME[myP]}</b>` : `🗺️ 땅따먹기 · ⏱ <b>${Math.max(0, Math.ceil(LAND.time - st.e / 1000))}초</b>`;
    const ps = active().map((id) => st.slot[id]).sort();
    const bar = ps.map((p) => `<i style="width:${(c[p] / tot) * 100}%;background:${COLORS[p]}">${c[p] >= 12 ? Math.round((c[p] / tot) * 100) + '%' : ''}</i>`).join('');
    const who = active().slice().sort((a, b) => st.slot[a] - st.slot[b]).map((id) => `<span style="color:${COLORS[st.slot[id]]}" class="${id === me.id ? 'me' : ''}">● ${esc(nameOf(id))}${id === me.id ? '(나)' : ''} ${c[st.slot[id]]}칸</span>`).join('');
    const html = `<div class="t">${head}</div><div class="bar">${bar}</div><div class="who">${who}</div>`;
    if (html !== lastUi) { hud.innerHTML = html; lastUi = html; }
    if (!pad.dataset.on) {
      pad.dataset.on = '1';
      pad.innerHTML = `<p id="landMe"></p><button type="button" id="landBtn">연타!</button><small>${api.isTouch ? '빠르게 여러 번 톡톡톡!' : '스페이스를 빠르게 여러 번! (J · F도 돼요)'} · 옆 사람 땅은 2번에 1칸</small>`;
      $('landBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
    }
    const me2 = $('landMe'); if (me2) { me2.style.borderColor = COLORS[myP]; me2.textContent = `${CNAME[myP]} · ${me.name} (나) · ${st.my}번 누름`; }
    $('landBtn').style.background = `linear-gradient(${COLORS[myP]}, ${COLORS[myP]}cc)`;
    if (st.phase === 'done' && st.result && res.hidden) {
      const r = st.result;
      res.innerHTML = `<h2>${r.place === 1 ? '🏆 1등!' : `${r.place}등`} ${r.place === 1 ? '축하해요!' : '아쉬워요!'}</h2><ol>${r.rows.map((x) => `<li class="${x.id === me.id ? 'me' : ''}"><span style="color:${COLORS[x.p]}">●</span> ${esc(nameOf(x.id))} — ${x.n}칸 (${Math.round((x.n / tot) * 100)}%)</li>`).join('')}</ol>` +
        (r.g ? `<em>+${won(r.g)}원</em>` : '') + `<p>1등 ${won(PRIZE1)}원${r.rows.length >= 3 ? ` · 2등 ${won(PRIZE2)}원` : ''}</p><button type="button" id="landOk">확인</button>`;
      res.hidden = false; $('landOk').onclick = () => { res.hidden = true; reset(); api.changed(); };
    }
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  // 게임 중 카메라: 판을 남쪽에서 내려다봄 (휴대폰 세로 화면이면 더 멀리)
  function camPose(out) {
    if (!mine() || st.phase === 'idle') return false;
    const asp = innerWidth / Math.max(1, innerHeight), d = Math.max(6.4, 2.3 / (Math.tan(Math.PI / 6) * asp));
    out.pos.set(LAND.x, d * 0.95, LAND.z + d * 0.3); out.look.set(LAND.x, 0, LAND.z - (asp > 1 ? 0.35 : 0.1)); return true;
  }
  function prompt() {
    if (st.phase !== 'idle') return '';
    if (busyOther()) return '🗺️ 다른 사람들이 땅따먹기를 하고 있어요';
    const n = atBoard().length, k = api.isTouch ? '' : 'E  ';
    return n >= 2 ? `${k}🗺️ 땅따먹기 시작 (지금 ${n}명${n > 4 ? ' · 4명까지' : ''})${api.isTouch ? ' — 누르기' : ''}` : '🗺️ 2명 이상 모이면 땅따먹기를 시작할 수 있어요 (지금 1명)';
  }
  if ($('landQuit')) $('landQuit').onclick = () => { if (confirm('땅따먹기에서 나갈까요?')) quit(); };
  return { tick, onEvent, tryStart, quit, camPose, prompt, key, press, get playing() { return mine() && st.phase !== 'idle'; }, get state() { return st; }, grid };
}
