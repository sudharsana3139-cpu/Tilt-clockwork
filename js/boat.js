import { ARENA_WIDTH, ARENA_HEIGHT, getStoneBlocks } from "./environment.js";

/**
 * Player Boat state and physics (Phase 4)
 */
export function createBoat(x = 130, y = 270) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 16,
    angle: 0,
    gravityScale: 420,
    waterDrag: 2.6,
    maxSpeed: 260,
    restitution: 0.2,
    buoyancyPhase: 0,
  };
}

/**
 * Update boat velocity, position, world-gravity response, and stone collisions.
 * @param {object} boat
 * @param {{x: number, y: number}} worldGravity - Normalized tilt/gravity vector (-1..1)
 * @param {number} dt - Delta time in seconds
 */
export function updateBoat(boat, worldGravity, dt, level = 1) {
  // Apply world gravity acceleration + subtle pond water current
  const currentX = Math.sin(boat.buoyancyPhase * 0.5) * 6;
  const currentY = Math.cos(boat.buoyancyPhase * 0.4) * 4;
  boat.vx += (worldGravity.x * boat.gravityScale + currentX) * dt;
  boat.vy += (worldGravity.y * boat.gravityScale + currentY) * dt;

  // Apply exponential water friction / velocity damping
  const damping = Math.exp(-boat.waterDrag * dt);
  boat.vx *= damping;
  boat.vy *= damping;

  // Advance buoyancy phase
  boat.buoyancyPhase += dt * 3.0;

  // Clamp max speed and stop micro-jitter
  let speed = Math.hypot(boat.vx, boat.vy);
  if (speed < 0.5) {
    boat.vx = 0;
    boat.vy = 0;
    speed = 0;
  } else if (speed > boat.maxSpeed) {
    boat.vx = (boat.vx / speed) * boat.maxSpeed;
    boat.vy = (boat.vy / speed) * boat.maxSpeed;
    speed = boat.maxSpeed;
  }

  // Integrate position
  boat.x += boat.vx * dt;
  boat.y += boat.vy * dt;

  // Smoothly orient boat toward velocity
  if (speed > 8) {
    const targetAngle = Math.atan2(boat.vy, boat.vx);
    let diff = targetAngle - boat.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    boat.angle += diff * Math.min(1, dt * 8);
  }

  // Resolve collisions against stone borders & islands
  for (const block of getStoneBlocks(level)) {
    resolveCircleRectCollision(boat, block);
  }

  // Safety clamp inside arena
  boat.x = Math.max(boat.radius, Math.min(ARENA_WIDTH - boat.radius, boat.x));
  boat.y = Math.max(boat.radius, Math.min(ARENA_HEIGHT - boat.radius, boat.y));
}

function resolveCircleRectCollision(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < circle.radius * circle.radius) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = circle.radius - dist;
    const nx = dx / dist;
    const ny = dy / dist;

    circle.x += nx * overlap;
    circle.y += ny * overlap;

    // Dampen velocity into the wall with gentle bounce
    const vn = circle.vx * nx + circle.vy * ny;
    if (vn < 0) {
      circle.vx -= (1 + circle.restitution) * vn * nx;
      circle.vy -= (1 + circle.restitution) * vn * ny;
    }
  }
}

/**
 * Render the tiny wooden boat with floating animation.
 */
export function renderBoat(ctx, boat, width, height, elapsed) {
  const scale = Math.min(width / ARENA_WIDTH, height / ARENA_HEIGHT);
  const offsetX = (width - ARENA_WIDTH * scale) / 2;
  const offsetY = (height - ARENA_HEIGHT * scale) / 2;

  const bobY = Math.sin(elapsed * 3.2) * 2.2;
  const rockAngle = Math.sin(elapsed * 2.4) * 0.06;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  ctx.translate(boat.x, boat.y + bobY);
  ctx.rotate(boat.angle + rockAngle);

  // Water wake / shadow
  ctx.fillStyle = "rgba(8, 20, 24, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden hull
  ctx.fillStyle = "#8c5828";
  ctx.strokeStyle = "#3b220c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0); // Bow
  ctx.quadraticCurveTo(8, 11, -14, 8);
  ctx.lineTo(-16, -8);
  ctx.quadraticCurveTo(8, -11, 18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner deck with brass trim
  ctx.fillStyle = "#b57b42";
  ctx.strokeStyle = "#d4ad63";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm lantern glow
  const lanternGlow = ctx.createRadialGradient(10, 0, 1, 10, 0, 12);
  lanternGlow.addColorStop(0, "rgba(245, 215, 110, 0.7)");
  lanternGlow.addColorStop(1, "rgba(245, 215, 110, 0)");
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(10, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  // Tiny brass lantern at the bow
  ctx.fillStyle = "#f7e8c8";
  ctx.beginPath();
  ctx.arc(10, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
