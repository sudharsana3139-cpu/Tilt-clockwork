import { renderPondEnvironment } from "./environment.js";
import { createBoat, updateBoat, renderBoat } from "./boat.js";
import { createMechanisms, updateMechanisms, renderMechanisms } from "./mechanisms.js";
import { sound } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

// UI Elements
const screens = {
  MENU: document.getElementById("menu-screen"),
  LEVEL_SELECT: document.getElementById("level-select-screen"),
  INSTRUCTIONS: document.getElementById("instructions-screen"),
  VICTORY: document.getElementById("victory-screen"),
  GAME_OVER: document.getElementById("gameover-screen"),
  PAUSED: document.getElementById("pause-screen"),
};
const hudBar = document.getElementById("hud-bar");
const hudLevelLabel = document.getElementById("hud-level-label");
const hudGravity = document.getElementById("hud-gravity");
const hudTilts = document.getElementById("hud-tilts");
const hudTimer = document.getElementById("hud-timer");
const hudBoatStatus = document.getElementById("hud-boat-status");
const tutorialBanner = document.getElementById("tutorial-banner");
const tiltControls = document.getElementById("tilt-controls");
const gameOverReason = document.getElementById("gameover-reason");
const victorySubtitle = document.getElementById("victory-subtitle");
const btnNextLevel = document.getElementById("btn-next-level");
const soundStatus = document.getElementById("sound-status");
const btnSound = document.getElementById("btn-sound");
const btnHudSound = document.getElementById("btn-hud-sound");

const GRAVITY_DIRS = {
  DOWN: { x: 0, y: 1, angle: 0, label: "Down" },
  LEFT: { x: -1, y: 0, angle: Math.PI / 2, label: "Left" },
  UP: { x: 0, y: -1, angle: Math.PI, label: "Up" },
  RIGHT: { x: 1, y: 0, angle: -Math.PI / 2, label: "Right" },
};

const state = {
  width: 0,
  height: 0,
  dpr: 1,
  lastTime: 0,
  elapsed: 0,
  rafId: null,
  screen: "MENU", // MENU | LEVEL_SELECT | INSTRUCTIONS | PLAYING
  currentLevel: 1,
  soundEnabled: true,
  boat: createBoat(),
  mechanisms: createMechanisms(),
  gravityDir: "DOWN",
  visualTiltAngle: 0,
  tiltsRemaining: Infinity,
  hasTiltedOnce: false,
  levelCompleted: false,
  levelFailed: false,
  levelTime: 0,
  lastTiltTime: 0,
  particles: [],
  unlockedLevel: 1,
  completedLevels: new Set(),
};

// Clockwork pond background entities
const pondGears = [
  { xRatio: 0.18, yRatio: 0.25, radius: 72, teeth: 14, speed: 0.22, alpha: 0.18 },
  { xRatio: 0.82, yRatio: 0.72, radius: 95, teeth: 18, speed: -0.16, alpha: 0.16 },
  { xRatio: 0.75, yRatio: 0.22, radius: 52, teeth: 10, speed: 0.3, alpha: 0.14 },
  { xRatio: 0.24, yRatio: 0.78, radius: 64, teeth: 12, speed: -0.25, alpha: 0.15 },
];

const lilyPads = [
  { xRatio: 0.14, yRatio: 0.65, radius: 28, phase: 0.4, angle: 0.8 },
  { xRatio: 0.86, yRatio: 0.35, radius: 34, phase: 1.7, angle: 2.3 },
  { xRatio: 0.5, yRatio: 0.14, radius: 22, phase: 2.9, angle: 4.1 },
  { xRatio: 0.48, yRatio: 0.86, radius: 26, phase: 4.2, angle: 5.5 },
];

/**
 * Switch active UI screen with smooth CSS transitions.
 * @param {"MENU"|"LEVEL_SELECT"|"INSTRUCTIONS"|"PLAYING"} nextScreen
 */
