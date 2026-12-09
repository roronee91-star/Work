// 🙏 오늘의 덕담 (12-09 사용자): 하루 한 번 동료에게 덕담 → 3만 원 · 👍 추천 · 그날 추천 1위 작성자 2만 원 · 1위 덕담은 다음 날 정문 현수막
// 서버 docs/blessing.sql. 서버가 없거나 SQL 실행 전이면 이 기기에만(로컬 데모)
import * as THREE from 'three';
import { HZ } from './building.js';

const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LS = 'work-bless';
const jget = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const jset = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch {} };

// 정문 현수막 그림 (어제의 최고 덕담)
export function drawBlessBanner(cv, top) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#b8122e'); g.addColorStop(0.5, '#d42a3c'); g.addColorStop(1, '#b8122e');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#ffd86b'; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28);
  c.fillStyle = '#ffd86b'; for (const x of [40, W - 40]) for (const y of [40, H - 40]) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  if (top) {
    c.font = `800 44px ${FONT}`; c.fillStyle = '#ffe7a0'; c.fillText(`🏆 어제의 덕담 · ${top.from_name} → ${top.to_name}  👍 ${top.likes}`, W / 2, 70);
    let t = `“${top.text}”`, size = 92; c.fillStyle = '#fff';
    do { c.font = `900 ${size}px ${FONT}`; size -= 4; } while (c.measureText(t).width > W - 120 && size > 40);
    if (c.measureText(t).width > W - 120) { const words = t.split(' '), lines = ['']; for (const wd of words) { const tryL = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${wd}` : wd; if (c.measureText(tryL).width > W - 120 && lines[lines.length - 1]) lines.push(wd); else lines[lines.length - 1] = tryL; } lines.slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, 165 + (i - (Math.min(2, lines.length) - 1) / 2) * (size + 10))); }
    else c.fillText(t, W / 2, 170);
  } else {
    c.font = `900 88px ${FONT}`; c.fillText('🙏 오늘의 덕담을 남겨 주세요', W / 2, 125);
    c.font = `700 40px ${FONT}`; c.fillStyle = '#ffe7a0'; c.fillText('추천 1위 덕담이 내일 이 현수막에 걸려요!', W / 2, 215);
  }
}

export function createBlessing({ $, supa, money, me, scene, send, openModal, closeModals, sys, toast, canShow, onlineNames }) {
  let serverOk = !!supa, today = [], myLikes = new Set(), wrote = false, names = [], day = kstDay();
  const key = () => money.keyFor(me.name), useServer = () => serverOk && money.server;
  const fail = (e) => { if (/bless|PGRST202|42P01|relation|function/i.test(`${e?.code} ${e?.message}`)) serverOk = false; };

  // ---- 정문 현수막 (사옥 앞 차양 위) ----
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 280;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Group(); banner.position.set(0, 3.72, HZ + 0.5); /* 정문 차양(2.97m) 바로 위, 2층 바닥 앞으로 살짝 나오게 */
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshBasicMaterial({ map: tex })); banner.add(cloth);
  const rodM = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.6 });
  for (const y of [0.73, -0.73]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 8.3, 8), rodM); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0.02); banner.add(r); }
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
  }
  async function open(t) { tab = t || (wrote ? 'board' : 'write'); await load(); render(); openModal('blessModal'); if (tab === 'write' && !wrote) setTimeout(() => $('blessTo').focus(), 50); }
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
    if (!$('blessModal').hidden) load().then(render);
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
  return { enter, open, onEvent, get today() { return today; }, loadBanner };
}
