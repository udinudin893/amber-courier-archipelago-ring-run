// Amber Courier — game state machine and main loop.
// Deliver the parcel: thread 8 rings over the archipelago, land on the strip.
import { COURSE_RINGS, RUNWAY } from './config.js';
import { createAudio } from './audio.js';
import { checkRingPass, checkTouchdown, createFlight, updateFlight } from './flight.js';
import { drawCockpit, drawHud } from './hud.js';
import { createInput } from './input.js';
import {
  drawCrashScreen, drawFinishScreen, drawHelpOverlay, drawPauseOverlay, drawTitleScreen,
} from './overlays.js';
import { drawWorld } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();

const state = {
  phase: 'title', // title | flying | paused | crashed | rollout | finished
  view: 'chase',  // chase | cockpit
  plane: createFlight(),
  nextRing: 0, score: 0, elapsed: 0, time: 0,
  message: '', messageUntil: 0,
  crashReason: '', grade: 'C', landingLabel: '', landingBonus: 0, timeBonus: 0,
  bestScore: 0, helpOpen: false, rolloutTime: 0, titleTime: 0,
  shot: null,
};

function resetDelivery() {
  state.plane = createFlight();
  state.nextRing = 0;
  state.score = 0;
  state.elapsed = 0;
  state.message = '';
  state.rolloutTime = 0;
  state.helpOpen = false;
}

function startDelivery() {
  resetDelivery();
  state.phase = 'flying';
  say('Delivery started. Fly through ring 1.');
  audio.start();
  audio.click();
}

function say(text) {
  status.textContent = text;
}

