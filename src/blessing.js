// 🙏 오늘의 덕담 (12-09 사용자): 하루 한 번 동료에게 덕담 → 3만 원 · 👍 추천 · 그날 추천 1위 작성자 10만 원 · 1위 덕담은 다음 날 정문 현수막
// 서버 docs/blessing.sql. 서버가 없거나 SQL 실행 전이면 이 기기에만(로컬 데모)
import * as THREE from 'three';
import { HZ } from './building.js';

const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LS = 'work-bless';
const jget = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const jset = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch {} };

// 정문 대형 현수막 그림 (옥상에서 3층까지 내려오는 세로 현수막, 12-09 사용자) — 어제의 최고 덕담
function wrap(c, text, maxW) {
  const out = []; let line = '';
  for (const ch of [...text]) { const t = line + ch; if (c.measureText(t).width > maxW && line) { out.push(line); line = ch.trimStart(); } else line = t; }
  if (line) out.push(line); return out;
}
export function drawBlessBanner(cv, top) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#c0172f'); g.addColorStop(1, '#9e0f24');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#ffd86b'; c.lineWidth = 16; c.strokeRect(26, 26, W - 52, H - 52);
  c.lineWidth = 4; c.strokeRect(50, 50, W - 100, H - 100);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (top) {
    c.fillStyle = '#ffe7a0'; c.font = `900 92px ${FONT}`; c.fillText('🏆 어제의 덕담', W / 2, 170);
    c.fillStyle = '#ffd86b'; c.fillRect(W / 2 - 220, 240, 440, 6);
    let size = 150, lines;
    const t = `“${top.text}”`;
    do { c.font = `900 ${size}px ${FONT}`; lines = wrap(c, t, W - 170); size -= 6; } while ((lines.length * size * 1.3 > H - 700 || lines[lines.length - 1].length < 3) && size > 56);
    size += 6; c.font = `900 ${size}px ${FONT}`; c.fillStyle = '#fff';
    const lh = size * 1.3, y0 = (H - 120) / 2 + 60 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => c.fillText(l, W / 2, y0 + i * lh));
    c.fillStyle = '#ffe7a0'; c.font = `800 72px ${FONT}`; c.fillText(`${top.from_name}  →  ${top.to_name}`, W / 2, H - 260);
    c.font = `800 60px ${FONT}`; c.fillText(`👍 추천 ${top.likes}`, W / 2, H - 160);
  } else {
    c.fillStyle = '#fff'; c.font = `900 150px ${FONT}`; c.fillText('🙏', W / 2, 380);
    c.font = `900 130px ${FONT}`; ['오늘의', '덕담을', '남겨 주세요'].forEach((l, i) => c.fillText(l, W / 2, 620 + i * 170));
    c.fillStyle = '#ffe7a0'; c.font = `800 58px ${FONT}`; ['추천 1위 덕담이', '내일 이 현수막에 걸려요!'].forEach((l, i) => c.fillText(l, W / 2, H - 300 + i * 80));
  }
}

