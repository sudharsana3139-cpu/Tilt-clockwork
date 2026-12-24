/**
 * Clockwork Pond Environment Renderer (Phase 3)
 * Renders the single-screen pond arena: water areas, stone borders,
 * wooden platforms, mechanical decorations, and clockwork garden details.
 */

export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 540;

const basePerimeterStones = [
  { x: 0, y: 0, w: 960, h: 36, moss: true },
  { x: 0, y: 504, w: 960, h: 36, moss: true },
  { x: 0, y: 36, w: 36, h: 468, moss: false },
  { x: 924, y: 36, w: 36, h: 468, moss: false },
];

export function getStoneBlocks(level = 1) {
  if (level === 1) {
    return [
      ...basePerimeterStones,
      { x: 250, y: 150, w: 110, h: 44, moss: true },
      { x: 590, y: 340, w: 120, h: 44, moss: true },
    ];
  }

  // Level 2+: Narrower winding water channels and tighter puzzle routes
  return [
    ...basePerimeterStones,
    { x: 210, y: 36, w: 40, h: 250, moss: true },
    { x: 375, y: 240, w: 40, h: 264, moss: true },
    { x: 545, y: 36, w: 40, h: 230, moss: true },
    { x: 700, y: 290, w: 40, h: 214, moss: true },
  ];
}

const woodenPlatforms = [
  // Starting dock
  { x: 64, y: 220, w: 130, h: 100, planks: 5 },
  // Central bridge
  { x: 240, y: 235, w: 220, h: 70, planks: 4 },
  // Upper-right walkway
  { x: 490, y: 135, w: 190, h: 66, planks: 4 },
  // Goal dock
  { x: 740, y: 215, w: 150, h: 110, planks: 5 },
];

const mechanicalDecor = [
  { x: 160, y: 110, radius: 42, teeth: 12, speed: 0.35, color: "#b98e46" },
  { x: 480, y: 425, radius: 52, teeth: 14, speed: -0.25, color: "#9e7738" },
  { x: 790, y: 115, radius: 36, teeth: 10, speed: 0.45, color: "#c9a35e" },
  { x: 350, y: 95, radius: 28, teeth: 8, speed: -0.5, color: "#8c6932" },
];

const gardenLilies = [
  { x: 140, y: 420, radius: 26, angle: 0.6, hasFlower: true },
  { x: 330, y: 410, radius: 22, angle: 2.1, hasFlower: false },
  { x: 630, y: 110, radius: 24, angle: 4.0, hasFlower: true },
  { x: 720, y: 430, radius: 28, angle: 1.4, hasFlower: false },
  { x: 470, y: 270, radius: 18, angle: 3.3, hasFlower: false },
];

