// 🥊 샌드백 '오늘의 순위' 전광판 그림 (2층 사무실 북쪽 천장에 매단 LED 화면) — 캔버스에 그려 텍스처로 씀
const FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const won = (n) => Math.round(n).toLocaleString('ko-KR');
/* list = [{ name, score }] 점수 높은 순, flash = 0~1 (새 1등이 나오면 1 → 0으로 줄어듦, 반짝임), day = '11/29' */
export function drawPunchBoard(cv, list, { flash = 0, day = '', prize = 0 } = {}) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  /* 바탕: 검은 LED 판 + 점 무늬 */
  c.fillStyle = '#07080d'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,0.035)'; for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) c.fillRect(x, y, 2, 2);
  /* 위 띠 */
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#ff3b5c'); g.addColorStop(1, '#ff9a3d');
  c.fillStyle = g; c.fillRect(0, 0, W, 92);
  c.fillStyle = '#fff'; c.font = `900 56px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText('🥊 오늘의 샌드백 순위', 36, 48);
  c.textAlign = 'right'; c.font = `700 34px ${FONT}`;
  if (prize) { c.fillStyle = '#fff36b'; c.font = `900 40px ${FONT}`; c.fillText(`🏆 오늘 1등 ${Math.round(prize / 10000)}만 원!`, W - 36, 50); c.fillStyle = '#fff'; }
  else c.fillText(`${day} · 4층 오락존`, W - 36, 50);
  const top = list[0];
  /* 1등 크게 */
  const y1 = 96, h1 = 250;
  const gl = c.createLinearGradient(0, y1, 0, y1 + h1); gl.addColorStop(0, `rgba(255,205,60,${0.16 + flash * 0.35})`); gl.addColorStop(1, 'rgba(255,205,60,0.02)');
  c.fillStyle = gl; c.fillRect(0, y1, W, h1);
  c.textAlign = 'left';
  if (top) {
    c.font = `900 150px ${FONT}`; c.fillStyle = '#ffd23f'; c.shadowColor = '#ffb000'; c.shadowBlur = 24 + flash * 40;
    c.fillText('👑', 40, y1 + h1 / 2 + 6);
    c.font = `900 112px ${FONT}`; c.fillStyle = '#fff'; c.fillText(top.name, 230, y1 + 100);
    c.shadowBlur = 0;
    c.font = `900 86px ${FONT}`; c.fillStyle = '#ffd23f'; c.fillText(`${won(top.score)}점`, 232, y1 + 196);
    c.textAlign = 'right'; c.font = `800 44px ${FONT}`; c.fillStyle = flash > 0.05 ? `rgba(255,80,110,${0.5 + flash * 0.5})` : '#8a90a6';
    c.fillText(flash > 0.05 ? '🔥 새 1등!' : '1등', W - 40, y1 + 60);
  } else {
    c.font = `800 64px ${FONT}`; c.fillStyle = '#8a90a6'; c.fillText('오늘 첫 1등에 도전하세요!', 60, y1 + h1 / 2);
  }
  /* 2~5등 */
  c.textAlign = 'left';
  const rows = list.slice(1, 5), y2 = y1 + h1 + 14, rh = (H - y2 - 14) / 4;
  rows.forEach((r, i) => {
    const y = y2 + i * rh + rh / 2;
    c.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)'; c.fillRect(24, y - rh / 2 + 3, W - 48, rh - 6);
    c.font = `900 46px ${FONT}`; c.fillStyle = ['#cfd6e4', '#e2a46a', '#8a90a6', '#8a90a6'][i]; c.fillText(`${i + 2}`, 52, y + 2);
    c.font = `700 46px ${FONT}`; c.fillStyle = '#eef1f8'; c.fillText(r.name, 130, y + 2);
    c.textAlign = 'right'; c.fillStyle = '#ffb36b'; c.fillText(`${won(r.score)}점`, W - 52, y + 2); c.textAlign = 'left';
  });
}