function showMessage(text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

const input = createInput(canvas, (action) => {
  if (state.shot) return;
  if (action === 'm') { showMessage(audio.toggleMute() ? '🔇 MUTED' : '🔊 SOUND ON', 1.2); return; }
  if (action === 'h') { state.helpOpen = !state.helpOpen; return; }
  if (state.helpOpen && action !== 'enter') return;
  if (action === 'c' && (state.phase === 'flying' || state.phase === 'rollout')) {
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    showMessage(state.view === 'cockpit' ? '🛩 COCKPIT VIEW' : '🎥 CHASE VIEW', 1.2);
    return;
  }
  if (action === 'p' && (state.phase === 'flying' || state.phase === 'paused')) {
    state.phase = state.phase === 'flying' ? 'paused' : 'flying';
    return;
  }
  if (action === 'r' && state.phase !== 'title') { startDelivery(); return; }
  if (action === 'enter' || action === 'click') {
    if (state.phase === 'title' || state.phase === 'crashed' || state.phase === 'finished') {
      startDelivery();
    } else if (state.phase === 'paused') {
      state.phase = 'flying';
    } else if (action === 'enter') {
      audio.start();
    }
  }
});

function update(dt) {
  state.time += dt;
  const plane = state.plane;
  if (state.phase === 'title') {
    // Gentle autopilot so the title sits over a living scene.
    state.titleTime += dt;
    if (state.titleTime > 42) { resetDelivery(); state.titleTime = 0; }
    updateFlight(plane, {
      rollInput: Math.sin(state.time * 0.22) * 0.55,
      pitchInput: Math.max(-0.4, Math.min(0.4, (330 - plane.y) / 160)),
      yawInput: 0, throttleDelta: 0, boostHeld: false,
    }, dt);
    return;
  }
  if (state.phase === 'rollout') {
    state.rolloutTime += dt;
    plane.speed = Math.max(0, plane.speed - dt * 16);
    plane.throttle = 0;
    plane.pitch += (0 - plane.pitch) * dt * 4;
    plane.roll += (0 - plane.roll) * dt * 4;
    plane.x += Math.sin(plane.heading) * plane.speed * dt;
    plane.z += -Math.cos(plane.heading) * plane.speed * dt;
    plane.y = RUNWAY.y + 6;
    if (plane.speed < 5 || state.rolloutTime > 3.2) finishDelivery();
    return;
  }
  if (state.phase !== 'flying') return;

  state.elapsed += dt;
  const prev = { x: plane.x, y: plane.y, z: plane.z };
  updateFlight(plane, input.readControl(), dt);

  const ringEvent = checkRingPass(plane, prev, state.nextRing);
  if (ringEvent?.result === 'ring') {
    const centreBonus = Math.round(500 * (1 - ringEvent.centreOffset));
    const gained = 1000 + centreBonus;
    state.score += gained;
    state.nextRing += 1;
    audio.ring();
    if (state.nextRing >= COURSE_RINGS.length) {
      showMessage('ALL RINGS! NOW LAND ON THE STRIP 🛬', 3.4);
      say('All rings complete. Land on the runway.');
    } else {
      showMessage(`RING ${state.nextRing} ✓  +${gained.toLocaleString('en-US')}`
        + (centreBonus > 380 ? '  DEAD CENTRE!' : ''));
      say(`Ring ${state.nextRing} complete.`);
    }
  } else if (ringEvent?.result === 'near-miss') {
    audio.nearMiss();
    showMessage('SO CLOSE — LOOP BACK THROUGH THE GOLD RING', 2.6);
  }

  const touchdown = checkTouchdown(plane);
  if (touchdown?.landed) {
    plane.grounded = true;
    state.landingBonus = Math.round(touchdown.quality * 2000);
    state.landingLabel = touchdown.quality > 0.72 ? 'Greased it ★★★'
      : touchdown.quality > 0.45 ? 'Smooth ★★' : 'Firm arrival ★';
    showMessage('TOUCHDOWN! 🛬', 2.4);
    audio.fanfare();
    state.phase = 'rollout';
    state.rolloutTime = 0;
  } else if (touchdown) {
    state.crashReason = touchdown.reason;
    state.phase = 'crashed';
    audio.crash();
    say(`Crashed. ${touchdown.reason}`);
  }
}

function finishDelivery() {
  state.timeBonus = Math.max(0, Math.round((240 - state.elapsed) * 10));
  state.score += state.timeBonus + state.landingBonus;
  const allRings = state.nextRing >= COURSE_RINGS.length;
  state.grade = allRings && state.score >= 11500 ? 'S'
    : allRings && state.score >= 9500 ? 'A'
    : state.score >= 7000 ? 'B' : 'C';
  state.bestScore = Math.max(state.bestScore, state.score);
  state.phase = 'finished';
  say(`Parcel delivered. Grade ${state.grade}, score ${state.score}.`);
}

function draw() {
  const width = canvas.width, height = canvas.height;
  const cam = drawWorld(ctx, state, width, height);
  if (state.view === 'cockpit' && state.phase !== 'title') drawCockpit(ctx, state, width, height);
  if (['flying', 'paused', 'rollout'].includes(state.phase)) drawHud(ctx, state, cam, width, height);
  if (state.phase === 'title') drawTitleScreen(ctx, state, width, height);
  if (state.phase === 'paused') drawPauseOverlay(ctx, width, height);
  if (state.phase === 'crashed') drawCrashScreen(ctx, state, width, height);
  if (state.phase === 'finished') drawFinishScreen(ctx, state, width, height);
  if (state.helpOpen) drawHelpOverlay(ctx, width, height);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Deterministic screenshot poses: ?shot=cover|start|landing|finish
function applyShotPose(name) {
  state.shot = name;
  state.time = 12.4;
  const plane = state.plane;
  if (name === 'cover' || name === 'play') {
    Object.assign(plane, {
      x: -120, y: 372, z: 1480, heading: -0.6, pitch: 0.04, roll: -0.31,
      speed: 72, throttle: 0.78, boost: 0.66, boosting: true,
    });
    state.phase = 'flying'; state.view = 'chase';
    state.nextRing = 1; state.score = 1320; state.elapsed = 24;
  } else if (name === 'start') {
    Object.assign(plane, {
      x: -60, y: 312, z: 2380, heading: -0.1, pitch: 0.02, roll: -0.16,
      speed: 62, throttle: 0.62,
    });
    state.phase = 'title'; state.view = 'chase';
  } else if (name === 'landing') {
    Object.assign(plane, {
      x: RUNWAY.x + 12, y: 92, z: -3030, heading: 0.02, pitch: -0.06, roll: 0.04,
      speed: 46, throttle: 0.32, boost: 0.9,
    });
    state.phase = 'flying'; state.view = 'cockpit';
    state.nextRing = COURSE_RINGS.length; state.score = 9650; state.elapsed = 118;
  } else if (name === 'finish' || name === 'end') {
    Object.assign(plane, {
      x: RUNWAY.x, y: RUNWAY.y + 6, z: -3580, heading: 0, pitch: 0, roll: 0,
      speed: 0, throttle: 0, grounded: true,
    });
    state.phase = 'finished'; state.view = 'chase';
    state.nextRing = COURSE_RINGS.length; state.elapsed = 132;
    state.landingBonus = 1740; state.timeBonus = 1080; state.score = 12480;
    state.landingLabel = 'Greased it ★★★'; state.grade = 'S';
  }
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) applyShotPose(shotParam);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shot && !state.helpOpen) update(dt);
  audio.update(state.plane, state.phase === 'flying');
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__amberCourier = state;
