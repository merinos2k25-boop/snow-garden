// Perspective projection, exact geometry metrics, world layout, and bird perch helpers for Kar Bahçesi.

export const MAX_SNOW = 200;
export const MAX_STONES = 200;
export const SNOWBALL_COST = 20;
export const STONE_COST = 20;
export const SNOWMAN_COST = 50;

// Minimum allowed distance to shoot a bird (does not affect other targets).
export const BIRD_MIN_SHOOT_DIST = 0.56;

// Base fixed snowball / stone radius (no charging/growing).
export const SNOWBALL_BASE_RADIUS = 11;
export const STONE_BASE_RADIUS = 15;

export function createWorldEntities() {
  // House positioned far/mid center, buried at base in snowdrifts, no path in front.
  // Clearly larger than all trees and snowmen.
  const house = {
    x: -0.09,
    y: 0,
    z: 0.16,
    widthWorld: 0.56,
    heightWorld: 0.43,
  };

  // Larger evergreen pine trees framing the house — clearly smaller than the house,
  // yet much larger than the birds (9 trees total; birds perch on all of them).
  const trees = [
    { id: 0, x: -0.98, z: 0.22, height: 0.78, width: 0.40, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 1.1 },
    { id: 1, x: -0.68, z: 0.12, height: 0.74, width: 0.38, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 2.3 },
    { id: 2, x: 0.68,  z: 0.14, height: 0.76, width: 0.39, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 3.7 },
    { id: 3, x: 0.98,  z: 0.26, height: 0.82, width: 0.41, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 5.2 },
    { id: 4, x: -0.84, z: 0.46, height: 0.66, width: 0.35, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 6.4 },
    { id: 5, x: 0.86,  z: 0.48, height: 0.62, width: 0.34, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 8.1 },
    { id: 6, x: -1.26, z: 0.30, height: 0.72, width: 0.37, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 9.3 },
    { id: 7, x: 1.24,  z: 0.28, height: 0.74, width: 0.38, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 10.7 },
    { id: 8, x: 0.62,  z: 0.52, height: 0.55, width: 0.31, snowLoad: 1, shakeAngle: 0, shakeVel: 0, seed: 12.1 },
  ];

  // Exact parametric perch anchors tied directly to house roof & tree branch geometry!
  // Birds land pixel-perfectly on these anchors at EVERY screen size & camera angle.
  const perches = [
    // House roof ridge & gable slopes
    { id: "r0", type: "roof", treeId: -1, kind: "ridge", u: 0.08, z: house.z + 0.006 },
    { id: "r1", type: "roof", treeId: -1, kind: "ridge", u: 0.55, z: house.z + 0.006 },
    { id: "r2", type: "roof", treeId: -1, kind: "leftSlope", t: 0.42, z: house.z + 0.006 },
    { id: "r3", type: "roof", treeId: -1, kind: "rightSlope", t: 0.46, z: house.z + 0.006 },
    // Tree top tips & upper branch boughs
    ...trees.map((t) => ({
      id: `tt${t.id}`,
      type: "tree",
      treeId: t.id,
      kind: "top",
      tier: 4,
      side: 0,
      z: t.z + 0.008,
    })),
    ...trees.map((t) => ({
      id: `tb${t.id}`,
      type: "tree",
      treeId: t.id,
      kind: "bough",
      tier: 3,
      side: t.id % 2 === 0 ? 1 : -1,
      z: t.z + 0.008,
    })),
  ];

  // Reduced bird count (2 birds perched directly on roof & pine tree).
  const birds = [
    createBird(0, perches[0], 1),
    createBird(1, perches[6], -1),
  ];

  // Fast galloping deer/reindeer triggered ONLY when 10 birds are hit in a row (combo)!
  const deer = {
    active: false,
    x: -1.35,
    z: 0.27, // right in front of the house snowbank
    dir: 1,  // 1 left->right, -1 right->left
    speed: 0.68, // brisk fast dash across the yard!
    gallopPhase: 0,
    hitFade: 0,
    screenX: 0,
    screenY: 0,
    screenScale: 1,
  };

  // Summer wildflowers seeded stably across the meadow (no path in front of house!).
  const flowers = [];
  let s = 17;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 42; i++) {
    flowers.push({
      x: (rand() * 2 - 1) * 1.18,
      z: 0.18 + rand() * 0.78,
      color: ["#fff9db", "#ffe3e3", "#d0ebff", "#ffec99", "#fcc2d7"][Math.floor(rand() * 5)],
      size: 2.2 + rand() * 2.1,
      swayOffset: rand() * Math.PI * 2,
    });
  }

  // Summer butterflies
  const butterflies = [
    { x: -0.45, y: 0.25, z: 0.55, vx: 0.07, phase: 0.4, color: "#ffd43b" },
    { x: 0.35, y: 0.34, z: 0.62, vx: -0.06, phase: 2.1, color: "#a5d8ff" },
    { x: -0.1, y: 0.28, z: 0.42, vx: 0.05, phase: 4.3, color: "#fcc2d7" },
  ];

  return {
    house,
    trees,
    perches,
    birds,
    deer,
    flowers,
    butterflies,
  };
}