function setScreen(nextScreen) {
  state.screen = nextScreen;

  Object.entries(screens).forEach(([key, el]) => {
    const isActive = key === nextScreen;
    el.classList.toggle("active", isActive);
    el.setAttribute("aria-hidden", String(!isActive));
  });

  const isPlaying = nextScreen === "PLAYING";
  const showHud = isPlaying || nextScreen === "PAUSED";
  hudBar.classList.toggle("hidden", !showHud);
  hudBar.setAttribute("aria-hidden", String(!showHud));

  if (isPlaying && state.levelCompleted === false && state.levelFailed === false) {
    // Only reset if coming from menu/restart, not resuming from pause
    if (!state.isResuming) {
      hudLevelLabel.textContent = `Stage ${state.currentLevel}`;
      state.boat = createBoat();
      state.mechanisms = createMechanisms(state.currentLevel);
      state.gravityDir = "DOWN";
      state.visualTiltAngle = 0;
      state.tiltsRemaining = state.currentLevel >= 2 ? 12 : Infinity;
      state.hasTiltedOnce = false;
      state.levelTime = 0;
      updateHudStats();
      updateTutorialMessage();
    }
    state.isResuming = false;
  }

  if (nextScreen === "LEVEL_SELECT") {
    updateLevelSelectUI();
  }

  tutorialBanner.classList.toggle("hidden", !isPlaying);
  tiltControls.classList.toggle("hidden", !isPlaying);
}

function updateLevelSelectUI() {
  const buttons = document.querySelectorAll("#level-grid .level-btn");
  buttons.forEach((btn) => {
    const lvl = Number(btn.dataset.level);
    const unlocked = lvl <= state.unlockedLevel;
    const completed = state.completedLevels.has(lvl);
    btn.disabled = !unlocked;
    btn.textContent = unlocked
      ? `Stage ${lvl}${completed ? " ✓" : ""}`
      : `Stage ${lvl} (Locked)`;
  });
}

function triggerGameOver(reason) {
  state.levelFailed = true;
  state.boat.vx = 0;
  state.boat.vy = 0;
  sound.playCollisionSound();
  sound.playGameOverSound();
  gameOverReason.textContent = reason;
  setScreen("GAME_OVER");
}

function updateHudStats() {
  hudTilts.textContent =
    state.tiltsRemaining === Infinity ? "Tilts: ∞" : `Tilts: ${state.tiltsRemaining}`;
  hudGravity.textContent = `Grav: ${GRAVITY_DIRS[state.gravityDir].label}`;

  const mins = String(Math.floor(state.levelTime / 60)).padStart(2, "0");
  const secs = String(Math.floor(state.levelTime % 60)).padStart(2, "0");
  hudTimer.textContent = `${mins}:${secs}`;

  const speed = Math.hypot(state.boat.vx, state.boat.vy);
  if (state.screen === "PAUSED") {
    hudBoatStatus.textContent = "Paused";
  } else if (speed > 20) {
    hudBoatStatus.textContent = "Gliding";
  } else {
    hudBoatStatus.textContent = "Floating";
  }
}

function updateTutorialMessage() {
  if (state.currentLevel !== 1) {
    tutorialBanner.textContent = `Stage ${state.currentLevel}: Reach the glowing lotus dock!`;
    return;
  }
  if (state.boat.x > 640) {
    tutorialBanner.textContent = "Destination Dock: Steer into the glowing lotus gear to win!";
  } else if (state.hasTiltedOnce) {
    tutorialBanner.textContent = "Clockwork Obstacle: Time your glide past the moving platform.";
  } else {
    tutorialBanner.textContent = "Tilt Gravity: Press Arrow Keys or WASD to guide the boat.";
  }
}
function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  sound.setMuted(!state.soundEnabled);
  const label = state.soundEnabled ? "On" : "Off";
  soundStatus.textContent = label;
  btnSound.setAttribute("aria-pressed", String(state.soundEnabled));
  btnHudSound.textContent = `Sound: ${label}`;
}