export function createBlessing({ $, supa, money, me, scene, send, openModal, closeModals, sys, toast, canShow, onlineNames }) {
  let serverOk = !!supa, today = [], myLikes = new Set(), wrote = false, names = [], day = kstDay();
  const key = () => money.keyFor(me.name), useServer = () => serverOk && money.server;
  const fail = (e) => { if (/bless|PGRST202|42P01|relation|function/i.test(`${e?.code} ${e?.message}`)) serverOk = false; };

  // ---- 정문 현수막 (사옥 앞 차양 위) ----
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 1800;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const BW = 5.6, BH = 8.4; /* 옥상 난간(16m)에서 3층 바닥(8m) 조금 아래까지 */
  const banner = new THREE.Group(); banner.position.set(0, 16.2 - BH / 2, HZ + 0.32);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH, 1, 12), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  { const pos = cloth.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getY(i) / BH + 0.5) * Math.PI) * 0.05); } /* 살짝 볼록 */
  banner.add(cloth);
  const rodM = new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.35, metalness: 0.6 });
  for (const y of [BH / 2 + 0.03, -BH / 2 - 0.03]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, BW + 0.4, 10), rodM); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0.02); banner.add(r); }
  for (const e of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), rodM); cap.position.set(e * (BW / 2 + 0.2), -BH / 2 - 0.03, 0.02); banner.add(cap); }
  scene.add(banner);
  drawBlessBanner(cv, null); tex.needsUpdate = true;
  async function loadBanner() {
    const y = kstDay(Date.now() - 864e5); let top = null;
    if (useServer() || serverOk) { const { data, error } = await supa.rpc('blessing_top', { p_day: y }); if (!error) top = data?.[0] || null; else fail(error); }
    if (!serverOk) { const l = (jget()[y] || []).map((b) => ({ ...b, likes: (b.likes || []).length })).filter((b) => b.likes > 0).sort((a, b) => b.likes - a.likes); top = l[0] || null; }
    drawBlessBanner(cv, top); tex.needsUpdate = true;
  }

  // ---- 오늘 덕담 목록 ----
  async function load() {
    day = kstDay();
    if (serverOk) {
      const { data, error } = await supa.from('blessings').select('id,from_name,to_name,text,created_at').eq('day', day).order('created_at', { ascending: true });
      if (!error) {
        const ids = (data || []).map((b) => b.id);
        const { data: lk } = ids.length ? await supa.from('blessing_likes').select('blessing_id,liker').in('blessing_id', ids) : { data: [] };
        today = (data || []).map((b) => ({ ...b, likes: (lk || []).filter((l) => l.blessing_id === b.id).length }));
        myLikes = new Set((lk || []).filter((l) => l.liker === me.name).map((l) => l.blessing_id));
        wrote = today.some((b) => b.from_name === me.name);
        const { data: ws } = await supa.from('wallets').select('name').order('updated_at', { ascending: false }).limit(80);
        names = [...new Set([...(onlineNames?.() || []), ...(ws || []).map((r) => r.name)])].filter((n) => n && n !== me.name);
        return;
      }
      fail(error);
    }
    const all = jget(), l = all[day] || [];
    today = l.map((b) => ({ ...b, likes: (b.likes || []).length })); myLikes = new Set(l.filter((b) => (b.likes || []).includes(me.name)).map((b) => b.id));
    wrote = l.some((b) => b.from_name === me.name);
    names = [...new Set([...(onlineNames?.() || []), ...Object.values(all).flat().flatMap((b) => [b.from_name, b.to_name])])].filter((n) => n && n !== me.name);
  }

  // ---- 새 덕담 숫자 뱃지: 덕담판을 본 뒤 새로 올라온 (내 것 빼고) 덕담 개수 ----
  const SEEN = 'work-bless-seen';
  const seenIds = () => { try { const v = JSON.parse(localStorage.getItem(SEEN) || '{}'); return new Set(v.day === day ? v.ids : []); } catch { return new Set(); } };
  function markSeen() { try { localStorage.setItem(SEEN, JSON.stringify({ day, ids: today.map((b) => b.id) })); } catch {} }
  function badge() {
    const seen = seenIds(), n = today.filter((b) => b.from_name !== me.name && !seen.has(b.id)).length, el = $('blessNew');
    el.textContent = n > 99 ? '99+' : n; el.hidden = !n;
  }

  // ---- 창 ----
  let tab = 'write';
  function render() {
    document.querySelectorAll('#blessTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    $('blessWrite').hidden = tab !== 'write'; $('blessBoard').hidden = tab !== 'board';
    $('blessNames').innerHTML = names.map((n) => `<option value="${esc(n)}">`).join('');
    $('blessDone').hidden = !wrote; $('blessForm').hidden = wrote;
    const sorted = [...today].sort((a, b) => b.likes - a.likes || a.id - b.id), best = sorted[0]?.likes ? sorted[0].id : null;
    $('blessList').innerHTML = sorted.length ? sorted.map((b) => {
      const mine = b.from_name === me.name, liked = myLikes.has(b.id);
      return `<li class="${b.id === best ? 'best' : ''}">${b.id === best ? '<em>🏆 지금 1위</em>' : ''}<p>${esc(b.text)}</p><small>${esc(b.from_name)} → <b>${esc(b.to_name)}</b></small>
        <button type="button" data-like="${b.id}" class="${liked ? 'on' : ''}" ${mine || liked ? 'disabled' : ''}>👍 ${b.likes}</button></li>`;
    }).join('') : '<p class="sub">아직 오늘 덕담이 없어요. 첫 덕담을 남겨 보세요!</p>';
    $('blessList').querySelectorAll('[data-like]').forEach((x) => (x.onclick = () => like(+x.dataset.like)));
    $('btnBless').querySelector('b').textContent = wrote ? '' : '+3만';
    if (tab === 'board' && !$('blessModal').hidden) markSeen();
    badge();
  }
  async function open(t) { tab = t || (wrote ? 'board' : 'write'); await load(); openModal('blessModal'); render(); if (tab === 'write' && !wrote) setTimeout(() => $('blessTo').focus(), 50); }
  document.querySelectorAll('#blessTabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); }));

  async function submit() {
    const to = $('blessTo').value.trim().slice(0, 16), text = $('blessText').value.trim().slice(0, 200), err = $('blessErr');
    err.hidden = true;
    if (!to) { err.textContent = '덕담을 받을 동료를 골라 주세요.'; err.hidden = false; return; }
    if (to === me.name) { err.textContent = '나 말고 동료에게 남겨 주세요 😊'; err.hidden = false; return; }
    if (text.length < 2) { err.textContent = '덕담을 조금만 더 적어 주세요.'; err.hidden = false; return; }
    if (useServer()) {
      try { await money.call('blessing_add', { p_to: to, p_text: text }); }
      catch (e) { fail(e); if (serverOk) { err.textContent = /already/.test(e.message) ? '오늘은 이미 덕담을 남겼어요. 내일 또 만나요!' : '보내지 못했어요: ' + e.message; err.hidden = false; return; } }
    }
    if (!useServer()) { const all = jget(), l = all[day] || []; if (l.some((b) => b.from_name === me.name)) return; l.push({ id: Date.now(), from_name: me.name, to_name: to, text, likes: [] }); all[day] = l; jset(all); money.earn?.(30000); }
    send?.({ t: 'bless', k: 'add', from: me.name, to });
    $('blessText').value = ''; $('blessTo').value = '';
    sys?.(`🙏 ${to}님께 오늘의 덕담을 남겼어요! +30,000원 · 마음에 드는 덕담에 👍 추천해 주세요`);
    tab = 'board'; await load(); render();
  }
  $('blessSend').onclick = submit;
  async function like(id) {
    if (useServer()) { const { error } = await supa.rpc('blessing_like', { p_name: me.name, p_key: key(), p_id: id }); if (error) { fail(error); if (serverOk) { toast?.('👍 추천하지 못했어요: ' + error.message); return; } } }
    if (!useServer()) { const all = jget(), b = (all[day] || []).find((x) => x.id === id); if (!b || b.from_name === me.name) return; b.likes = [...new Set([...(b.likes || []), me.name])]; jset(all); }
    send?.({ t: 'bless', k: 'like' });
    await load(); render();
  }
  function onEvent(e) {
    if (e?.t !== 'bless') return;
    if (e.k === 'add' && e.to === me.name && e.from !== me.name) toast?.(`🙏 ${String(e.from).slice(0, 16)}님이 나에게 오늘의 덕담을 남겼어요! (위쪽 🙏 덕담)`, () => open('board'));
    if (e.k === 'add' || !$('blessModal').hidden) load().then(render); /* 새 덕담이면 창이 닫혀 있어도 뱃지 숫자 갱신 */
  }
  // 들어올 때: 오늘 아직 안 썼으면 다른 창이 다 닫힌 뒤 덕담 창 · 지난 1위 상금 받기
  async function enter() {
    await load(); $('btnBless').hidden = false; render(); loadBanner();
    if (useServer()) { const before = money.cash(); money.call('blessing_prize_claim').then((r) => { const dc = (r?.cash ?? before) - before; if (dc >= 19999) sys?.(`🏆 내 덕담이 추천 1위! 상금 ${Math.round(dc).toLocaleString('ko-KR')}원이 지갑에 들어왔어요 🎉`); }).catch(() => {}); }
    if (wrote) return;
    let tries = 0, calm = 0;
    const t = setInterval(() => { if (++tries > 240) return clearInterval(t); calm = canShow() ? calm + 1 : 0; if (tries < 10 || calm < 3) return; clearInterval(t); if (!wrote) open('write'); }, 1000);
  }
  setInterval(() => { if (kstDay() !== day) { load().then(render); loadBanner(); } }, 60000);
  setInterval(() => { if ($('blessModal').hidden && !$('btnBless').hidden) load().then(render); }, 180000); /* 알림을 놓쳐도 3분마다 뱃지 맞추기 */
  return { enter, open, onEvent, get today() { return today; }, loadBanner };
}