export function createBird(id, perch, facing = 1) {
  return {
    id,
    state: "perched", // "perched" | "flying" | "swooping" | "falling" | "fallen" | "gone"
    perch,
    fromPerch: perch,
    targetPerch: perch,
    flightProgress: 1,
    flightDuration: 1.4,
    // World-space fallback coordinates for falling/fallen birds & distance checks
    x: 0,
    y: 0.5,
    z: perch.z,
    swoopPos: { x: 0, y: 0.32, z: 0.9 },
    vy: 0,
    facing,
    stateTimer: 3.5 + Math.random() * 4.5,
    wingPhase: Math.random() * Math.PI * 2,
    bobPhase: Math.random() * Math.PI * 2,
    spin: 0,
    spinVel: 0,
    scale: 0.88 + Math.random() * 0.2,
    respawnTimer: 0,
    // Cached screen position updated every frame for pixel-accurate hit detection
    screenX: 0,
    screenY: 0,
    screenScale: 1,
  };
}

export function getCameraParams(width, height, camera) {
  const pitchNorm = (camera.pitch - 15) / 75; // 0 (low) .. 1 (high)
  const yawNorm = camera.yaw / 30;            // -1 .. 1
  const zoom = camera.zoom / 100;             // 0.78 .. 1.35
  const isPortrait = width < height;

  const horizonY = height * (0.29 + (1 - pitchNorm) * 0.20);
  const groundSpan = height * (0.62 + pitchNorm * 0.16);
  // Keep mobile portrait scene rich, bigger, and showing all framing pine trees!
  const rawBaseScale = Math.min(width / 1000, height / 620);
  const baseScale = Math.max(isPortrait ? 0.72 : 0.56, Math.min(1.38, rawBaseScale));
  const worldSpanX = isPortrait ? width * 0.84 : Math.max(width * 0.56, height * 0.78);
  const verticalUnit = height * (0.48 + (1 - pitchNorm) * 0.08);

  return {
    width,
    height,
    pitchNorm,
    yawNorm,
    zoom,
    horizonY,
    groundSpan,
    worldSpanX,
    verticalUnit,
    baseScale,
  };
}

// Project a 3D-like garden coordinate (x: -1..1, y: height above ground >= 0, z: 0 far .. 1 near)
export function project(x, y, z, width, height, camera) {
  const c = getCameraParams(width, height, camera);
  const zClamped = Math.max(0.02, Math.min(1.25, z));
  const persp = 0.34 + 0.66 * Math.pow(zClamped, 1.18);
  const yawOffset = c.yawNorm * (0.22 + zClamped * 0.56);

  const sx = c.width * 0.5 + (x - yawOffset) * c.worldSpanX * persp * c.zoom;
  const groundY = c.horizonY + Math.pow(zClamped, 1.15) * c.groundSpan * c.zoom;
  const sy = groundY - y * c.verticalUnit * persp * c.zoom;
  const scale = persp * c.zoom * c.baseScale;

  return { x: sx, y: sy, groundY, scale, persp };
}

// Exact shared house geometry (used by BOTH renderer and roof bird perches!)
export function getHouseMetrics(house, width, height, camera) {
  const p = project(house.x, 0, house.z, width, height, camera);
  const s = p.scale * 2.08;
  return {
    p,
    s,
    hw: 165 * s,
    wallH: 122 * s,
    roofH: 112 * s,
    sideW: 88 * s,
    bx: p.x,
    by: p.y,
  };
}

