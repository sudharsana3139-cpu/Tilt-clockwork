import { ARENA_WIDTH, ARENA_HEIGHT } from "./environment.js";

/**
 * Clockwork Mechanisms (Phase 7)
 * Rotating gears/wheels, rotating bridges, and moving platforms,
 * each with independent timing variables and boat interaction.
 */

export function createMechanisms(level = 1) {
  if (level === 1) {
    // Calm beginner level: one slow-moving mechanical obstacle with plenty of open space
    return {
      wheels: [],
      rotatingBridges: [],
      gates: [],
      movingPlatforms: [
        {
          baseX: 430,
          baseY: 255,
          x: 430,
          y: 255,
          w: 90,
          h: 26,
          axis: "y",
          range: 95,
          speed: 0.65,
          timer: 0,
          vx: 0,
          vy: 0,
        },
      ],
    };
  }

  return {
    wheels: [
      { x: 310, y: 270, radius: 34, teeth: 10, speed: 1.1, timer: 0, pushStrength: 140 },
      { x: 645, y: 245, radius: 38, teeth: 12, speed: -0.85, timer: 1.2, pushStrength: 150 },
    ],
    rotatingBridges: [
      { cx: 480, cy: 205, length: 120, thickness: 18, speed: 0.75, timer: 0.5 },
      { cx: 310, cy: 130, length: 95, thickness: 16, speed: -1.1, timer: 0.0 },
    ],
    gates: [
      {
        x: 218,
        y: 295,
        w: 24,
        h: 115,
        openDuration: 2.2,
        closedDuration: 2.2,
        timer: 0,
        isOpen: false,
      },
      {
        x: 553,
        y: 275,
        w: 24,
        h: 115,
        openDuration: 2.2,
        closedDuration: 2.2,
        timer: 2.2, // Synchronized opposite phase
        isOpen: true,
      },
    ],
    movingPlatforms: [
      {
        baseX: 430,
        baseY: 375,
        x: 430,
        y: 375,
        w: 96,
        h: 24,
        axis: "x",
        range: 75,
        speed: 1.35,
        timer: 0,
        vx: 0,
        vy: 0,
      },
      {
        baseX: 660,
        baseY: 140,
        x: 660,
        y: 140,
        w: 76,
        h: 22,
        axis: "y",
        range: 55,
        speed: 1.9,
        timer: 0.8,
        vx: 0,
        vy: 0,
      },
    ],
  };
}

export function updateMechanisms(mechs, boat, dt) {
  // 1. Update rotating mechanical wheels & push boat on contact
  for (const w of mechs.wheels) {
    w.timer += dt;
    const dx = boat.x - w.x;
    const dy = boat.y - w.y;
    const dist = Math.hypot(dx, dy);
    const minDist = boat.radius + w.radius;

    if (dist < minDist && dist > 0.001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      boat.x += nx * overlap;
      boat.y += ny * overlap;

      // Tangential clockwork push based on wheel rotation direction
      const dir = Math.sign(w.speed) || 1;
      const tx = -ny * dir;
      const ty = nx * dir;
      boat.vx += (nx * 60 + tx * w.pushStrength) * dt * 10;
      boat.vy += (ny * 60 + ty * w.pushStrength) * dt * 10;
    }
  }

  // 2. Update rotating bridges & collide with boat
  for (const b of mechs.rotatingBridges) {
    b.timer += dt;
    const angle = b.timer * b.speed;
    resolveRotatingBridgeCollision(boat, b, angle);
  }

  // 3. Update moving platforms & collide with boat
  for (const p of mechs.movingPlatforms) {
    const prevX = p.x;
    const prevY = p.y;
    p.timer += dt;

    const offset = Math.sin(p.timer * p.speed) * p.range;
    p.x = p.baseX + (p.axis === "x" ? offset : 0);
    p.y = p.baseY + (p.axis === "y" ? offset : 0);

    p.vx = dt > 0 ? (p.x - prevX) / dt : 0;
    p.vy = dt > 0 ? (p.y - prevY) / dt : 0;

    resolveMovingPlatformCollision(boat, p);
  }

  // 4. Update timed mechanical gates (open/close cycle)
  for (const g of mechs.gates || []) {
    g.timer += dt;
    const cycle = g.openDuration + g.closedDuration;
    const phase = g.timer % cycle;
    g.isOpen = phase < g.openDuration;

    if (!g.isOpen) {
      resolveMovingPlatformCollision(boat, { ...g, vx: 0, vy: 0 });
    }
  }
}

