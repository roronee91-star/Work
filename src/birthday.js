// 🎂 생일 (12-02 사용자): 👤 내 캐릭터에서 생일(월/일) 입력 → 그날 들어오는 모든 사람에게 '오늘은 ○○님의 생일이에요!' 크게
// → ✍️ 축하 메시지(롤링페이퍼 쪽지) 쓰기 → 생일인 사람은 💌 롤링페이퍼로 모아 봄. 쪽지는 주인만 볼 수 있음(서버 함수로만 읽음)
// 서버: docs/birthday.sql (birthdays · bday_msgs). 서버가 없거나 SQL 실행 전이면 이 기기에만(로컬 데모)
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString();
const todayMD = () => kst().slice(5, 10), thisYear = () => +kst().slice(0, 4);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const NOTE_COLORS = ['#fff3a8', '#ffd3e0', '#cdeffd', '#d6f5c9', '#ffe0b8', '#e5d9ff'];
const LS_B = 'work-bdays', LS_M = 'work-bday-msgs', LS_SEEN = 'work-bday-seen';
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };
const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export function createBirthday({ $, supa, money, me, send, openModal, closeModals, sys, toast, canShow }) {
  let serverOk = !!supa, todays = [], myMD = '', mine = [], shownFor = '';
  const key = () => money.keyFor(me.name);
  const useServer = () => serverOk && money.server;
  const fail = (e) => { if (/birthday|bday|PGRST202|42P01|relation|function/i.test(`${e?.code} ${e?.message}`)) serverOk = false; };

  // ---- 생일 입력 (👤 내 캐릭터 카드) ----
  const mSel = $('bdayM'), dSel = $('bdayD');
  mSel.innerHTML = '<option value="">월</option>' + Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${i + 1}월</option>`).join('');
  dSel.innerHTML = '<option value="">일</option>' + Array.from({ length: 31 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${i + 1}일</option>`).join('');
  const showMD = (md) => { mSel.value = md ? md.slice(0, 2) : ''; dSel.value = md ? md.slice(3, 5) : ''; };
  const pickedMD = () => (mSel.value && dSel.value ? `${mSel.value}-${dSel.value}` : '');
  async function loadMine() {
    myMD = '';
    if (useServer()) { const { data, error } = await supa.from('birthdays').select('md').eq('name', me.name).maybeSingle(); if (!error) myMD = data?.md || ''; else fail(error); }
    if (!useServer()) myMD = jget(LS_B, {})[me.name] || '';
    showMD(myMD);
  }
  async function saveMine() {
    const md = pickedMD();
    if (md === myMD) return;
    if (useServer()) { const { error } = await supa.rpc('birthday_set', { p_name: me.name, p_key: key(), p_md: md }); if (error) { fail(error); if (serverOk) { sys?.('🎂 생일을 저장하지 못했어요: ' + error.message); return; } } }
    if (!useServer()) { const all = jget(LS_B, {}); if (md) all[me.name] = md; else delete all[me.name]; jset(LS_B, all); }
    myMD = md; if (md) sys?.(`🎂 생일(${+md.slice(0, 2)}월 ${+md.slice(3)}일)을 저장했어요. 그날 모두가 축하해 줄 거예요!`);
    refresh();
  }

  // ---- 오늘 생일인 사람 ----
  async function loadTodays() {
    const md = todayMD();
    if (useServer()) { const { data, error } = await supa.from('birthdays').select('name').eq('md', md); if (!error) { todays = (data || []).map((r) => r.name); return; } fail(error); }
    todays = Object.entries(jget(LS_B, {})).filter(([, v]) => v === md).map(([n]) => n);
  }
  async function loadMyMsgs() {
    if (useServer()) { const { data, error } = await supa.rpc('bday_msgs_mine', { p_name: me.name, p_key: key() }); if (!error) { mine = data || []; return; } fail(error); }
    mine = (jget(LS_M, {})[`${me.name}|${thisYear()}`] || []);
  }
  const isMyDay = () => !!myMD && myMD === todayMD();
  function chip() { const b = $('btnBday'); if (!b) return; b.hidden = !(isMyDay() || mine.length); b.querySelector('b').textContent = mine.length || ''; }
  async function refresh() { await Promise.all([loadTodays(), loadMyMsgs()]); chip(); }

  // ---- 들어올 때 크게: 오늘은 ○○님의 생일이에요! ----
  function bannerHTML() {
    const others = todays.filter((n) => n !== me.name), mineToday = isMyDay();
    const names = others.map((n) => `<b>${esc(n)}</b>님`).join(', ');
    return `<div class="bd-confetti">${'<i></i>'.repeat(28)}</div>
      <div class="bd-cake">🎂</div>
      ${mineToday ? `<h2>🎉 ${esc(me.name)}님, 생일 축하해요!</h2><p>동료들이 남긴 축하 쪽지를 롤링페이퍼로 모아 드려요.</p>
        <button class="primary" data-bd-paper>💌 롤링페이퍼 보기 ${mine.length ? `(${mine.length})` : ''}</button>` : ''}
      ${others.length ? `<h2>오늘은 ${names}의 생일이에요!</h2><p>축하 한마디 남겨 주세요 🥳</p>
        <div class="bd-who">${others.map((n) => `<button class="primary" data-bd-write="${esc(n)}">✍️ ${esc(n)}님께 축하 메시지 쓰기</button>`).join('')}</div>` : ''}`;
  }
  function showBanner(force) {
    if (!todays.length) return false;
    const tag = `${todayMD()}|${todays.join(',')}|${me.name}`;
    if (!force && (jget(LS_SEEN, '') === tag || shownFor === tag)) return false;
    shownFor = tag; jset(LS_SEEN, tag);
    $('bdayBody').innerHTML = bannerHTML(); wire($('bdayBody')); openModal('bdayModal');
    return true;
  }
  // 다른 창(업데이트 소식 등)이 닫히면 띄움
  function check() {
    let tries = 0;
    let calm = 0; /* 들어온 지 6초 넘고 · 다른 창이 3초 동안 안 떠 있을 때 (출석 · 소식 창과 겹치지 않게) */
    const t = setInterval(() => { if (++tries > 180) return clearInterval(t); calm = canShow() ? calm + 1 : 0; if (tries < 6 || calm < 3) return; clearInterval(t); showBanner(false); }, 1000);
  }

  // ---- ✍️ 쪽지 쓰기 ----
  let to = '', color = NOTE_COLORS[0];
  function openWrite(name) {
    to = name; color = NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)];
    $('bdWriteTo').textContent = name; $('bdText').value = ''; $('bdErr').hidden = true;
    $('bdColors').innerHTML = NOTE_COLORS.map((c) => `<button type="button" style="background:${c}" data-c="${c}" class="${c === color ? 'on' : ''}"></button>`).join('');
    $('bdColors').querySelectorAll('button').forEach((b) => (b.onclick = () => { color = b.dataset.c; $('bdColors').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); $('bdText').style.background = color; }));
    $('bdText').style.background = color;
    openModal('bdWriteModal'); setTimeout(() => $('bdText').focus(), 50);
  }
  async function sendMsg() {
    const text = $('bdText').value.trim().slice(0, 200);
    if (!text) { $('bdErr').textContent = '축하 메시지를 적어 주세요.'; $('bdErr').hidden = false; return; }
    if (useServer()) {
      const { error } = await supa.rpc('bday_msg_add', { p_name: me.name, p_key: key(), p_to: to, p_text: text, p_color: color });
      if (error) { fail(error); if (serverOk) { $('bdErr').textContent = /not_today/.test(error.message) ? '오늘이 생일인 분께만 쓸 수 있어요.' : '보내지 못했어요: ' + error.message; $('bdErr').hidden = false; return; } }
    }
    if (!useServer()) { const all = jget(LS_M, {}), k = `${to}|${thisYear()}`, l = (all[k] || []).filter((m) => m.from_name !== me.name); l.push({ from_name: me.name, text, color, created_at: new Date().toISOString() }); all[k] = l; jset(LS_M, all); }
    send?.({ t: 'bday', to, from: me.name });
    closeModals(); sys?.(`💌 ${to}님께 축하 메시지를 남겼어요! (다시 쓰면 고쳐져요)`);
  }
  $('bdSend').onclick = sendMsg;

  // ---- 💌 롤링페이퍼 ----
  async function openPaper() {
    await loadMyMsgs(); chip();
    const notes = mine.map((m, i) => { const r = ((i * 37) % 11 - 5) * 0.9; return `<div class="bd-note" style="background:${esc(m.color || NOTE_COLORS[i % 6])};transform:rotate(${r}deg)"><p>${esc(m.text)}</p><small>— ${esc(m.from_name)}</small></div>`; }).join('');
    $('bdPaper').innerHTML = `<div class="bd-paper-head">🎂 HAPPY BIRTHDAY<br><b>${esc(me.name)}</b>님 ${thisYear()}</div>`
      + (notes ? `<div class="bd-notes">${notes}</div>` : '<p class="bd-empty">아직 쪽지가 없어요. 조금만 기다려 보세요 💌</p>');
    openModal('bdPaperModal');
  }
  function wire(el) {
    el.querySelectorAll('[data-bd-write]').forEach((b) => (b.onclick = () => openWrite(b.dataset.bdWrite)));
    el.querySelectorAll('[data-bd-paper]').forEach((b) => (b.onclick = openPaper));
  }
  $('btnBday').onclick = () => (isMyDay() || mine.length ? openPaper() : showBanner(true));

  // 실시간: 누가 내게 쪽지를 남기면 알림
  function onEvent(e) {
    if (e?.t !== 'bday' || e.to !== me.name) return;
    loadMyMsgs().then(chip);
    toast?.(`💌 ${String(e.from || '').slice(0, 16)}님이 생일 축하 메시지를 남겼어요! (위쪽 🎂)`, openPaper);
  }
  // 날짜가 바뀌면 다시 확인
  let day = todayMD();
  setInterval(() => { if (todayMD() !== day) { day = todayMD(); refresh().then(() => check()); } }, 60000);

  return {
    async enter() { const p = pickedMD(); await loadMine(); if (p && p !== myMD) { showMD(p); await saveMine(); } await refresh(); check(); },
    loadMine, saveMine, refresh, onEvent, showBanner, openPaper, openWrite,
    get todays() { return todays; },
  };
}
