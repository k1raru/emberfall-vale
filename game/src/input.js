// Keyboard + mouse state, edge-triggered presses for actions.
export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 640, y: 360, down: false, clicked: false };

export function initInput(canvas, onFirst) {
  let started = false;
  const first = () => { if (!started) { started = true; onFirst && onFirst(); } };
  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code); first();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', e => {
    if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
    first();
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function endFrame() { pressed.clear(); mouse.clicked = false; }
export const down = (...codes) => codes.some(c => keys.has(c));
export const hit = (...codes) => codes.some(c => pressed.has(c));