// Exact shared tree geometry (used by BOTH renderer and tree bird perches!)
export function getTreeMetrics(tree, width, height, camera) {
  const p = project(tree.x, 0, tree.z, width, height, camera);
  const s = p.scale;
  return {
    p,
    s,
    h: tree.height * 390 * s,
    w: tree.width * 340 * s,
  };
}

// Exact screen coordinate of any perch anchor — matches drawn roof ridge/slopes & tree boughs pixel-for-pixel!
export function getPerchScreenPos(perch, width, height, camera, world, time = 0) {
  if (!perch) return { x: width * 0.5, y: height * 0.35, scale: 0.75, z: 0.16 };

  if (perch.type === "roof") {
    const m = getHouseMetrics(world.house, width, height, camera);
    let x = m.bx;
    let y = m.by - m.wallH - m.roofH;
    if (perch.kind === "ridge") {
      x = m.bx + perch.u * m.sideW * 0.92;
      y = m.by - m.wallH - m.roofH - perch.u * 12 * m.s - 9 * m.s;
    } else if (perch.kind === "leftSlope") {
      const t = perch.t;
      x = m.bx - t * m.hw * 1.06;
      y = m.by - m.wallH - m.roofH + t * (m.roofH + 22 * m.s) - 10 * m.s;
    } else if (perch.kind === "rightSlope") {
      const t = perch.t;
      x = m.bx + t * m.hw * 1.06;
      y = m.by - m.wallH - m.roofH + t * (m.roofH + 22 * m.s) - 10 * m.s;
    }
    return { x, y, scale: m.p.scale * 1.02, z: world.house.z + 0.01 };
  }

  if (perch.type === "tree") {
    const tree = world.trees.find((t) => t.id === perch.treeId) || world.trees[0];
    const m = getTreeMetrics(tree, width, height, camera);
    const tiers = 5;
    const ti = perch.tier;
    const t = ti / (tiers - 1);
    const tierBaseY = -m.h * (0.14 + t * 0.63);
    const tierTopY = tierBaseY - m.h * (0.31 - t * 0.05);
    const halfW = m.w * (0.58 - t * 0.36);

    // Local coordinates before tree sway rotation
    let lx = 0;
    let ly = tierTopY - 2 * m.s;
    if (perch.kind === "bough") {
      lx = perch.side * halfW * 0.56;
      ly = tierTopY + (tierBaseY - tierTopY) * 0.58;
    }

    const sway = Math.sin(time * 0.9 + tree.seed) * 0.015 + tree.shakeAngle;
    const cos = Math.cos(sway);
    const sin = Math.sin(sway);
    const rx = m.p.x + (lx * cos - ly * sin);
    const ry = m.p.y + (lx * sin + ly * cos);
    return { x: rx, y: ry, scale: m.p.scale * 0.95, z: tree.z + 0.01 };
  }

  // Swoop target (world coords)
  const sp = project(perch.x, perch.y, perch.z, width, height, camera);
  return { x: sp.x, y: sp.y, scale: sp.scale, z: perch.z };
}

// Inverse projection from screen pixel onto ground plane (y = 0)
export function screenToGround(sx, sy, width, height, camera) {
  const c = getCameraParams(width, height, camera);
  const raw = (sy - c.horizonY) / (c.groundSpan * c.zoom);
  if (raw <= 0.02) {
    return null;
  }
  const z = Math.max(0.08, Math.min(1.05, Math.pow(raw, 1 / 1.15)));
  const persp = 0.34 + 0.66 * Math.pow(z, 1.18);
  const yawOffset = c.yawNorm * (0.22 + z * 0.56);
  const x = (sx - c.width * 0.5) / (c.worldSpanX * persp * c.zoom) + yawOffset;
  return { x, z };
}

// Effective distance from player's throwing position to a bird (used for close-range restriction).
export function distanceToBird(bird, camera) {
  const zoom = camera.zoom / 100;
  const dx = (bird.x || 0) * 0.85;
  const dz = 1.14 - (bird.z || 0.2);
  const dy = (bird.y || 0.5) * 0.5;
  const rawDist = Math.hypot(dx, dz, dy);
  return rawDist / Math.pow(zoom, 0.85);
}

// Launch origin near bottom-center of screen
export function getLaunchOrigin(width, height) {
  return {
    x: width * 0.5,
    y: height * 0.92,
  };
}
