const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const state = {
  width: 0,
  height: 0,
  dpr: 1,
  lastTime: 0,
  elapsed: 0,
  rafId: null,
};

/**
 * Resize the canvas to match its CSS layout size scaled by devicePixelRatio.
 */
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  state.width = rect.width;
  state.height = rect.height;
  state.dpr = dpr;

  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * Update game state for the current frame.
 * @param {number} dt - Delta time in seconds.
 */
function update(dt) {
  state.elapsed += dt;
}

/**
 * Render the current frame to the canvas.
 */
function render() {
  const { width, height, elapsed } = state;

  ctx.clearRect(0, 0, width, height);

  // Subtle clockwork background grid
  ctx.fillStyle = "#1b1612";
  ctx.fillRect(0, 0, width, height);

  // Center placeholder gear/pendulum indicator to verify the loop is running
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.12;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(elapsed * 0.6);

  ctx.strokeStyle = "#c9a35e";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Gear teeth
  const teeth = 12;
  for (let i = 0; i < teeth; i++) {
    const angle = (i / teeth) * Math.PI * 2;
    const x1 = Math.cos(angle) * radius;
    const y1 = Math.sin(angle) * radius;
    const x2 = Math.cos(angle) * (radius + 10);
    const y2 = Math.sin(angle) * (radius + 10);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // Title text
  ctx.fillStyle = "#e6d5b8";
  ctx.font = `600 ${Math.max(16, Math.min(width, height) * 0.035)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TILT CLOCKWORK", cx, cy + radius + 36);
}

/**
 * Main requestAnimationFrame loop.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!state.lastTime) {
    state.lastTime = timestamp;
  }

  // Clamp delta time to avoid huge jumps when tab is backgrounded
  const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
  state.lastTime = timestamp;

  update(dt);
  render();

  state.rafId = requestAnimationFrame(gameLoop);
}

function init() {
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  state.rafId = requestAnimationFrame(gameLoop);
}

init();