function bindUI() {
  document.getElementById("btn-play").addEventListener("click", () => {
    sound.playButtonSound();
    sound.startMusic();
    state.currentLevel = 1;
    setScreen("PLAYING");
  });

  document.getElementById("btn-levels").addEventListener("click", () => {
    setScreen("LEVEL_SELECT");
  });

  document.getElementById("btn-instructions").addEventListener("click", () => {
    setScreen("INSTRUCTIONS");
  });

  btnSound.addEventListener("click", toggleSound);
  btnHudSound.addEventListener("click", toggleSound);

  document.getElementById("btn-levels-back").addEventListener("click", () => {
    setScreen("MENU");
  });

  document.getElementById("btn-instructions-back").addEventListener("click", () => {
    setScreen("MENU");
  });

  document.getElementById("btn-hud-pause").addEventListener("click", () => {
    if (state.screen === "PLAYING") {
      setScreen("PAUSED");
      updateHudStats();
    } else if (state.screen === "PAUSED") {
      state.isResuming = true;
      setScreen("PLAYING");
    }
  });

  document.getElementById("btn-pause-resume").addEventListener("click", () => {
    state.isResuming = true;
    setScreen("PLAYING");
  });

  document.getElementById("btn-pause-restart").addEventListener("click", () => {
    state.levelCompleted = false;
    state.levelFailed = false;
    setScreen("PLAYING");
  });

  document.getElementById("btn-pause-menu").addEventListener("click", () => {
    setScreen("MENU");
  });

  document.getElementById("btn-hud-restart").addEventListener("click", () => {
    state.levelCompleted = false;
    state.levelFailed = false;
    setScreen("PLAYING");
  });

  document.getElementById("btn-next-level").addEventListener("click", () => {
    state.currentLevel = Math.min(2, state.currentLevel + 1);
    setScreen("PLAYING");
  });

  document.getElementById("btn-victory-menu").addEventListener("click", () => {
    setScreen("MENU");
  });

  document.getElementById("btn-gameover-restart").addEventListener("click", () => {
    setScreen("PLAYING");
  });

  document.getElementById("btn-gameover-menu").addEventListener("click", () => {
    setScreen("MENU");
  });

  tiltControls.addEventListener("click", (e) => {
    const btn = e.target.closest(".tilt-btn");
    if (!btn) return;
    applyGravityTilt(btn.dataset.dir);
  });

  document.getElementById("level-grid").addEventListener("click", (e) => {
    const btn = e.target.closest(".level-btn");
    if (!btn) return;
    state.currentLevel = Number(btn.dataset.level) || 1;
    setScreen("PLAYING");
  });
}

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

  if (state.screen === "PLAYING") {
    state.levelTime += dt;
    const grav = GRAVITY_DIRS[state.gravityDir];

    // Smoothly interpolate visual tilt angle toward target 90-degree step
    let diff = grav.angle - state.visualTiltAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.visualTiltAngle += diff * Math.min(1, dt * 10);

    updateBoat(state.boat, { x: grav.x, y: grav.y }, dt, state.currentLevel);
    const mechResult = updateMechanisms(state.mechanisms, state.boat, dt);
    updateHudStats();
    updateTutorialMessage();

    if (mechResult.failed && !state.levelFailed) {
      triggerGameOver(mechResult.reason);
      return;
    }

    // Unrecoverable state: out of tilts and boat has stopped
    const speed = Math.hypot(state.boat.vx, state.boat.vy);
    if (state.tiltsRemaining <= 0 && speed < 1 && !state.levelFailed && !state.levelCompleted) {
      triggerGameOver("Out of tilts! Your boat is stranded in the pond.");
      return;
    }

    // Check destination dock goal (x: 815, y: 270)
    const distToGoal = Math.hypot(state.boat.x - 815, state.boat.y - 270);
    if (distToGoal < 32 && !state.levelCompleted) {
      state.levelCompleted = true;
      state.completedLevels.add(state.currentLevel);
      if (state.currentLevel < 2) {
        state.unlockedLevel = Math.max(state.unlockedLevel, state.currentLevel + 1);
        victorySubtitle.textContent = `Stage ${state.currentLevel} Complete! Stage 2 is now unlocked.`;
        btnNextLevel.style.display = "block";
      } else {
        victorySubtitle.textContent = "All Stages Complete! You mastered the Clockwork Pond.";
        btnNextLevel.style.display = "none";
      }
      sound.playVictorySound();
      setScreen("VICTORY");
    }

    // Subtle water wake particles behind moving boat
    if (speed > 25 && Math.random() < 0.35) {
      state.particles.push({
        x: state.boat.x,
        y: state.boat.y,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        life: 0.6,
        maxLife: 0.6,
        color: "rgba(180, 235, 230, 0.55)",
      });
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
  }
}

/**
 * Draw a stylized brass clockwork gear.
 */
function drawGear(x, y, radius, teeth, rotation, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "#c9a35e";
  ctx.lineWidth = 2.5;

  // Outer ring
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner hub
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  // Spokes
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.35, Math.sin(a) * radius * 0.35);
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }

  // Teeth
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.lineTo(Math.cos(a) * (radius + 9), Math.sin(a) * (radius + 9));
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draw a floating lily pad with a small notch.
 */
