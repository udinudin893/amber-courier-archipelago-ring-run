// Keyboard + mouse steering. Mouse offset from centre banks and climbs;
// arrow keys / WASD do the same job for keyboard pilots.
export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) onAction(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { mouse.down = true; onAction('click'); });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointerleave', () => { mouse.active = false; });

  const held = (...names) => names.some((name) => keys.has(name));

  return {
    readControl() {
      let rollInput = (held('arrowright', 'd') ? 1 : 0) - (held('arrowleft', 'a') ? 1 : 0);
      let pitchInput = (held('arrowup') ? 1 : 0) - (held('arrowdown') ? 1 : 0);
      if (mouse.active && rollInput === 0 && pitchInput === 0) {
        const dead = 0.07;
        rollInput = Math.abs(mouse.x) < dead ? 0 : clamp(mouse.x * 1.5, -1, 1);
        pitchInput = Math.abs(mouse.y) < dead ? 0 : clamp(-mouse.y * 1.35, -1, 1);
      }
      return {
        rollInput,
        pitchInput,
        yawInput: (held('e') ? 1 : 0) - (held('q') ? 1 : 0),
        throttleDelta: (held('w') ? 0.55 : 0) - (held('s') ? 0.55 : 0),
        boostHeld: held('shift', ' ') || mouse.down,
      };
    },
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