function drawStoneBlock(ctx, block) {
  ctx.save();
  // Base stone
  ctx.fillStyle = "#464d4e";
  ctx.strokeStyle = "#2b3132";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(block.x, block.y, block.w, block.h, 6);
  ctx.fill();
  ctx.stroke();

  // Subtle top highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(block.x + 4, block.y + 3, block.w - 8, 5);

  // Mossy clockwork garden accent
  if (block.moss) {
    ctx.fillStyle = "rgba(74, 128, 82, 0.45)";
    ctx.beginPath();
    ctx.roundRect(block.x + 6, block.y + 4, Math.min(48, block.w * 0.35), 8, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawWoodenPlatform(ctx, plat) {
  ctx.save();

  // Drop shadow in water
  ctx.fillStyle = "rgba(5, 14, 16, 0.45)";
  ctx.beginPath();
  ctx.roundRect(plat.x + 4, plat.y + 6, plat.w, plat.h, 8);
  ctx.fill();

  // Main wood body
  ctx.fillStyle = "#6e4b2a";
  ctx.strokeStyle = "#3b2613";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 8);
  ctx.fill();
  ctx.stroke();

  // Plank lines
  const plankH = plat.h / plat.planks;
  ctx.strokeStyle = "rgba(35, 20, 8, 0.55)";
  ctx.lineWidth = 1.5;
  for (let i = 1; i < plat.planks; i++) {
    const py = plat.y + i * plankH;
    ctx.beginPath();
    ctx.moveTo(plat.x + 4, py);
    ctx.lineTo(plat.x + plat.w - 4, py);
    ctx.stroke();
  }

  // Brass corner rivets
  ctx.fillStyle = "#d4ad63";
  const rivetOffset = 8;
  const corners = [
    [plat.x + rivetOffset, plat.y + rivetOffset],
    [plat.x + plat.w - rivetOffset, plat.y + rivetOffset],
    [plat.x + rivetOffset, plat.y + plat.h - rivetOffset],
    [plat.x + plat.w - rivetOffset, plat.y + plat.h - rivetOffset],
  ];
  for (const [rx, ry] of corners) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawClockworkGear(ctx, gear, elapsed) {
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(elapsed * gear.speed);

  ctx.strokeStyle = gear.color;
  ctx.fillStyle = "rgba(25, 22, 16, 0.45)";
  ctx.lineWidth = 3;

  // Gear body
  ctx.beginPath();
  ctx.arc(0, 0, gear.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner ring
  ctx.beginPath();
  ctx.arc(0, 0, gear.radius * 0.38, 0, Math.PI * 2);
  ctx.stroke();

  // Spokes
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * gear.radius * 0.38, Math.sin(a) * gear.radius * 0.38);
    ctx.lineTo(Math.cos(a) * gear.radius, Math.sin(a) * gear.radius);
    ctx.stroke();
  }

  // Teeth
  for (let i = 0; i < gear.teeth; i++) {
    const a = (i / gear.teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * gear.radius, Math.sin(a) * gear.radius);
    ctx.lineTo(Math.cos(a) * (gear.radius + 8), Math.sin(a) * (gear.radius + 8));
    ctx.stroke();
  }

  // Center brass pin
  ctx.fillStyle = "#e6c37d";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGardenLily(ctx, lily, elapsed) {
  const bob = Math.sin(elapsed * 1.4 + lily.angle) * 2.5;
  ctx.save();
  ctx.translate(lily.x, lily.y + bob);
  ctx.rotate(lily.angle);

  ctx.fillStyle = "rgba(58, 126, 78, 0.72)";
  ctx.strokeStyle = "rgba(128, 192, 136, 0.7)";
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, lily.radius, 0.25, Math.PI * 2 - 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (lily.hasFlower) {
    ctx.fillStyle = "#f4c2c2";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 5, Math.sin(a) * 5, 5, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#f5d76e";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGoalLotusGear(ctx, x, y, elapsed) {
  ctx.save();
  ctx.translate(x, y);

  // Soft golden glow
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
  glow.addColorStop(0, "rgba(245, 215, 110, 0.55)");
  glow.addColorStop(1, "rgba(245, 215, 110, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Rotating brass ring
  ctx.rotate(elapsed * 0.8);
  ctx.strokeStyle = "#f0cb75";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#f7e8c8";
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Render the complete single-screen clockwork pond environment,
 * scaled to fit cleanly inside the current canvas dimensions.
 */
export function renderPondEnvironment(ctx, width, height, elapsed, level = 1) {
  const scale = Math.min(width / ARENA_WIDTH, height / ARENA_HEIGHT);
  const offsetX = (width - ARENA_WIDTH * scale) / 2;
  const offsetY = (height - ARENA_HEIGHT * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // 1. Pond water base with rich teal-emerald depth
  const waterGrad = ctx.createRadialGradient(
    ARENA_WIDTH * 0.5,
    ARENA_HEIGHT * 0.5,
    60,
    ARENA_WIDTH * 0.5,
    ARENA_HEIGHT * 0.5,
    ARENA_WIDTH * 0.65
  );
  waterGrad.addColorStop(0, "#1a4a54");
  waterGrad.addColorStop(0.55, "#13363f");
  waterGrad.addColorStop(1, "#0b2228");
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // 2. Subtle water ripples
  for (let i = 0; i < 4; i++) {
    const p = (elapsed * 0.15 + i * 0.25) % 1;
    ctx.strokeStyle = `rgba(155, 220, 215, ${(1 - p) * 0.12})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ARENA_WIDTH * 0.5, ARENA_HEIGHT * 0.5, p * 260, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Submerged mechanical gears
  for (const gear of mechanicalDecor) {
    drawClockworkGear(ctx, gear, elapsed);
  }

  // 4. Floating clockwork garden lily pads
  for (const lily of gardenLilies) {
    drawGardenLily(ctx, lily, elapsed);
  }

  // 5. Wooden platforms & bridges
  for (const plat of woodenPlatforms) {
    drawWoodenPlatform(ctx, plat);
  }

  // 6. Stone borders & islands
  for (const block of getStoneBlocks(level)) {
    drawStoneBlock(ctx, block);
  }

  // 7. Goal lotus gear on the right dock
  drawGoalLotusGear(ctx, 815, 270, elapsed);

  ctx.restore();
}