function drawLilyPad(x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = "rgba(56, 118, 76, 0.45)";
  ctx.strokeStyle = "rgba(116, 178, 126, 0.55)";
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, 0.25, Math.PI * 2 - 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw a clockwork gravity compass showing the current 90-degree tilt direction.
 */
function drawGravityCompass(ctx, width, height, angle) {
  const cx = width - 48;
  const cy = height - 48;
  const r = 24;

  ctx.save();
  ctx.translate(cx, cy);

  // Brass bezel
  ctx.fillStyle = "rgba(14, 28, 32, 0.8)";
  ctx.strokeStyle = "#c9a35e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating gravity needle
  ctx.rotate(angle);
  ctx.fillStyle = "#f5d76e";
  ctx.beginPath();
  ctx.moveTo(0, r - 6);
  ctx.lineTo(-6, -4);
  ctx.lineTo(6, -4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}
function render() {
  const { width, height, elapsed } = state;

  // Pond water gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.1,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.75
  );
  grad.addColorStop(0, "#153238");
  grad.addColorStop(1, "#0b191e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle expanding water ripples
  for (let i = 0; i < 3; i++) {
    const progress = ((elapsed * 0.18 + i * 0.33) % 1);
    const rippleRadius = progress * Math.min(width, height) * 0.48;
    ctx.save();
    ctx.strokeStyle = `rgba(140, 210, 200, ${(1 - progress) * 0.14})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.5, rippleRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Submerged clockwork gears
  for (const gear of pondGears) {
    drawGear(
      gear.xRatio * width,
      gear.yRatio * height,
      gear.radius,
      gear.teeth,
      elapsed * gear.speed,
      gear.alpha
    );
  }

  // Floating lily pads
  for (const pad of lilyPads) {
    const bobY = Math.sin(elapsed * 1.1 + pad.phase) * 4;
    drawLilyPad(
      pad.xRatio * width,
      pad.yRatio * height + bobY,
      pad.radius,
      pad.angle + Math.sin(elapsed * 0.5 + pad.phase) * 0.08
    );
  }

  // Render full single-screen pond environment & player boat when playing or paused
  if (state.screen === "PLAYING" || state.screen === "PAUSED") {
    ctx.save();
    // Subtle smooth visual tilt feedback around screen center
    const tiltWobble = Math.sin(state.visualTiltAngle) * 0.035;
    ctx.translate(width / 2, height / 2);
    ctx.rotate(tiltWobble);
    ctx.translate(-width / 2, -height / 2);

    renderPondEnvironment(ctx, width, height, elapsed, state.currentLevel);
    renderMechanisms(ctx, state.mechanisms, width, height);
    renderParticles(ctx, width, height);
    renderBoat(ctx, state.boat, width, height, elapsed);
    ctx.restore();

    drawGravityCompass(ctx, width, height, state.visualTiltAngle);
  }
}

/**
 * Main requestAnimationFrame loop.
 * @param {number} timestamp
 */
function gameLoop(timestamp) {
  if (!state.lastTime) {
    state.lastTime = timestamp;
  }

  const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
  state.lastTime = timestamp;

  update(dt);
  render();

  state.rafId = requestAnimationFrame(gameLoop);
}

function renderParticles(ctx, width, height) {
  if (state.particles.length === 0) return;
  const scale = Math.min(width / 960, height / 540);
  const offsetX = (width - 960 * scale) / 2;
  const offsetY = (height - 540 * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function applyGravityTilt(nextDir) {
  if (state.screen !== "PLAYING" || !nextDir || nextDir === state.gravityDir) return;

  const now = performance.now();
  if (now - state.lastTiltTime < 120) return;

  if (state.tiltsRemaining <= 0) {
    tutorialBanner.textContent = "Out of tilts! Click Restart (or press R) to try again.";
    return;
  }

  state.lastTiltTime = now;
  state.gravityDir = nextDir;
  state.hasTiltedOnce = true;
  sound.playTiltSound();
  if (state.tiltsRemaining !== Infinity) {
    state.tiltsRemaining -= 1;
  }
  updateHudStats();
}

function handleKeyDown(e) {
  if (e.repeat) return;

  if (e.code === "KeyM") {
    toggleSound();
    return;
  }

  if (e.code === "Escape") {
    if (state.screen === "PLAYING") {
      setScreen("PAUSED");
      updateHudStats();
    } else if (state.screen === "PAUSED") {
      state.isResuming = true;
      setScreen("PLAYING");
    }
    return;
  }

  if (state.screen !== "PLAYING") return;

  if (e.code === "KeyR") {
    state.levelCompleted = false;
    state.levelFailed = false;
    setScreen("PLAYING");
    return;
  }

  let nextDir = null;
  switch (e.code) {
    case "ArrowUp":
    case "KeyW":
      nextDir = "UP";
      break;
    case "ArrowDown":
    case "KeyS":
      nextDir = "DOWN";
      break;
    case "ArrowLeft":
    case "KeyA":
      nextDir = "LEFT";
      break;
    case "ArrowRight":
    case "KeyD":
      nextDir = "RIGHT";
      break;
  }

  applyGravityTilt(nextDir);
}

function init() {
  resizeCanvas();
  bindUI();
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  state.rafId = requestAnimationFrame(gameLoop);
}

init();