function resolveRotatingBridgeCollision(boat, bridge, angle) {
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);

  // Transform boat center into bridge's local space
  const dx = boat.x - bridge.cx;
  const dy = boat.y - bridge.cy;
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  const halfW = bridge.length / 2;
  const halfH = bridge.thickness / 2;

  const closestX = Math.max(-halfW, Math.min(localX, halfW));
  const closestY = Math.max(-halfH, Math.min(localY, halfH));

  const distX = localX - closestX;
  const distY = localY - closestY;
  const distSq = distX * distX + distY * distY;

  if (distSq < boat.radius * boat.radius) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = boat.radius - dist;
    const lnx = distX / dist;
    const lny = distY / dist;

    // Transform normal back to world space
    const wCos = Math.cos(angle);
    const wSin = Math.sin(angle);
    const nx = lnx * wCos - lny * wSin;
    const ny = lnx * wSin + lny * wCos;

    boat.x += nx * overlap;
    boat.y += ny * overlap;

    const vn = boat.vx * nx + boat.vy * ny;
    if (vn < 0) {
      boat.vx -= 1.25 * vn * nx;
      boat.vy -= 1.25 * vn * ny;
    }
  }
}

function resolveMovingPlatformCollision(boat, plat) {
  const closestX = Math.max(plat.x, Math.min(boat.x, plat.x + plat.w));
  const closestY = Math.max(plat.y, Math.min(boat.y, plat.y + plat.h));

  const dx = boat.x - closestX;
  const dy = boat.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq < boat.radius * boat.radius) {
    const dist = Math.sqrt(distSq) || 0.001;
    const overlap = boat.radius - dist;
    const nx = dx / dist;
    const ny = dy / dist;

    boat.x += nx * overlap;
    boat.y += ny * overlap;

    // Transfer platform momentum on contact
    boat.vx += plat.vx * 0.35;
    boat.vy += plat.vy * 0.35;

    const vn = boat.vx * nx + boat.vy * ny;
    if (vn < 0) {
      boat.vx -= 1.2 * vn * nx;
      boat.vy -= 1.2 * vn * ny;
    }
  }
}

export function renderMechanisms(ctx, mechs, width, height) {
  const scale = Math.min(width / ARENA_WIDTH, height / ARENA_HEIGHT);
  const offsetX = (width - ARENA_WIDTH * scale) / 2;
  const offsetY = (height - ARENA_HEIGHT * scale) / 2;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // 1. Mechanical wheels
  for (const w of mechs.wheels) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.timer * w.speed);

    ctx.fillStyle = "rgba(42, 32, 18, 0.85)";
    ctx.strokeStyle = "#d9b46a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, w.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < w.teeth; i++) {
      const a = (i / w.teeth) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * w.radius, Math.sin(a) * w.radius);
      ctx.lineTo(Math.cos(a) * (w.radius + 7), Math.sin(a) * (w.radius + 7));
      ctx.stroke();
    }

    ctx.fillStyle = "#f5d76e";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Rotating bridges
  for (const b of mechs.rotatingBridges) {
    ctx.save();
    ctx.translate(b.cx, b.cy);
    ctx.rotate(b.timer * b.speed);

    ctx.fillStyle = "#7a5229";
    ctx.strokeStyle = "#d4ad63";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-b.length / 2, -b.thickness / 2, b.length, b.thickness, 6);
    ctx.fill();
    ctx.stroke();

    // Center pivot pin
    ctx.fillStyle = "#f5d76e";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. Moving platforms
  for (const p of mechs.movingPlatforms) {
    ctx.save();
    ctx.fillStyle = "#5c4a32";
    ctx.strokeStyle = "#c9a35e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fill();
    ctx.stroke();

    // Brass rivets
    ctx.fillStyle = "#f5d76e";
    ctx.beginPath();
    ctx.arc(p.x + 10, p.y + p.h / 2, 3, 0, Math.PI * 2);
    ctx.arc(p.x + p.w - 10, p.y + p.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Timed mechanical gates
  for (const g of mechs.gates || []) {
    ctx.save();
    if (g.isOpen) {
      ctx.strokeStyle = "rgba(201, 163, 94, 0.35)";
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x, g.y, g.w, g.h);
    } else {
      ctx.fillStyle = "#8c3b2b";
      ctx.strokeStyle = "#e6c37d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(g.x, g.y, g.w, g.h, 4);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
