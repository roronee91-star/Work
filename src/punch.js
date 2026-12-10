// 🥊 샌드백 '오늘의 순위': 서버 punch_scores(그날 한 사람 최고 점수) → 2층 전광판 · 새 1등이면 모두에게 알림
// 서버가 없거나 docs/punch.sql 실행 전이면 이 기기에만 기록(로컬 데모)
import { drawPunchBoard } from './punchboard.js';

const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const LS = 'work-punch-day';
export const PRIZE_FROM = '2026-12-09'; /* 🏆 이날부터 매일 상금 (12-10 순위부터 1등 3만 · 2등 20만 · 3등 1만 — 서버 docs/punch_prize_1210.sql) */

export function createPunchRank({ supa, money, me, board, send, onFloor2, sys }) {
  let list = [], day = kstDay(), flash = 0, lastFetch = 0, serverOk = !!supa;
  const draw = () => { if (!board?.canvas) return; drawPunchBoard(board.canvas, list, { flash, day: day.slice(5).replace('-', '/'), prize: day >= PRIZE_FROM ? 200000 : 0 }); board.texture.needsUpdate = true; };
  const local = () => { try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); return o.day === kstDay() ? o.list || [] : []; } catch { return []; } };
  async function fetchList() {
    lastFetch = performance.now(); day = kstDay();
    if (serverOk) {
      const { data, error } = await supa.from('punch_scores').select('name,score').eq('day', day).order('score', { ascending: false }).order('last_at', { ascending: true }).limit(5);
      if (!error) { list = data || []; draw(); return; }
      if (/punch_scores|relation|PGRST|42P01/i.test(`${error.code} ${error.message}`)) serverOk = false; /* 표가 아직 없음 → 로컬 */
    }
    list = local(); draw();
  }
  const top1 = () => list[0];
  /* 새 1등 알림 (화면 위 큰 띠 · 몇 초 뒤 사라짐) + 전광판 반짝 */
  function celebrate(name, score) {
    flash = 1;
    const el = document.getElementById('punchFlash');
    if (el) {
      if (el.parentElement !== document.body) document.body.appendChild(el); /* 다른 화면 · 창 위에 보이게 */
      el.querySelector('b').textContent = name; el.querySelector('i').textContent = `${Math.round(score).toLocaleString('ko-KR')}점`;
      el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      clearTimeout(celebrate.t); celebrate.t = setTimeout(() => { el.hidden = true; }, 5200);
    }
    sys?.(`🥊 오늘의 샌드백 새 1등! 👑 ${name} ${Math.round(score).toLocaleString('ko-KR')}점 — 2층 전광판에 올라갔어요`);
  }
  // 한 판 끝나면 점수 올리기
  async function submit(score) {
    if (!(score > 0) || !me.name) return;
    const before = top1();
    if (serverOk && money?.server) {
      try {
        const { data, error } = await supa.rpc('punch_submit', { p_name: me.name, p_key: money.keyFor(me.name), p_score: Math.round(score) });
        if (error) throw error;
        await fetchList();
        if (data?.ok && data.top) { celebrate(me.name, data.score); send?.({ t: 'punch1', name: me.name, score: data.score }); }
        return;
      } catch (e) { if (/punch_submit|PGRST202|function/i.test(`${e.code} ${e.message}`)) serverOk = false; else { console.warn('punch_submit', e.message); return; } }
    }
    /* 로컬 데모 */
    const l = local(), i = l.findIndex((r) => r.name === me.name);
    if (i < 0) l.push({ name: me.name, score }); else l[i].score = Math.max(l[i].score, score);
    l.sort((a, b) => b.score - a.score);
    try { localStorage.setItem(LS, JSON.stringify({ day: kstDay(), list: l.slice(0, 20) })); } catch {}
    list = l.slice(0, 5); draw();
    if (score > (before?.score || 0)) { celebrate(me.name, score); send?.({ t: 'punch1', name: me.name, score }); }
  }
  function onEvent(e) {
    if (e?.t !== 'punch1' || typeof e.name !== 'string' || !(e.score > 0)) return;
    if (e.name === me.name) return;
    celebrate(String(e.name).slice(0, 16), Math.min(+e.score, 99999)); fetchList();
  }
  // 매 프레임: 반짝임 줄이기 · 날짜 바뀌면 새로 · 2층에 있을 때 1분마다 다시 불러오기
  let acc = 0;
  function update(dt) {
    if (flash > 0) { flash = Math.max(0, flash - dt / 8); acc += dt; if (acc > 0.25 || flash === 0) { acc = 0; draw(); } }
    const t = performance.now();
    if (kstDay() !== day) { fetchList(); setTimeout(claim, 3000); } /* 자정이 지나면 켜 둔 화면에서도 상금 받기 */
    else if (onFloor2() && t - lastFetch > 60000) fetchList();
    if (t - (update.lastClaim || 0) > 600000) { update.lastClaim = t; if (t > 30000) claim(); } /* 10분마다 한 번 더 확인 */
  }
  // 🏆 이벤트 날이 끝난 뒤 1등이 들어오면 상금 받기 (서버가 한 번만 줌)
  async function claim() {
    if (!supa || !money?.server || kstDay() <= PRIZE_FROM) return;
    try {
      const c0 = money.cash(), row = await money.call('punch_prize_claim');
      const dc = (row?.cash ?? c0) - c0;
      if (dc >= 9999) { sys?.(`🏆 축하해요! 샌드백 순위 상금 ${Math.round(dc).toLocaleString('ko-KR')}원이 지갑에 들어왔어요!`); const el = document.getElementById('punchFlash'); if (el) { if (el.parentElement !== document.body) document.body.appendChild(el); el.querySelector('small').textContent = '🏆 샌드백 순위 상금!'; el.querySelector('b').textContent = me.name; el.querySelector('i').textContent = `+${Math.round(dc).toLocaleString('ko-KR')}원`; el.hidden = false; setTimeout(() => { el.hidden = true; el.querySelector('small').textContent = '🥊 오늘의 샌드백 · 새 1등!'; }, 6000); } }
    } catch (e) { if (!/punch_prize|PGRST202|function/i.test(`${e?.code} ${e?.message}`)) console.warn('punch_prize', e?.message); }
  }
  fetchList();
  return { claim, submit, onEvent, update, refresh: fetchList, get list() { return list; } };
}
