// Title, help, pause, crash and delivery-complete screens.
import { COURSE_RINGS } from './config.js';
import { formatTime } from './hud.js';

export function drawTitleScreen(ctx, state, width, height) {
  const shade = ctx.createLinearGradient(0, 0, width * 0.72, 0);
  shade.addColorStop(0, 'rgba(8,18,36,0.88)');
  shade.addColorStop(0.75, 'rgba(8,18,36,0.55)');
  shade.addColorStop(1, 'rgba(8,18,36,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  const x = Math.max(34, width * 0.045);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb52e';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('✉  GOLDEN-HOUR DELIVERY SERVICE', x, height * 0.17);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.min(76, height * 0.155)}px system-ui, sans-serif`;
  ctx.fillText('AMBER COURIER', x - 3, height * 0.17 + Math.min(76, height * 0.155) + 8);
  ctx.fillStyle = '#ffe3ae';
  ctx.font = `700 ${Math.min(25, height * 0.052)}px system-ui, sans-serif`;
  ctx.fillText('Archipelago Ring Run', x, height * 0.17 + Math.min(76, height * 0.155) + 48);
  ctx.fillStyle = 'rgba(234,246,255,0.92)';
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    `Thread ${COURSE_RINGS.length} glowing rings over the islands,`,
    'then land the parcel on the far runway.',
    'Centre hits and a greased landing pay bonus.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x, height * 0.58 + i * 24));
  // Start button.
  const bw = 300, bh = 54, bx = x, by = height * 0.58 + 84;
  const pulse = 0.9 + 0.1 * Math.sin(state.time * 4);
  ctx.save();
  ctx.shadowColor = '#ff9d1c'; ctx.shadowBlur = 24 * pulse;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fillStyle = '#f2762e'; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  ENTER / CLICK TO FLY', bx + bw / 2, by + 36);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(234,246,255,0.85)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Mouse or ← → ↑ ↓ steer · W/S throttle · SHIFT boost · C cockpit · H help',
    x, height - 22);
  if (state.bestScore > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`BEST DELIVERY  ${state.bestScore.toLocaleString('en-US')}`, x, height * 0.17 - 34);
  }
}

export function drawHelpOverlay(ctx, width, height) {
  dim(ctx, width, height, 0.62);
  const w = Math.min(640, width * 0.86), h = Math.min(400, height * 0.88);
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb52e';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY', width / 2, y + 48);
  const rows = [
    ['Mouse / ← →', 'Bank left and right (banking turns you)'],
    ['Mouse / ↑ ↓', 'Climb and descend'],
    ['W / S', 'Throttle up / down'],
    ['SHIFT or SPACE or hold mouse', 'Boost (watch the BST gauge)'],
    ['Q / E', 'Rudder — fine heading trim'],
    ['C', 'Chase view ⇄ cockpit view'],
    ['P', 'Pause'], ['M', 'Mute'], ['R', 'Restart delivery'],
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach(([key, what], i) => {
    const ry = y + 88 + i * 30;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#5ed8f5';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(key, x + w * 0.42, ry);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(what, x + w * 0.46, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(234,246,255,0.75)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Fly through the gold ring, follow the diamond, land slow and level.  H to close.',
    width / 2, y + h - 22);
}

export function drawPauseOverlay(ctx, width, height) {
  dim(ctx, width, height, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('⏸ PAUSED', width / 2, height / 2 - 8);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe3ae';
  ctx.fillText('P or ENTER to keep flying · R to restart', width / 2, height / 2 + 34);
}

export function drawCrashScreen(ctx, state, width, height) {
  const vignette = ctx.createRadialGradient(
    width / 2, height / 2, height * 0.3, width / 2, height / 2, width * 0.62);
  vignette.addColorStop(0, 'rgba(120,10,10,0)');
  vignette.addColorStop(1, 'rgba(120,10,10,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(560, width * 0.8), h = 240;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  card(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('💥 DELIVERY DOWN', width / 2, y + 62);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(state.crashReason, width / 2, y + 102);
  ctx.fillStyle = '#ffe3ae';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(`Rings ${state.nextRing}/${COURSE_RINGS.length} · Score ${state.score.toLocaleString('en-US')} · ${formatTime(state.elapsed)}`,
    width / 2, y + 140);
  drawRetryButton(ctx, width / 2, y + 168, '↻  R / ENTER — FLY AGAIN');
}

export function drawFinishScreen(ctx, state, width, height) {
  const w = Math.min(540, width * 0.84), h = Math.min(392, height * 0.92);
  const x = width - w - Math.max(24, width * 0.04), y = height / 2 - h / 2;
  card(ctx, x, y, w, h);
  const cx = x + w / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7dff9a';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText('✉ PARCEL DELIVERED!', cx, y + 56);
  // Grade medallion.
  const grade = state.grade;
  ctx.beginPath(); ctx.arc(cx, y + 116, 38, 0, Math.PI * 2);
  ctx.fillStyle = grade === 'S' ? '#ffd23e' : grade === 'A' ? '#ffb52e' : '#5ed8f5';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 26;
  ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(90,50,0,0.6)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#3a2403';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(grade, cx, y + 134);
  const rows = [
    ['Rings threaded', `${state.nextRing} / ${COURSE_RINGS.length}`],
    ['Flight time', formatTime(state.elapsed)],
    ['Landing', state.landingLabel],
    ['Time bonus', `+${state.timeBonus.toLocaleString('en-US')}`],
    ['Landing bonus', `+${state.landingBonus.toLocaleString('en-US')}`],
  ];
  ctx.font = '600 18px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 188 + i * 25;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(234,246,255,0.8)';
    ctx.fillText(label, x + 44, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(value, x + w - 44, ry);
    ctx.font = '600 18px system-ui, sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`SCORE  ${state.score.toLocaleString('en-US')}`, cx, y + h - 74);
  drawRetryButton(ctx, cx, y + h - 52, '↻  R / ENTER — NEXT DELIVERY');
}

function drawRetryButton(ctx, cx, y, label) {
  const w = 340, h = 46;
  ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, h, 12);
  ctx.fillStyle = '#f2762e'; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 30);
}

function card(ctx, x, y, w, h) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20);
  ctx.fillStyle = 'rgba(9,20,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,181,46,0.65)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
}

function dim(ctx, width, height, alpha) {
  ctx.fillStyle = `rgba(6,12,24,${alpha})`;
  ctx.fillRect(0, 0, width, height);
}
